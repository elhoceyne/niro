import {
  API_URL,
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
  getBrowserApiHeaders,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanSelect,
  humanSelectDropdown,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  readFlowState,
  smoothScrollPreview,
  test,
  updateFlowState,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 09 — Daily Student Registration, 422 Gate, Activation, Wallet, Fees, Group Enroll & Initial Checkouts", () => {
  test("Register student -> verify 422 pre-activation gate -> activate -> deposit wallet & toggle auto-checkout -> enroll -> GroupPayModal & stepper", async ({
    page,
    request,
  }) => {
    test.setTimeout(480_000);
    const diag = attachDiagnostics(page);
    const actor = getActiveSchoolActor();
    const state = readFlowState();
    const stamp = Date.now().toString().slice(-6);

    const studentFirst = `Salma${stamp}`;
    const studentEmail = `flow.student.${stamp}@niro.test`;
    let createdStudentId = null;
    let createdUserId = null;

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      // 1. Register Student via /students -> verifies Pending Activation
      await humanClickSidebar(page, "/students");
      await humanClick(page, page.locator('[data-label="student-register"]'));
      const sDialog = page.locator('[data-label="student-form-dialog"]');
      await expect(sDialog).toBeVisible();

      await humanType(page, page.locator('[data-label="student-lastname-input"]'), "Benali");
      await humanType(page, page.locator('[data-label="student-firstname-input"]'), studentFirst);
      await humanType(page, page.locator('[data-label="student-birthplace-input"]'), "Algiers");
      await humanType(page, page.locator('[data-label="student-address-input"]'), "Hydra");
      await humanType(page, page.locator('[data-label="student-birthdate-input"]'), "2009-05-14");
      await humanSelect(page, page.locator('[data-label="student-gender-select"]'), "female");
      await humanType(page, page.locator('[data-label="student-email-input"]'), studentEmail);
      await humanSelectDropdown(page, sDialog, "student-level", "", null);
      await humanType(page, page.locator('[data-label="student-phone-1"]'), "0555443322");

      const createRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="student-save"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const sJson = await createRes.json();
      createdStudentId = sJson?.id || sJson?.student?.id;
      createdUserId = sJson?.user_id || sJson?.user?.id;
      expect(createdStudentId).toBeTruthy();

      await humanType(page, page.locator("#students-table-search"), studentEmail);
      await waitForAllLoadingDone(page);
      const studentRow = page
        .locator('[data-label="students-table"] tbody tr', { hasText: studentEmail })
        .first();
      await expect(
        studentRow.locator(`[data-label="student-status-badge-${createdUserId}"]`)
      ).toContainText(/Pending/i);

      // 2. Verify 422 pre-activation enrollment gate
      const headers = await getBrowserApiHeaders(page);
      let targetGroupId = state.fixedGroupId;
      if (!targetGroupId) {
        const gRes = await request.get(`${API_URL}/groups/all?perPage=5`, { headers });
        targetGroupId = ((await gRes.json())?.data || [])[0]?.id;
      }
      expect(targetGroupId).toBeTruthy();

      const preRes = await request.post(`${API_URL}/students/${createdStudentId}/groups`, {
        headers,
        data: {
          groups: [
            {
              id: targetGroupId,
              nb_session: 4,
              rest_session: 4,
              price_per_month: 4000,
              current_month: 1,
              current_nb_session: 1,
              percentage: 50,
              discount: 0,
            },
          ],
        },
      });
      expect(preRes.status()).toBe(422);

      // 3. Activate student -> open Student Info -> Enroll in Group
      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="student-activate-${createdUserId}"]`),
        urlPattern: `/api/students/${createdStudentId}/activate`,
        method: "POST",
        expectedStatus: 200,
        afterFillPause: 0,
      });
      await expect(
        studentRow.locator(`[data-label="student-status-badge-${createdUserId}"]`)
      ).toContainText(/Activated/i);

      // Also check inscription fee modal if available
      await humanClick(page, page.locator(`[data-label="student-select-${createdUserId}"]`));
      const feeBtn = page.locator('[data-label="student-pay-inscription-fee"]').first();
      if (await feeBtn.isVisible().catch(() => false)) {
        await humanClick(page, feeBtn);
        const feesDialog = page.locator('[data-label="student-fees-dialog"]');
        if (await feesDialog.isVisible().catch(() => false)) {
          await humanClick(page, feesDialog.locator('[data-label="dialog-close"]').first());
        }
      }

      // Enroll in group
      await humanClick(page, page.locator('[data-label="student-register-group"]'));
      await expect(page.locator('[data-label="student-info-dialog"]')).toBeVisible();
      await humanClick(
        page,
        page.locator('[data-label="group-register-table"] [data-label^="group-register-checkbox-"]').first()
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="group-register-submit-btn"]'),
        urlPattern: `/api/students/${createdStudentId}/groups`,
        method: "POST",
        expectedStatus: 200,
      });

      // 4. Switch to Principal Desk via Navbar -> Wallet Deposit, Auto-Checkout Toggle & GroupPayModal
      await humanClick(page, page.locator('header a[href="/principal-desk"]').first());
      await page.waitForURL((u) => u.pathname === "/principal-desk", { timeout: 25_000 });
      await smoothScrollPreview(page);

      await humanType(page, page.locator('[data-label="desk-students-search"]'), studentFirst);
      await humanClick(
        page,
        page.locator('[data-label="desk-student-row"]', { hasText: studentFirst }).first()
      );
      await waitForAllLoadingDone(page);

      // Wallet Deposit + Auto-Checkout Toggle
      const infoCard = page.locator('[data-label="desk-student-info-card"]');
      await humanClick(page, infoCard.locator('[data-label="desk-action-wallet"]'));
      const walletDialog = page.locator('[data-label="desk-wallet-deposit-dialog"]');
      await expect(walletDialog).toBeVisible();
      await humanClick(page, walletDialog.locator('[data-label="desk-wallet-preset-1000"]'));
      await humanClick(page, walletDialog.locator('[data-label="desk-wallet-method-ccp"]'));
      await humanType(
        page,
        walletDialog.locator('[data-label="desk-wallet-notes-input"]'),
        "Student initial wallet top-up"
      );
      await humanSubmitAndAwait(page, {
        button: walletDialog.locator('[data-label="desk-wallet-deposit-submit"]'),
        urlPattern: /\/api\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: [200, 201],
      });

      const autoToggle = infoCard.locator('[data-label="desk-wallet-auto-checkout-toggle"]');
      if (await autoToggle.isEnabled().catch(() => false)) {
        await humanSubmitAndAwait(page, {
          button: autoToggle,
          urlPattern: /\/api\/wallet\/.+\/settings$/,
          method: "PUT",
          expectedStatus: 200,
          afterFillPause: 0,
        });
      }

      // GroupPayModal: Stepper +/- & settle existing + By Sessions (2 sessions) + receipt
      await humanClick(page, page.locator('[data-label^="desk-pay-group-"]').first());
      const payDialog = page.locator('[data-label="desk-group-pay-dialog"]');
      await expect(payDialog).toBeVisible();

      const minusBtn = payDialog.locator('[data-label="group-pay-amount-minus"]');
      if (await minusBtn.isEnabled()) {
        await humanClick(page, minusBtn);
        await humanClick(page, payDialog.locator('[data-label="group-pay-amount-plus"]'));
      }
      await humanSubmitAndAwait(page, {
        button: payDialog.locator('[data-label="group-pay-submit"]'),
        urlPattern: /\/api\/checkouts\/pay-group$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(payDialog.locator('[data-label="group-pay-print-receipt"]')).toBeVisible();
      await humanClick(page, payDialog.locator('[data-label="group-pay-done"]'));

      await humanClick(page, page.locator('[data-label="close-principal-desk"]'));

      updateFlowState({
        flowStudentId: createdStudentId,
        flowStudentUserId: createdUserId,
        flowStudentFirst: studentFirst,
        flowStudentEmail: studentEmail,
      });

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
