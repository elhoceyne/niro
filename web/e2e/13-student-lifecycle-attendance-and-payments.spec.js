import { test, expect } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

async function selectFirstDropdownOption(page, baseLabel) {
  await page.locator(`[data-label="${baseLabel}-trigger"]`).click();
  const menu = page.locator(`[data-label="${baseLabel}-menu"]`);
  await expect(menu).toBeVisible();
  const option = menu.locator('button[role="option"]').first();
  await expect(option).toBeVisible();
  await option.click();
}

test.describe.serial("Feature 3C: Student Lifecycle, Activation Gate, Enrollment, Attendance & Group Payments", () => {
  test.skip(IS_PROD_SAFE, "Mutating suite skipped in prod-safe mode");
  test("Full flow: student register -> 422 pre-activation gate -> activate -> enroll -> pay via GroupPayModal & stepper -> stop group -> attendance sheet", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const studentEmail = `e2e.student.${stamp}@niro.test`;
    const studentFirst = `Nour${stamp}`;
    const studentLast = "Benali";

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/students");
    await waitForAllLoadingDone(page);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    let createdStudentId = null;
    let createdUserId = null;

    try {
      const studentsTable = page.locator('[data-label="students-table"]');
      await expect(studentsTable).toBeVisible();
      await assertNoVisualOverflow(page);

      // 1. Register new student via StudentForm (starts pending activation)
      await page.locator('[data-label="student-register"]').click();
      const studentDialog = page.locator('[data-label="student-form-dialog"]');
      await expect(studentDialog).toBeVisible();

      await page.locator('[data-label="student-lastname-input"]').fill(studentLast);
      await page.locator('[data-label="student-firstname-input"]').fill(studentFirst);
      await page.locator('[data-label="student-birthplace-input"]').fill("Algiers");
      await page.locator('[data-label="student-address-input"]').fill("Hydra");
      await page.locator('[data-label="student-birthdate-input"]').fill("2009-05-14");
      await page.locator('[data-label="student-gender-select"]').selectOption("female");
      await page.locator('[data-label="student-email-input"]').fill(studentEmail);
      await selectFirstDropdownOption(page, "student-level");
      await page.locator('[data-label="student-phone-1"]').fill("0555443322");

      const createStudentRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="student-save"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdStudentPayload = await createStudentRes.json();
      createdStudentId = createdStudentPayload?.id || createdStudentPayload?.student?.id;
      createdUserId = createdStudentPayload?.user_id || createdStudentPayload?.user?.id;
      expect(createdStudentId).toBeTruthy();
      expect(createdUserId).toBeTruthy();
      await expect(studentDialog).not.toBeVisible();

      // Search for new student and verify Pending Activation badge
      await page.locator("#students-table-search").fill(studentEmail);
      await waitForAllLoadingDone(page);
      const studentRow = studentsTable.locator("tbody tr", { hasText: studentEmail });
      await expect(studentRow).toBeVisible();
      await expect(
        studentRow.locator(`[data-label="student-status-badge-${createdUserId}"]`)
      ).toContainText(/Pending/i);

      // 2. Verify pre-activation enrollment gate rejects with 422 via API (without triggering page console errors)
      const apiHeaders = {
        Authorization: `Bearer ${token}`,
        "X-School-Id": schoolId,
        ...(deptId ? { "X-Department-Id": deptId } : {}),
        Accept: "application/json",
      };
      const groupsRes = await request.get(`${API_URL}/groups/all?perPage=10`, {
        headers: apiHeaders,
      });
      expect(groupsRes.status()).toBe(200);
      const groupsPayload = await groupsRes.json();
      const firstGroup = (groupsPayload?.data || groupsPayload || [])[0];
      expect(firstGroup?.id).toBeTruthy();

      const preEnrollRes = await request.post(`${API_URL}/students/${createdStudentId}/groups`, {
        headers: apiHeaders,
        data: {
          groups: [
            {
              id: firstGroup.id,
              nb_session: firstGroup.nb_session || 4,
              rest_session: firstGroup.nb_session || 4,
              price_per_month: firstGroup.price_per_month || 3000,
              current_month: firstGroup.current_month || 1,
              current_nb_session: firstGroup.current_nb_session || 1,
              percentage: firstGroup.percentage || 50,
              discount: 0,
            },
          ],
        },
      });
      expect(preEnrollRes.status()).toBe(422);

      // 3. Activate student in UI & verify status badge transitions to Activated
      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="student-activate-${createdUserId}"]`),
        urlPattern: new RegExp(`/api/students/${createdStudentId}/activate$`),
        method: "POST",
        expectedStatus: 200,
      });

      await expect(
        studentRow.locator(`[data-label="student-status-badge-${createdUserId}"]`)
      ).toContainText(/Activated/i);

      // Select the newly activated student & enroll in first unenrolled group
      await page.locator(`[data-label="student-select-${createdUserId}"]`).click();
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="student-register-group"]').click();
      const infoDialog = page.locator('[data-label="student-info-dialog"]');
      await expect(infoDialog).toBeVisible();

      const regTable = page.locator('[data-label="group-register-table"]');
      await expect(regTable).toBeVisible();
      const firstCheckbox = regTable.locator('[data-label^="group-register-checkbox-"]').first();
      await expect(firstCheckbox).toBeVisible();
      await firstCheckbox.check();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="group-register-submit-btn"]'),
        urlPattern: new RegExp(`/api/students/${createdStudentId}/groups$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(infoDialog).not.toBeVisible();

      // 4. Switch to /principal-desk to test GroupPayModal, SessionPriceStepper, & Stop Subscription
      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="desk-students-search"]').fill(studentFirst);
      const deskStudentRow = page.locator('[data-label="desk-student-row"]', {
        hasText: studentFirst,
      }).first();
      await expect(deskStudentRow).toBeVisible();
      await deskStudentRow.click();
      await waitForAllLoadingDone(page);

      // Open GroupPayModal for enrolled group
      const payGroupBtn = page.locator('[data-label^="desk-pay-group-"]').first();
      await expect(payGroupBtn).toBeVisible();
      await payGroupBtn.click();

      const payDialog = page.locator('[data-label="desk-group-pay-dialog"]');
      await expect(payDialog).toBeVisible();

      // Test SessionPriceStepper minus then plus controls step by session price
      const amountInput = page.locator('[data-label="group-pay-amount-input"]');
      const initialAmount = Number(await amountInput.inputValue());
      const minusBtn = page.locator('[data-label="group-pay-amount-minus"]');
      if (await minusBtn.isEnabled()) {
        await minusBtn.click();
        const afterMinus = Number(await amountInput.inputValue());
        expect(afterMinus).toBeLessThan(initialAmount);
        await page.locator('[data-label="group-pay-amount-plus"]').click();
        const afterPlus = Number(await amountInput.inputValue());
        expect(afterPlus).toBeCloseTo(initialAmount, 1);
      }

      // Submit Settle Existing payment -> receipt preview -> Done
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="group-pay-submit"]'),
        urlPattern: /\/api\/checkouts\/pay-group$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(page.locator('[data-label="group-pay-done"]')).toBeVisible();
      await page.locator('[data-label="group-pay-done"]').click();
      await expect(payDialog).not.toBeVisible();

      // Re-open GroupPayModal -> test By Sessions mode (2 sessions)
      await page.locator('[data-label^="desk-pay-group-"]').first().click();
      await expect(payDialog).toBeVisible();
      await page.locator('[data-label="group-pay-mode-sessions"]').click();
      await page.locator('[data-label="group-pay-sessions-input"]').fill("2");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="group-pay-submit"]'),
        urlPattern: /\/api\/checkouts\/pay-group$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(page.locator('[data-label="group-pay-done"]')).toBeVisible();
      await page.locator('[data-label="group-pay-done"]').click();
      await expect(payDialog).not.toBeVisible();

      // Test Stop Group Subscription modal (keep_debt) -> verify Stopped badge
      await page.locator('[data-label^="desk-stop-group-"]').first().click();
      const stopDialog = page.locator('[data-label="desk-stop-settlement-dialog"]');
      await expect(stopDialog).toBeVisible();
      await page.locator('[data-label="desk-stop-mode-select"]').selectOption("keep_debt");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="desk-stop-confirm-btn"]'),
        urlPattern: new RegExp(`/api/principal-desk/students/${createdStudentId}/groups/.+/stop$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(stopDialog).not.toBeVisible();
      await expect(page.locator("text=Stopped").first()).toBeVisible();

      // 5. Verify /attendance loads cleanly and New Presence Sheet dialog opens without errors
      await page.goto("/attendance");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="presence-new-btn"]').click();
      await expect(page.locator('[data-label="presence-sessions-dialog"]')).toBeVisible();
      await waitForAllLoadingDone(page);

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
      if (createdUserId) {
        await request
          .delete(`${API_URL}/users/${createdUserId}`, {
            headers: {
              Authorization: `Bearer ${token}`,
              "X-School-Id": schoolId,
              ...(deptId ? { "X-Department-Id": deptId } : {}),
              Accept: "application/json",
            },
          })
          .catch(() => {});
      }
    }
  });
});
