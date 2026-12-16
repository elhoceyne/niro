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

test.describe.serial("Feature 3D: School Finance ERP (Expenses, Ledger & Teacher Payouts)", () => {
  test.skip(IS_PROD_SAFE, "Mutating suite skipped in prod-safe mode");
  test("Expenses CRUD with department scoping, Unified Ledger filters + CSV export", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const expMarker = `E2E-EXP-${stamp}`;
    let createdExpenseId = null;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/financials/expenses");
    await waitForAllLoadingDone(page);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    const apiHeaders = {
      Authorization: `Bearer ${token}`,
      "X-School-Id": schoolId,
      ...(deptId ? { "X-Department-Id": deptId } : {}),
      Accept: "application/json",
    };

    try {
      const expensesTable = page.locator('[data-label="expenses-table"]');
      await expect(expensesTable).toBeVisible();
      await assertNoVisualOverflow(page);

      // 1. Open Add Expense modal & create department-scoped expense
      await page.locator('[data-label="add-expense-btn"]').click();
      const dialog = page.locator('[data-label="expense-form-dialog"]');
      await expect(dialog).toBeVisible();

      await page.locator('[data-label="expense-total-input"]').fill("1750");
      await page.locator('[data-label="expense-type-input"]').fill("Supplies E2E");
      await page.locator('[data-label="expense-date"]').fill("2026-12-15");

      const deptSelect = page.locator('[data-label="expense-department"]');
      const firstDeptValue = await deptSelect.evaluate((el) => {
        const opts = Array.from(el.options).filter((o) => o.value);
        return opts[0]?.value || "";
      });
      if (firstDeptValue) {
        await deptSelect.selectOption(firstDeptValue);
      }

      await page.locator('[data-label="expense-description-input"]').fill(expMarker);

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="expense-form-submit-btn"]'),
        urlPattern: /\/api\/expenses$/,
        method: "POST",
        expectedStatus: 201,
      });
      const created = await createRes.json();
      createdExpenseId = created?.id;
      expect(createdExpenseId).toBeTruthy();
      await expect(dialog).not.toBeVisible();

      await expect(expensesTable.locator("tbody tr", { hasText: expMarker })).toBeVisible();

      // 2. Department filter switching
      const filterSelect = page.locator('[data-label="expenses-department-filter"]');
      if (firstDeptValue) {
        await filterSelect.selectOption(firstDeptValue);
        await waitForAllLoadingDone(page);
        await expect(expensesTable.locator("tbody tr", { hasText: expMarker })).toBeVisible();

        await filterSelect.selectOption("school_wide");
        await waitForAllLoadingDone(page);
        await expect(expensesTable.locator("tbody tr", { hasText: expMarker })).toHaveCount(0);

        await filterSelect.selectOption("all");
        await waitForAllLoadingDone(page);
        await expect(expensesTable.locator("tbody tr", { hasText: expMarker })).toBeVisible();
      }

      // 3. Edit created expense amount & description
      await page.locator(`[data-label="edit-expense-${createdExpenseId}"]`).click();
      await expect(dialog).toBeVisible();
      await page.locator('[data-label="expense-total-input"]').fill("1950");
      await page.locator('[data-label="expense-description-input"]').fill(`${expMarker}-EDITED`);

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="expense-form-submit-btn"]'),
        urlPattern: new RegExp(`/api/expenses/${createdExpenseId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(dialog).not.toBeVisible();
      await expect(
        expensesTable.locator("tbody tr", { hasText: `${expMarker}-EDITED` })
      ).toBeVisible();

      // 4. Navigate to Unified Transaction Ledger & verify entries + filters + CSV export
      await page.goto("/financials/transactions");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const ledgerTable = page.locator('[data-label="transactions-ledger-table"]');
      await expect(ledgerTable).toBeVisible();

      await page.locator('[data-label="ledger-dir-out"]').click();
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="ledger-type-filter"]').selectOption("expense");
      await waitForAllLoadingDone(page);
      await page.locator("#ledger-transactions-search").fill(expMarker);
      await waitForAllLoadingDone(page);

      await expect(ledgerTable.locator("tbody tr", { hasText: expMarker }).first()).toBeVisible();

      // Export filtered CSV via API intercept
      const exportPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions/export") &&
          res.request().method() === "GET",
        { timeout: 25_000 }
      );
      await page.locator('[data-label="ledger-export-csv"]').click();
      const exportRes = await exportPromise;
      expect(exportRes.status()).toBe(200);
      expect(String(exportRes.headers()["content-type"] || "").toLowerCase()).toContain("text/csv");

      await page.locator('[data-label="ledger-clear-filters"]').click();
      await waitForAllLoadingDone(page);

      // 5. Return to Expenses and delete via confirm dialog
      await page.goto("/financials/expenses");
      await waitForAllLoadingDone(page);
      await page.locator(`[data-label="delete-expense-${createdExpenseId}"]`).click();
      const confirmDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(confirmDialog).toBeVisible();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/expenses/${createdExpenseId}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      await expect(expensesTable.locator("tbody tr", { hasText: `${expMarker}-EDITED` })).toHaveCount(0);
      createdExpenseId = null;

      diag.assertClean();
    } finally {
      if (createdExpenseId) {
        await request
          .delete(`${API_URL}/expenses/${createdExpenseId}`, { headers: apiHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });

  test("Principal Desk Quick Expense + Teacher Payout settle, double-pay 409 guard, CSV export & void reversal", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const quickMarker = `DESK-EXP-${stamp}`;
    let quickExpenseId = null;
    let settledPayoutId = null;
    let settledPayoutVoided = false;

    await loginViaUI(page, ACTORS.school1Admin);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    const apiHeaders = {
      Authorization: `Bearer ${token}`,
      "X-School-Id": schoolId,
      ...(deptId ? { "X-Department-Id": deptId } : {}),
      Accept: "application/json",
    };

    try {
      // Find a teacher with unpaid payout items (so we don't mutate unrelated balances permanently — we'll void at the end)
      const previewRes = await request.get(
        `${API_URL}/payouts/preview?category=group_teacher&only_passed_periods=0`,
        { headers: apiHeaders }
      );
      expect(previewRes.status()).toBe(200);
      const previewList = (await previewRes.json())?.data || [];
      const targetTeacher =
        previewList.find((row) => Number(row.passed_unpaid_balance || 0) > 0) ||
        previewList.find((row) => Number(row.unpaid_balance || 0) > 0 && row.unpaid_items?.length > 0);
      expect(targetTeacher, "Expected at least one seeded teacher with unpaid payout items").toBeTruthy();

      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // 1. Quick Expense on Principal Desk right panel
      const quickCard = page.locator('[data-label="desk-quick-expense-card"]');
      await expect(quickCard).toBeVisible();
      await page.locator('[data-label="desk-expense-amount"]').fill("650");
      await page.locator('[data-label="desk-expense-description"]').fill(quickMarker);

      const quickExpRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="desk-expense-submit"]'),
        urlPattern: /\/api\/expenses$/,
        method: "POST",
        expectedStatus: 201,
      });
      const quickExpJson = await quickExpRes.json();
      quickExpenseId = quickExpJson?.id;
      expect(quickExpenseId).toBeTruthy();

      // 2. Select target teacher in DeskTeachersListCard
      const teacherRow = page
        .locator('[data-label="desk-teacher-row"]', { hasText: targetTeacher.recipient_name })
        .first();
      await expect(teacherRow).toBeVisible();
      await teacherRow.click();

      const teacherPanel = page.locator('[data-label="desk-teacher-tables-panel"]');
      await expect(teacherPanel).toBeVisible();

      // Toggle off passed-only if the teacher's items are in-progress
      const settleBtn = page.locator('[data-label="desk-settle-teacher-payout-btn"]');
      const passedToggle = page.locator('[data-label="desk-teacher-card-passed-only"]');
      if (await settleBtn.isDisabled()) {
        if ((await passedToggle.isVisible()) && (await passedToggle.isChecked())) {
          await passedToggle.uncheck();
        }
      }
      await expect(settleBtn).toBeEnabled();

      // 3. Settle Teacher Payout
      await settleBtn.click();
      const settleDialog = page.locator('[data-label="desk-settle-teacher-payout-dialog"]');
      await expect(settleDialog).toBeVisible();

      // Ensure unpaid items are enabled even if modal opened with passed-only
      const modalPassedToggle = settleDialog.locator('[data-label="desk-teacher-passed-periods-toggle"]');
      const confirmSettleBtn = page.locator('[data-label="desk-confirm-settle-teacher-payout"]');
      if ((await confirmSettleBtn.isDisabled()) && (await modalPassedToggle.isChecked())) {
        await modalPassedToggle.uncheck();
      }
      await expect(confirmSettleBtn).toBeEnabled();

      await page.locator('[data-label="desk-teacher-method-bank_transfer"]').click();
      await page.locator('[data-label="desk-teacher-payout-notes"]').fill(`E2E Payout ${stamp}`);

      // Capture exact request items from the first item before submitting so we can test 409 double-pay guard
      const settleRes = await submitAndAwaitResponse(page, {
        button: confirmSettleBtn,
        urlPattern: /\/api\/payouts\/settle$/,
        method: "POST",
        expectedStatus: 201,
      });
      const settleJson = await settleRes.json();
      const payout = settleJson?.payout;
      expect(payout?.id).toBeTruthy();
      expect(payout?.reference_code).toBeTruthy();
      settledPayoutId = payout.id;
      await expect(settleDialog).not.toBeVisible();

      const payoutsTable = page.locator('[data-label="desk-teacher-payouts-table"]');
      await expect(payoutsTable.locator("tbody tr", { hasText: payout.reference_code })).toBeVisible();

      // 4. Double-pay guard (409 Conflict) on settled items via API
      const settledItems = (payout.items || []).map((it) => ({
        source_type: it.source_type,
        source_id: it.source_id,
        recipient_key: it.recipient_key,
        gross_amount: Number(it.gross_amount || 0),
        payout_amount: Number(it.payout_amount || 0),
      }));
      if (settledItems.length > 0) {
        const dupRes = await request.post(`${API_URL}/payouts/settle`, {
          headers: apiHeaders,
          data: {
            category: "group_teacher",
            recipient_key: targetTeacher.recipient_key,
            recipient_type: "teacher",
            recipient_teacher_id: targetTeacher.recipient_teacher_id,
            recipient_name: targetTeacher.recipient_name,
            payment_method: "bank_transfer",
            items: settledItems,
          },
        });
        expect(dupRes.status()).toBe(409);
      }

      // 5. Export Teacher Payouts Excel CSV
      const exportPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET",
        { timeout: 25_000 }
      );
      await page.locator('[data-label="desk-export-teacher-payouts"]').click();
      const exportRes = await exportPromise;
      expect(exportRes.status()).toBe(200);
      expect(String(exportRes.headers()["content-type"] || "").toLowerCase()).toContain("text/csv");

      // 6. Void Payout directly from Desk payouts table (restores unpaid balance cleanly!)
      const voidBtn = page.locator(`[data-label="desk-void-teacher-payout-${settledPayoutId}"]`);
      await expect(voidBtn).toBeVisible();
      await voidBtn.click();

      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/payouts/${settledPayoutId}/void$`),
        method: "POST",
        expectedStatus: 200,
      });
      settledPayoutVoided = true;
      await expect(voidBtn).toHaveCount(0);

      diag.assertClean();
    } finally {
      if (settledPayoutId && !settledPayoutVoided) {
        await request
          .post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers: apiHeaders })
          .catch(() => {});
      }
      if (quickExpenseId) {
        await request
          .delete(`${API_URL}/expenses/${quickExpenseId}`, { headers: apiHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });
});
