import { test, expect } from "@playwright/test";
import {
  ACTORS,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  logoutViaUI,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

test.describe.serial("10 — Niro Platform ERP System Full E2E Flow", () => {
  test.skip(IS_PROD_SAFE, "Mutating suite skipped in prod-safe mode");
  const stamp = Date.now();
  const planCode = `vip_${stamp}`;
  const planName = `VIP E2E ${stamp}`;
  let createdPlanId = null;

  const empEmail = `erp.staff.${stamp}@niro.test`;
  const empPass = "NiroStaff123!";
  let createdEmpId = null;

  const expensePendingTitle = `Pending Domain ${stamp}`;
  const expenseSalaryTitle = `Monthly Salary E2E ${stamp}`;

  test("1. Super Admin operates all Niro Platform ERP modules: Charts, Wallet Adjust, Plans CRUD, Clients Billing, Expenses & Staff Scoping", async ({ page }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await page.goto("/saas/platform");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Verify Financials tab KPIs, Scope badge, and Recharts visualizations render cleanly
      await expect(page.locator('[data-label="niro-scope-badge"]')).toContainText(/Global Platform/i);
      await expect(page.locator('[data-label="niro-saas-revenue-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-mrr-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-paid-expenses-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-net-profit-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-platform-wallet-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-financial-charts"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-cashflow-chart"] svg.recharts-surface')).toBeVisible();
      await expect(page.locator('[data-label="niro-plan-chart"] svg.recharts-surface')).toBeVisible();

      // Step 1A: Wallet Adjust Deposit & Withdrawal + Ledger type filter
      const walletBeforeText = await page.locator('[data-label="niro-platform-wallet-kpi"]').textContent();
      await page.locator('[data-label="niro-wallet-adjust-btn"]').click();
      await expect(page.locator('[data-label="niro-wallet-dialog"]')).toBeVisible();
      await page.locator('[data-label="niro-wallet-direction"]').selectOption("in");
      await page.locator('[data-label="niro-wallet-amount"]').fill("75000");
      await page.locator('[data-label="niro-wallet-notes"]').fill(`Capital Deposit ${stamp}`);

      const walletDepPromise = page.waitForResponse(
        (res) => res.url().includes("/api/saas/platform/wallet/adjust") && res.request().method() === "POST"
      );
      await page.locator('[data-label="niro-wallet-save"]').click();
      expect((await walletDepPromise).status()).toBe(201);
      await waitForAllLoadingDone(page);

      const walletAfterText = await page.locator('[data-label="niro-platform-wallet-kpi"]').textContent();
      expect(walletAfterText).not.toEqual(walletBeforeText);

      // Filter ledger to platform_wallet_deposit and verify entry appears
      await page.locator('[data-label="niro-ledger-type-filter"]').selectOption("platform_wallet_deposit");
      await expect(page.locator('[data-label="niro-platform-ledger-table"]')).toContainText(`Capital Deposit ${stamp}`);
      await page.locator('[data-label="niro-ledger-type-filter"]').selectOption("all");

      // Step 1B: Subscription Plans Create, Edit, Toggle Active & Delete
      await page.locator('[data-label="niro-new-plan-btn"]').click();
      await expect(page.locator('[data-label="niro-plan-dialog"]')).toBeVisible();
      await page.locator('[data-label="niro-plan-code"]').fill(planCode);
      await page.locator('[data-label="niro-plan-name"]').fill(planName);
      await page.locator('[data-label="niro-plan-monthly"]').fill("45000");
      await page.locator('[data-label="niro-plan-discount"]').fill("20");
      await page.locator('[data-label="niro-plan-depts"]').fill("5");
      await page.locator('[data-label="niro-plan-students"]').fill("1000");

      const createPlanPromise = page.waitForResponse(
        (res) => res.url().includes("/api/saas/platform/plans") && res.request().method() === "POST"
      );
      await page.locator('[data-label="niro-plan-save"]').click();
      const createPlanRes = await createPlanPromise;
      expect(createPlanRes.status()).toBe(201);
      createdPlanId = (await createPlanRes.json()).plan.id;
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="niro-tab-plans"]').click();
      await expect(page.locator('[data-label="niro-plans-table"]')).toContainText(planName);

      // Edit Plan
      await page.locator(`[data-label="niro-edit-plan-${createdPlanId}"]`).click();
      await page.locator('[data-label="niro-plan-name"]').fill(`${planName} Pro`);
      const updPlanPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/saas/platform/plans/${createdPlanId}`) && res.request().method() === "PUT"
      );
      await page.locator('[data-label="niro-plan-save"]').click();
      expect((await updPlanPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="niro-plans-table"]')).toContainText(`${planName} Pro`);

      // Toggle Active
      const togglePromise = page.waitForResponse(
        (res) => res.url().includes(`/api/saas/platform/plans/${createdPlanId}`) && res.request().method() === "PUT"
      );
      await page.locator(`[data-label="niro-toggle-plan-${createdPlanId}"]`).click();
      expect((await togglePromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Delete Plan (unused)
      const delPlanPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/saas/platform/plans/${createdPlanId}`) && res.request().method() === "DELETE"
      );
      await page.locator(`[data-label="niro-delete-plan-${createdPlanId}"]`).click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await page.locator('[data-label="niro-alert-confirm"]').click();
      expect((await delPlanPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Step 1C: Niro Staff Create & Client Assignments (scoped ONLY to Niro Complex, NOT Atlas STEM)
      await page.locator('[data-label="niro-new-employee-btn"]').click();
      await expect(page.locator('[data-label="niro-employee-dialog"]')).toBeVisible();
      await page.locator('[data-label="niro-emp-firstname"]').fill("Rania");
      await page.locator('[data-label="niro-emp-lastname"]').fill("Khelifa");
      await page.locator('[data-label="niro-emp-email"]').fill(empEmail);
      await page.locator('[data-label="niro-emp-password"]').fill(empPass);

      const empSchoolCheckboxes = page.locator('[data-label^="niro-emp-school-"]');
      await expect(empSchoolCheckboxes.first()).toBeVisible();
      // Check ONLY Niro Flagship Complex
      const niroLabel = page.locator('[data-label="niro-employee-dialog"] label', { hasText: /Niro Flagship Complex/i }).first();
      await niroLabel.locator('input[type="checkbox"]').check();

      const createEmpPromise = page.waitForResponse(
        (res) => res.url().includes("/api/saas/platform/employees") && res.request().method() === "POST"
      );
      await page.locator('[data-label="niro-emp-save"]').click();
      const createEmpRes = await createEmpPromise;
      expect(createEmpRes.status()).toBe(201);
      createdEmpId = (await createEmpRes.json()).employee.id;
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="niro-tab-employees"]').click();
      await expect(page.locator('[data-label="niro-employees-table"]')).toContainText(empEmail);
      await expect(page.locator(`[data-label="niro-assign-emp-${createdEmpId}"]`)).toBeVisible();

      // Open Assign modal to confirm persistence and save cleanly
      await page.locator(`[data-label="niro-assign-emp-${createdEmpId}"]`).click();
      await expect(page.locator('[data-label="niro-assign-dialog"]')).toBeVisible();
      const syncPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/saas/platform/employees/${createdEmpId}/assignments`) && res.request().method() === "PUT"
      );
      await page.locator('[data-label="niro-assign-save"]').click();
      expect((await syncPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Step 1D: Clients Tab -> Record Subscription Payment for Niro Flagship Complex
      await page.locator('[data-label="niro-tab-clients"]').click();
      const clientsTable = page.locator('[data-label="niro-clients-table"]');
      await expect(clientsTable).toContainText(/Niro Flagship Complex/i);
      const recordSubBtn = clientsTable.locator("tr", { hasText: /Niro Flagship Complex/i }).locator('[data-label^="niro-client-record-sub-"]');
      await recordSubBtn.click();
      await expect(page.locator('[data-label="niro-record-sub-dialog"]')).toBeVisible();
      await page.locator('[data-label="niro-sub-amount"]').fill("35000");
      await page.locator('[data-label="niro-sub-notes"]').fill(`Niro ERP Renewal ${stamp}`);

      const subPromise = page.waitForResponse(
        (res) => res.url().includes("/api/saas/subscriptions/record") && res.request().method() === "POST"
      );
      await page.locator('[data-label="niro-sub-save"]').click();
      expect((await subPromise).status()).toBe(201);
      await waitForAllLoadingDone(page);

      // Step 1E: Expenses Tab -> Create Pending Salary Expense, Mark Paid, Create & Delete Temp Expense
      await page.locator('[data-label="niro-new-expense-btn"]').click();
      await expect(page.locator('[data-label="niro-expense-dialog"]')).toBeVisible();
      await page.locator('[data-label="niro-expense-title"]').fill(expenseSalaryTitle);
      await page.locator('[data-label="niro-expense-category"]').selectOption("salary");
      await page.locator('[data-label="niro-expense-recurrence"]').selectOption("monthly");
      await page.locator('[data-label="niro-expense-amount"]').fill("25000");
      await page.locator('[data-label="niro-expense-status"]').selectOption("pending");
      await page.locator('[data-label="niro-expense-employee"]').selectOption(createdEmpId);

      const exp1Promise = page.waitForResponse(
        (res) => res.url().includes("/api/saas/platform/expenses") && res.request().method() === "POST"
      );
      await page.locator('[data-label="niro-expense-save"]').click();
      const exp1Id = (await (await exp1Promise).json()).expense.id;
      await waitForAllLoadingDone(page);

      // Create disposable expense -> Delete it
      await page.locator('[data-label="niro-new-expense-btn"]').click();
      await page.locator('[data-label="niro-expense-title"]').fill(expensePendingTitle);
      await page.locator('[data-label="niro-expense-amount"]').fill("4000");
      await page.locator('[data-label="niro-expense-status"]').selectOption("pending");
      const exp2Promise = page.waitForResponse(
        (res) => res.url().includes("/api/saas/platform/expenses") && res.request().method() === "POST"
      );
      await page.locator('[data-label="niro-expense-save"]').click();
      const exp2Id = (await (await exp2Promise).json()).expense.id;
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="niro-tab-expenses"]').click();
      await expect(page.locator('[data-label="niro-expenses-table"]')).toContainText(expenseSalaryTitle);
      await expect(page.locator('[data-label="niro-expenses-table"]')).toContainText(expensePendingTitle);

      // Mark salary expense paid
      const payExpPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/saas/platform/expenses/${exp1Id}/pay`) && res.request().method() === "POST"
      );
      await page.locator(`[data-label="niro-pay-expense-${exp1Id}"]`).click();
      expect((await payExpPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Delete disposable pending expense
      await page.locator(`[data-label="niro-delete-expense-${exp2Id}"]`).click();
      const confirmDeleteBtn = page.locator('[data-label="niro-alert-confirm"]');
      await expect(confirmDeleteBtn).toBeVisible();
      const delExpPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/saas/platform/expenses/${exp2Id}`) && res.request().method() === "DELETE"
      );
      await confirmDeleteBtn.click();
      expect((await delExpPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="niro-expenses-table"]')).not.toContainText(expensePendingTitle);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("2. Scoped Niro Platform Employee logs in and sees ONLY assigned client data, permitted tabs & zero 403/5xx errors", async ({ page }) => {
    const diag = attachDiagnostics(page);
    try {
      await logoutViaUI(page).catch(() => {});
      await loginViaUI(page, { email: empEmail, password: empPass });

      // Dashboard renders scoped Niro Global Hub (Niro Flagship Complex visible, Atlas STEM Academy hidden)
      await page.goto("/dashboard");
      await waitForAllLoadingDone(page);
      const hubTable = page.locator('[data-label="global-schools-comparison-table"]');
      await expect(hubTable).toContainText(/Niro Flagship Complex/i);
      await expect(hubTable).not.toContainText(/Atlas STEM Academy/i);
      await expect(page.locator('[data-label="hub-open-platform-erp-link"]')).toBeVisible();

      // Open /saas/platform via hub button
      await page.locator('[data-label="hub-open-platform-erp-link"]').click();
      await page.waitForURL(/\/saas\/platform/);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Assigned Clients badge & permitted tabs ONLY (Financials, Clients), NO Plans/Expenses/Employees tabs or internal expense KPI/buttons
      await expect(page.locator('[data-label="niro-scope-badge"]')).toContainText(/Assigned Clients \(1\)/i);
      await expect(page.locator('[data-label="niro-tab-financials"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-tab-clients"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-tab-plans"]')).toHaveCount(0);
      await expect(page.locator('[data-label="niro-tab-expenses"]')).toHaveCount(0);
      await expect(page.locator('[data-label="niro-tab-employees"]')).toHaveCount(0);
      await expect(page.locator('[data-label="niro-paid-expenses-kpi"]')).toHaveCount(0);
      await expect(page.locator('[data-label="niro-new-plan-btn"]')).toHaveCount(0);
      await expect(page.locator('[data-label="niro-new-expense-btn"]')).toHaveCount(0);
      await expect(page.locator('[data-label="niro-new-employee-btn"]')).toHaveCount(0);

      // Charts render cleanly without 403s
      await expect(page.locator('[data-label="niro-cashflow-chart"] svg.recharts-surface')).toBeVisible();

      // Internal salary notes never leaked to scoped account manager ledger
      await expect(page.locator('[data-label="niro-platform-ledger-table"]')).not.toContainText(expenseSalaryTitle);

      // Clients tab strictly shows Niro Flagship Complex only
      await page.locator('[data-label="niro-tab-clients"]').click();
      await expect(page.locator('[data-label="niro-clients-table"]')).toContainText(/Niro Flagship Complex/i);
      await expect(page.locator('[data-label="niro-clients-table"]')).not.toContainText(/Atlas STEM Academy/i);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
