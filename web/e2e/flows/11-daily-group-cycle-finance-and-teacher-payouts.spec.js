import {
  API_URL,
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
  getBrowserApiHeaders,
  humanClick,
  humanConfirmAlert,
  humanLogin,
  humanLogout,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  readFlowState,
  smoothScrollPreview,
  test,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 11 — Group Cycle Per-Session Payments, Teacher Payouts, 409 Double-Pay Guard, CSV & Void", () => {
  test("Execute per-session payment, toggle passed periods, settle Teacher Payout, assert 409 double-pay guard, export CSV & void reversal", async ({
    page,
    request,
  }) => {
    test.setTimeout(480_000);
    const diag = attachDiagnostics(page);
    const actor = getActiveSchoolActor();
    const state = readFlowState();
    const stamp = Date.now().toString().slice(-6);
    const targetTeacherHint = state.teacher1First || "Amine";

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      await humanClick(page, page.locator('header a[href="/principal-desk"]').first());
      await page.waitForURL((u) => u.pathname === "/principal-desk", { timeout: 25_000 });
      await smoothScrollPreview(page);

      // Ensure a session payment exists for the student -> group cycle
      const searchHint = state.flowStudentFirst || "Lina";
      await humanType(page, page.locator('[data-label="desk-students-search"]'), searchHint);
      await humanClick(
        page,
        page.locator('[data-label="desk-student-row"]', { hasText: searchHint }).first()
      );
      await waitForAllLoadingDone(page);

      const payBtn = page.locator('[data-label^="desk-pay-group-"]').first();
      if (await payBtn.isVisible().catch(() => false)) {
        await humanClick(page, payBtn);
        const payDialog = page.locator('[data-label="desk-group-pay-dialog"]');
        await expect(payDialog).toBeVisible();
        await humanClick(page, payDialog.locator('[data-label="group-pay-mode-sessions"]'));
        await humanType(page, payDialog.locator('[data-label="group-pay-sessions-input"]'), "2");
        await humanSubmitAndAwait(page, {
          button: payDialog.locator('[data-label="group-pay-submit"]'),
          urlPattern: /\/api\/checkouts\/pay-group$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        await humanClick(page, payDialog.locator('[data-label="group-pay-done"]'));
      }

      // Select Teacher in DeskTeachersListCard -> toggle passed filter -> settle -> 409 check -> CSV -> void
      const teacherRow = page
        .locator('[data-label="desk-teacher-row"]', { hasText: targetTeacherHint })
        .first();
      await humanClick(page, teacherRow);
      await expect(page.locator('[data-label="desk-teacher-tables-panel"]')).toBeVisible();

      const settleBtn = page.locator('[data-label="desk-settle-teacher-payout-btn"]');
      const passedToggle = page.locator('[data-label="desk-teacher-card-passed-only"]');
      if (await settleBtn.isDisabled()) {
        if ((await passedToggle.isVisible()) && (await passedToggle.isChecked())) {
          await humanClick(page, passedToggle);
        }
      }

      if (await settleBtn.isEnabled()) {
        await humanClick(page, settleBtn);
        const settleDialog = page.locator('[data-label="desk-settle-teacher-payout-dialog"]');
        await expect(settleDialog).toBeVisible();
        const modalToggle = settleDialog.locator('[data-label="desk-teacher-passed-periods-toggle"]');
        const confirmBtn = page.locator('[data-label="desk-confirm-settle-teacher-payout"]');
        if ((await confirmBtn.isDisabled()) && (await modalToggle.isChecked())) {
          await humanClick(page, modalToggle);
        }
        await humanClick(page, page.locator('[data-label="desk-teacher-method-bank_transfer"]'));
        await humanType(
          page,
          page.locator('[data-label="desk-teacher-payout-notes"]'),
          `Cycle Payout ${stamp}`
        );

        const settleRes = await humanSubmitAndAwait(page, {
          button: confirmBtn,
          urlPattern: /\/api\/payouts\/settle$/,
          method: "POST",
          expectedStatus: 201,
        });
        const payout = (await settleRes.json())?.payout;
        expect(payout?.id).toBeTruthy();

        // 409 Double-Pay API guard
        const headers = await getBrowserApiHeaders(page);
        const positiveItems = (payout.items || []).filter((it) => Number(it.payout_amount) > 0);
        if (positiveItems.length) {
          const dupRes = await request.post(`${API_URL}/payouts/settle`, {
            headers,
            data: {
              category: "group_teacher",
              recipient_key: payout.recipient_key,
              recipient_type: "teacher",
              recipient_teacher_id: payout.recipient_teacher_id,
              recipient_name: payout.recipient_name,
              payment_method: "bank_transfer",
              items: positiveItems.map((it) => ({
                source_type: it.source_type,
                source_id: it.source_id,
                recipient_key: it.recipient_key,
                gross_amount: Number(it.gross_amount || 0),
                payout_amount: Number(it.payout_amount),
              })),
            },
          });
          expect(dupRes.status()).toBe(409);
        }

        // Export Teacher Payouts CSV report
        const csvPromise = page.waitForResponse(
          (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET"
        );
        await humanClick(page, page.locator('[data-label="desk-export-teacher-payouts"]'));
        const csvRes = await csvPromise;
        expect(csvRes.status()).toBe(200);
        expect(String(csvRes.headers()["content-type"] || "").toLowerCase()).toContain("text/csv");

        // Void reversal restores clean unpaid state
        await humanClick(
          page,
          page.locator(`[data-label="desk-void-teacher-payout-${payout.id}"]`)
        );
        await humanConfirmAlert(page, `/api/payouts/${payout.id}/void`, "POST", 200);
      }

      await humanClick(page, page.locator('[data-label="close-principal-desk"]'));
      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
