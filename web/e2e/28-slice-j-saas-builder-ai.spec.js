import { test, expect } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  logoutViaUI,
  setLocaleAndTheme,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

test.use({ video: "off" });

const SAMPLE_SVG_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240"><rect width="320" height="240" fill="#1d4ed8"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-size="22" font-family="sans-serif">Niro Campus</text></svg>'
  );

async function stubReverbWebSocket(page) {
  await page.routeWebSocket(/\/app\/your-reverb-app-key/, (ws) => {
    ws.send(
      JSON.stringify({
        event: "pusher:connection_established",
        data: JSON.stringify({ socket_id: "e2e.1", activity_timeout: 120 }),
      })
    );
    ws.onMessage((msg) => {
      try {
        const parsed = JSON.parse(String(msg));
        if (parsed.event === "pusher:ping") {
          ws.send(JSON.stringify({ event: "pusher:pong", data: {} }));
        } else if (parsed.event === "pusher:subscribe") {
          ws.send(
            JSON.stringify({
              event: "pusher_internal:subscription_succeeded",
              channel: parsed.data?.channel,
              data: {},
            })
          );
        }
      } catch {
        // Ignore malformed WebSocket frames
      }
    });
  });
}

async function getAuthHeaders(page) {
  const token = await page.evaluate(() => window.localStorage.getItem("token"));
  const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
  if (!token) return null;
  return {
    Authorization: `Bearer ${token}`,
    ...(schoolId ? { "X-School-Id": schoolId } : {}),
    Accept: "application/json",
  };
}

test.describe.serial("28 — Slice J: Niro Platform ERP, Schools, Departments, Pages, Builder & AI Studio", () => {
  test.beforeEach(async ({ page }) => {
    await stubReverbWebSocket(page);
  });

  // ---------------------------------------------------------------------------
  // 1. Read-Only Route Coverage Across All 7 Slice J Routes (Prod-Safe)
  // ---------------------------------------------------------------------------
  test("1. Read-only smoke across all 7 Slice J routes + EN/AR layout & 404 resilience", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [404] });
    try {
      await loginViaUI(page, ACTORS.superAdmin);

      // Route 1: /saas/platform
      await page.goto("/saas/platform");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="niro-platform-erp"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-scope-badge"]')).toContainText(
        /Global Platform|Assigned Clients/i
      );
      await expect(page.locator('[data-label="niro-tab-financials"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-tab-clients"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-tab-plans"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-tab-expenses"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-tab-employees"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-cashflow-chart"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-plan-chart"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-platform-ledger-table"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      // Route 2: /saas/schools
      const schoolsGet = page.waitForResponse(
        (res) => res.url().includes("/api/schools") && res.request().method() === "GET"
      );
      await page.goto("/saas/schools");
      expect((await schoolsGet).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="schools-global-hub-link"]')).toBeVisible();
      await expect(page.locator('[data-label="schools-export-csv-btn"]')).toBeVisible();
      await expect(page.locator('[data-label="schools-new-btn"]')).toBeVisible();
      await expect(page.locator('[data-label="schools-search-input"]')).toBeVisible();
      for (const st of ["all", "pending", "active", "trial", "suspended", "rejected"]) {
        await expect(page.locator(`[data-label="schools-filter-${st}"]`)).toBeVisible();
      }
      const firstSchoolCard = page.locator('[data-label^="school-card-"]').first();
      await expect(firstSchoolCard).toBeVisible();
      await assertNoVisualOverflow(page);

      // Route 3: /saas/schools/:schoolId/departments (via school card link)
      const firstDeptLink = firstSchoolCard.locator('[data-label^="school-departments-link-"]');
      await expect(firstDeptLink).toBeVisible();
      await firstDeptLink.click();
      await page.waitForURL(/\/saas\/schools\/[^/]+\/departments$/);
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="departments-table"]')).toBeVisible();
      await expect(page.locator('[data-label="dept-all-pages-link"]')).toBeVisible();
      await expect(page.locator('[data-label="dept-new-btn"]')).toBeVisible();
      await expect(page.locator("#departments-search")).toBeVisible();
      await expect(page.locator('[data-label="dept-type-filter"]')).toBeVisible();
      await expect(page.locator('[data-label="dept-mode-filter"]')).toBeVisible();
      await expect(page.locator('[data-label="dept-status-filter"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      // Route 4: /saas/departments (fallback school resolution + school selector)
      await page.goto("/saas/departments");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="departments-table"]')).toBeVisible();
      const deptSchoolSel = page.locator('[data-label="dept-school-selector"]');
      if (await deptSchoolSel.isVisible().catch(() => false)) {
        const opts = await deptSchoolSel.locator("option").evaluateAll((els) =>
          els.map((o) => o.value)
        );
        if (opts.length > 1) {
          await deptSchoolSel.selectOption(opts[1]);
          await waitForAllLoadingDone(page);
          await deptSchoolSel.selectOption(opts[0]);
          await waitForAllLoadingDone(page);
        }
      }
      await assertNoVisualOverflow(page);

      // Route 5: /saas/pages
      await page.goto("/saas/pages");
      await waitForAllLoadingDone(page);
      await expect(page.locator("#pages-school-filter")).toBeVisible();
      await expect(page.locator("#pages-dept-filter")).toBeVisible();
      await expect(page.locator("#pages-status-filter")).toBeVisible();
      await expect(page.locator("#pages-search")).toBeVisible();
      await expect(page.locator('[data-label="pages-view-cards"]')).toBeVisible();
      await expect(page.locator('[data-label="pages-view-table"]')).toBeVisible();

      // Switch to table view and verify sortable headers
      await page.locator('[data-label="pages-view-table"]').click();
      await expect(page.locator("table thead th button", { hasText: /Page/i })).toBeVisible();
      await page.locator("table thead th button", { hasText: /Page/i }).click();
      await assertNoVisualOverflow(page);
      await page.locator('[data-label="pages-view-cards"]').click();

      // Route 6: /saas/ai-agent
      await page.goto("/saas/ai-agent");
      await waitForAllLoadingDone(page);
      await expect(page.locator("#ai-school-selector")).toBeVisible();
      await expect(page.locator('[data-label="ai-open-public-portal"]')).toBeVisible();
      await expect(page.locator('[data-label="ai-tab-config"]')).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await page.locator('[data-label="ai-tab-playground"]').click();
      await expect(page.getByText(/4-Stage Orchestrator Trace/i)).toBeVisible();
      await page.locator('[data-label="ai-tab-analytics"]').click();
      await waitForAllLoadingDone(page);
      await expect(page.locator("#ai-telemetry-search")).toBeVisible();
      await page.locator('[data-label="ai-tab-kill-switches"]').click();
      await expect(page.getByText(/Tier 1: Global Platform Kill Switch/i)).toBeVisible();
      await assertNoVisualOverflow(page);

      // RTL Dark & EN Light spot-check on /saas/pages
      await page.goto("/saas/pages");
      await waitForAllLoadingDone(page);
      await setLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });

      // Route 7: /builder/:pageId (read-only navigation on seeded page + 404 check)
      const firstBuilderLink = page.locator('[data-label^="page-builder-link-"]').first();
      await expect(firstBuilderLink).toBeVisible();
      await firstBuilderLink.click();
      await page.waitForURL(/\/builder\/[^/]+$/);
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="builder-studio-page"]')).toBeVisible();
      await expect(page.locator('[data-label="builder-toolbar"]')).toBeVisible();
      await expect(page.locator('[data-label="builder-canvas"]')).toBeVisible();
      await expect(page.locator('[data-label="builder-elements-panel"]')).toBeVisible();

      // Switch devices and back to desktop cleanly
      await page.locator('[data-label="builder-device-tablet"]').click();
      await page.locator('[data-label="builder-device-mobile"]').click();
      await page.locator('[data-label="builder-device-desktop"]').click();

      // Back to /saas/pages cleanly without leaving dirty state
      await page.locator('[data-label="builder-back-btn"]').click();
      await page.waitForURL(/\/saas\/pages/);
      await waitForAllLoadingDone(page);

      // Negative path: non-existent builder page shows error recovery screen
      await page.goto("/builder/999999");
      for (let i = 0; i < 4; i += 1) {
        const confirmBtn = page.locator('[data-label="niro-alert-confirm"]').first();
        const visible = await confirmBtn.isVisible({ timeout: i === 0 ? 10_000 : 1200 }).catch(() => false);
        if (!visible) break;
        await confirmBtn.click();
      }
      await waitForAllLoadingDone(page);
      await expect(page.getByRole("alert")).toBeVisible();
      await expect(page.getByRole("link", { name: /Back to Pages/i })).toBeVisible();

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 2. /saas/platform — Niro Platform ERP Full Interactive Flow
  // ---------------------------------------------------------------------------
  test("2. /saas/platform: Wallet Adjust, Plans CRUD, Staff & Assignments, Clients Payment, Expenses & Scoped Employee", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const planCode = `slicej_${stamp}`;
    const planName = `SliceJ Plan ${stamp}`;
    const empEmail = `slicej.emp.${stamp}@niro.test`;
    const empPass = "NiroStaff123!";
    const salaryTitle = `SliceJ Salary ${stamp}`;
    const tempExpenseTitle = `SliceJ Temp Exp ${stamp}`;

    let createdPlanId = null;
    let createdEmpId = null;
    let paidExpenseId = null;
    let pendingExpenseId = null;
    let walletAdjustedNet = 0;
    let adminHeaders = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      adminHeaders = await getAuthHeaders(page);

      await page.goto("/saas/platform");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // 2A. Financials tab: 5 KPIs, Recharts charts, Ledger filter, Wallet Adjust (+1000 then -1000 to restore)
      await expect(page.locator('[data-label="niro-scope-badge"]')).toContainText(/Global Platform/i);
      await expect(page.locator('[data-label="niro-saas-revenue-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-mrr-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-paid-expenses-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-net-profit-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-platform-wallet-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-cashflow-chart"] svg.recharts-surface')).toBeVisible();
      await expect(page.locator('[data-label="niro-plan-chart"] svg.recharts-surface')).toBeVisible();

      const walletBefore = await page.locator('[data-label="niro-platform-wallet-kpi"]').textContent();
      await page.locator('[data-label="niro-wallet-adjust-btn"]').click();
      const walletDialog = page.locator('[data-label="niro-wallet-dialog"]');
      await expect(walletDialog).toBeVisible();
      await page.locator('[data-label="niro-wallet-direction"]').selectOption("in");
      await page.locator('[data-label="niro-wallet-amount"]').fill("1000");
      await page.locator('[data-label="niro-wallet-method"]').selectOption("bank_transfer");
      await page.locator('[data-label="niro-wallet-notes"]').fill(`SliceJ Deposit ${stamp}`);

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-wallet-save"]'),
        urlPattern: /\/api\/saas\/platform\/wallet\/adjust$/,
        method: "POST",
        expectedStatus: 201,
      });
      walletAdjustedNet += 1000;
      await expect(walletDialog).not.toBeVisible();
      expect(await page.locator('[data-label="niro-platform-wallet-kpi"]').textContent()).not.toEqual(
        walletBefore
      );

      // Ledger filter: deposit -> withdrawal -> all
      await page.locator('[data-label="niro-ledger-type-filter"]').selectOption("platform_wallet_deposit");
      await expect(page.locator('[data-label="niro-platform-ledger-table"]')).toContainText(
        `SliceJ Deposit ${stamp}`
      );
      await page.locator('[data-label="niro-ledger-type-filter"]').selectOption("saas_subscription");
      await page.locator('[data-label="niro-ledger-type-filter"]').selectOption("all");

      // Withdraw matching 1000 to keep wallet net balance unchanged
      await page.locator('[data-label="niro-wallet-adjust-btn"]').click();
      await page.locator('[data-label="niro-wallet-direction"]').selectOption("out");
      await page.locator('[data-label="niro-wallet-amount"]').fill("1000");
      await page.locator('[data-label="niro-wallet-method"]').selectOption("cash");
      await page.locator('[data-label="niro-wallet-notes"]').fill(`SliceJ Offset ${stamp}`);
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-wallet-save"]'),
        urlPattern: /\/api\/saas\/platform\/wallet\/adjust$/,
        method: "POST",
        expectedStatus: 201,
      });
      walletAdjustedNet -= 1000;

      // 2B. Plans tab: Create -> Edit -> Toggle Active -> Delete (confirmAction)
      await page.locator('[data-label="niro-new-plan-btn"]').click();
      const planDialog = page.locator('[data-label="niro-plan-dialog"]');
      await expect(planDialog).toBeVisible();
      await page.locator('[data-label="niro-plan-code"]').fill(planCode);
      await page.locator('[data-label="niro-plan-name"]').fill(planName);
      await page.locator('[data-label="niro-plan-monthly"]').fill("39000");
      await page.locator('[data-label="niro-plan-discount"]').fill("15");
      await page.locator('[data-label="niro-plan-depts"]').fill("4");
      await page.locator('[data-label="niro-plan-students"]').fill("800");

      const createPlanRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-plan-save"]'),
        urlPattern: /\/api\/saas\/platform\/plans$/,
        method: "POST",
        expectedStatus: 201,
      });
      createdPlanId = (await createPlanRes.json()).plan.id;
      await expect(planDialog).not.toBeVisible();

      await page.locator('[data-label="niro-tab-plans"]').click();
      await expect(page.locator('[data-label="niro-plans-table"]')).toContainText(planName);

      // Edit Plan
      await page.locator(`[data-label="niro-edit-plan-${createdPlanId}"]`).click();
      await expect(planDialog).toBeVisible();
      await expect(page.locator('[data-label="niro-plan-code"]')).toBeDisabled();
      await page.locator('[data-label="niro-plan-name"]').fill(`${planName} Edited`);
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-plan-save"]'),
        urlPattern: new RegExp(`/api/saas/platform/plans/${createdPlanId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(page.locator('[data-label="niro-plans-table"]')).toContainText(`${planName} Edited`);

      // Toggle Active
      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="niro-toggle-plan-${createdPlanId}"]`),
        urlPattern: new RegExp(`/api/saas/platform/plans/${createdPlanId}$`),
        method: "PUT",
        expectedStatus: 200,
      });

      // Delete Plan with confirmAction
      await page.locator(`[data-label="niro-delete-plan-${createdPlanId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/saas/platform/plans/${createdPlanId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      createdPlanId = null;

      // 2C. Niro Staff Create & Assign Schools/Permissions
      await page.locator('[data-label="niro-new-employee-btn"]').click();
      const empDialog = page.locator('[data-label="niro-employee-dialog"]');
      await expect(empDialog).toBeVisible();
      await page.locator('[data-label="niro-emp-firstname"]').fill("Yasmine");
      await page.locator('[data-label="niro-emp-lastname"]').fill("Mansour");
      await page.locator('[data-label="niro-emp-email"]').fill(empEmail);
      await page.locator('[data-label="niro-emp-password"]').fill(empPass);

      const niroSchoolLabel = empDialog
        .locator("label", { hasText: /Niro (Flagship|Algiers) Complex/i })
        .first();
      await niroSchoolLabel.locator('input[type="checkbox"]').check();

      const createEmpRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-emp-save"]'),
        urlPattern: /\/api\/saas\/platform\/employees$/,
        method: "POST",
        expectedStatus: 201,
      });
      createdEmpId = (await createEmpRes.json()).employee.id;
      await expect(empDialog).not.toBeVisible();

      await page.locator('[data-label="niro-tab-employees"]').click();
      await expect(page.locator('[data-label="niro-employees-table"]')).toContainText(empEmail);

      // Open Assign modal & toggle permissions
      await page.locator(`[data-label="niro-assign-emp-${createdEmpId}"]`).click();
      const assignDialog = page.locator('[data-label="niro-assign-dialog"]');
      await expect(assignDialog).toBeVisible();
      await page.locator('[data-label="niro-assign-perm-saas_clients"]').check();
      await page.locator('[data-label="niro-assign-perm-saas_financials"]').check();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-assign-save"]'),
        urlPattern: new RegExp(`/api/saas/platform/employees/${createdEmpId}/assignments$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(assignDialog).not.toBeVisible();

      // 2D. Clients tab -> Record Subscription Payment modal
      await page.locator('[data-label="niro-tab-clients"]').click();
      const clientsTable = page.locator('[data-label="niro-clients-table"]');
      await expect(clientsTable).toContainText(/Niro (Flagship|Algiers) Complex/i);
      await clientsTable
        .locator("tr", { hasText: /Niro (Flagship|Algiers) Complex/i })
        .locator('[data-label^="niro-client-record-sub-"]')
        .click();

      const subDialog = page.locator('[data-label="niro-record-sub-dialog"]');
      await expect(subDialog).toBeVisible();
      await page.locator('[data-label="niro-sub-plan"]').selectOption("pro");
      await page.locator('[data-label="niro-sub-cycle"]').selectOption("monthly");
      await page.locator('[data-label="niro-sub-amount"]').fill("32000");
      await page.locator('[data-label="niro-sub-discount"]').fill("10");
      await page.locator('[data-label="niro-sub-method"]').selectOption("ccp");
      await page.locator('[data-label="niro-sub-notes"]').fill(`SliceJ Renewal ${stamp}`);

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-sub-save"]'),
        urlPattern: /\/api\/saas\/subscriptions\/record$/,
        method: "POST",
        expectedStatus: 201,
      });
      await expect(subDialog).not.toBeVisible();

      // 2E. Expenses tab -> Salary expense (employee select shown) + Mark Paid + Temp pending expense Delete
      await page.locator('[data-label="niro-new-expense-btn"]').click();
      const expDialog = page.locator('[data-label="niro-expense-dialog"]');
      await expect(expDialog).toBeVisible();
      await page.locator('[data-label="niro-expense-title"]').fill(salaryTitle);
      await page.locator('[data-label="niro-expense-category"]').selectOption("salary");
      await expect(page.locator('[data-label="niro-expense-employee"]')).toBeVisible();
      await page.locator('[data-label="niro-expense-employee"]').selectOption(createdEmpId);
      await page.locator('[data-label="niro-expense-recurrence"]').selectOption("monthly");
      await page.locator('[data-label="niro-expense-amount"]').fill("15000");
      await page.locator('[data-label="niro-expense-status"]').selectOption("pending");
      await page.locator('[data-label="niro-expense-method"]').selectOption("bank_transfer");

      const exp1Res = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-expense-save"]'),
        urlPattern: /\/api\/saas\/platform\/expenses$/,
        method: "POST",
        expectedStatus: 201,
      });
      paidExpenseId = (await exp1Res.json()).expense.id;

      // Second disposable pending expense
      await page.locator('[data-label="niro-new-expense-btn"]').click();
      await page.locator('[data-label="niro-expense-title"]').fill(tempExpenseTitle);
      await page.locator('[data-label="niro-expense-category"]').selectOption("operations");
      await page.locator('[data-label="niro-expense-amount"]').fill("2500");
      await page.locator('[data-label="niro-expense-status"]').selectOption("pending");
      const exp2Res = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-expense-save"]'),
        urlPattern: /\/api\/saas\/platform\/expenses$/,
        method: "POST",
        expectedStatus: 201,
      });
      pendingExpenseId = (await exp2Res.json()).expense.id;

      await page.locator('[data-label="niro-tab-expenses"]').click();
      const expTable = page.locator('[data-label="niro-expenses-table"]');
      await expect(expTable).toContainText(salaryTitle);
      await expect(expTable).toContainText(tempExpenseTitle);

      // Mark salary expense paid
      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="niro-pay-expense-${paidExpenseId}"]`),
        urlPattern: new RegExp(`/api/saas/platform/expenses/${paidExpenseId}/pay$`),
        method: "POST",
        expectedStatus: 200,
      });

      // Delete pending disposable expense via confirmAction
      await page.locator(`[data-label="niro-delete-expense-${pendingExpenseId}"]`).click();
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/saas/platform/expenses/${pendingExpenseId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      pendingExpenseId = null;
      await expect(expTable).not.toContainText(tempExpenseTitle);

      // 2F. Scoped Employee logs in and verifies scoped view with zero 403/500 errors
      await logoutViaUI(page).catch(() => {});
      await loginViaUI(page, { email: empEmail, password: empPass });
      await page.goto("/saas/platform");
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="niro-scope-badge"]')).toContainText(/Assigned Clients \(1\)/i);
      await expect(page.locator('[data-label="niro-tab-financials"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-tab-clients"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-tab-plans"]')).toHaveCount(0);
      await expect(page.locator('[data-label="niro-tab-expenses"]')).toHaveCount(0);
      await expect(page.locator('[data-label="niro-tab-employees"]')).toHaveCount(0);

      await page.locator('[data-label="niro-tab-clients"]').click();
      await expect(page.locator('[data-label="niro-clients-table"]')).toContainText(
        /Niro (Flagship|Algiers) Complex/i
      );
      await expect(page.locator('[data-label="niro-clients-table"]')).not.toContainText(
        /Atlas STEM Academy/i
      );

      diag.assertClean();
    } finally {
      if (adminHeaders) {
        if (createdPlanId) {
          await request
            .delete(`${API_URL}/saas/platform/plans/${createdPlanId}`, { headers: adminHeaders })
            .catch(() => {});
        }
        if (pendingExpenseId) {
          await request
            .delete(`${API_URL}/saas/platform/expenses/${pendingExpenseId}`, {
              headers: adminHeaders,
            })
            .catch(() => {});
        }
        if (walletAdjustedNet !== 0) {
          await request
            .post(`${API_URL}/saas/platform/wallet/adjust`, {
              headers: adminHeaders,
              data: {
                direction: walletAdjustedNet > 0 ? "out" : "in",
                amount: Math.abs(walletAdjustedNet),
                payment_method: "cash",
                notes: "E2E cleanup offset",
              },
            })
            .catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 3. /saas/schools — Create, Edit, Validate (Reject/Trial/Approve), Suspend/Reactivate, CSV, Delete
  // ---------------------------------------------------------------------------
  test("3. /saas/schools: search, status filters, CSV export, create/edit form, validate modal, suspend/reactivate, switch & delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const schoolName = `SliceJ Campus ${stamp}`;
    const schoolSlug = `slicej-campus-${stamp}`;
    const rejectName = `SliceJ Reject ${stamp}`;
    const rejectSlug = `slicej-reject-${stamp}`;
    let createdSchoolId = null;
    let rejectSchoolId = null;
    let adminHeaders = null;
    let originalActiveSchoolId = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      adminHeaders = await getAuthHeaders(page);
      originalActiveSchoolId = await page.evaluate(() =>
        window.localStorage.getItem("active_school_id")
      );

      await page.goto("/saas/schools");
      await waitForAllLoadingDone(page);

      // Export CSV button
      const csvPromise = page.waitForResponse(
        (res) => res.url().includes("/api/saas/global-overview/export") && res.request().method() === "GET"
      );
      await page.locator('[data-label="schools-export-csv-btn"]').click();
      expect((await csvPromise).status()).toBe(200);

      // Search & clear-search button
      const searchInput = page.locator('[data-label="schools-search-input"]');
      await searchInput.fill("Atlas STEM");
      await expect(page.locator("article", { hasText: "Atlas STEM Academy" })).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await expect(searchInput).toHaveValue("");

      // Open Create modal -> test client validation + cancel button
      await page.locator('[data-label="schools-new-btn"]').click();
      const formDialog = page.locator('[data-label="school-form-dialog"]');
      await expect(formDialog).toBeVisible();
      await page.locator('[data-label="school-form-submit"]').click();
      await expect(formDialog.getByRole("alert").first()).toBeVisible();
      await page.locator('[data-label="school-form-cancel"]').click();
      await expect(formDialog).not.toBeVisible();

      // Reopen Create modal and fill every field (branding, plan, scopes, elearn, feature flags, seed_defaults)
      await page.locator('[data-label="schools-new-btn"]').click();
      await expect(formDialog).toBeVisible();
      await page.locator('[data-label="school-name-input"]').fill(schoolName);
      await page.locator('[data-label="school-slug-input"]').fill(schoolSlug);
      await page.locator('[data-label="school-domain-input"]').fill(`${schoolSlug}.niro.test`);
      await page.locator('[data-label="school-tagline-input"]').fill("Slice J Tagline");
      await page.locator('[data-label="school-description-input"]').fill("Slice J Automated Complex");
      await page.locator('[data-label="school-primary-color-input"]').fill("#2563eb");
      await page.locator('[data-label="school-secondary-color-input"]').fill("#f59e0b");
      await page.locator('[data-label="school-plan-select"]').selectOption("elearn");
      await page.locator('[data-label="school-max-departments-input"]').fill("6");
      await page.locator('[data-label="school-max-students-input"]').fill("1200");

      // Module scopes & toggles
      await page.locator('[data-label="school-scope-groups-global"]').click();
      await page.locator('[data-label="school-scope-teachers-global"]').click();
      await page.locator('[data-label="school-scope-library-department"]').click();
      await page.locator('[data-label="school-scope-dawarat-department"]').click();
      await page.locator('[data-label="school-scope-elearn-global"]').click();

      const elearnToggle = page.locator('[data-label="school-elearn-enabled-toggle"]');
      await expect(elearnToggle).toBeChecked();
      await page.locator('[data-label="school-flag-online_exams"]').check();
      await page.locator('[data-label="school-flag-ai_agent"]').check();

      const seedToggle = page.locator('[data-label="school-seed-defaults-toggle"]');
      if (await seedToggle.isChecked()) {
        await seedToggle.uncheck();
      }

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="school-form-submit"]'),
        urlPattern: /\/api\/schools$/,
        method: "POST",
        expectedStatus: 201,
      });
      createdSchoolId = (await createRes.json()).id;
      await expect(formDialog).not.toBeVisible();

      const card = page.locator(`[data-label="school-card-${createdSchoolId}"]`);
      await expect(card).toBeVisible();
      await expect(card.locator(`[data-label="school-departments-link-${createdSchoolId}"]`)).toHaveAttribute(
        "href",
        `/saas/schools/${createdSchoolId}/departments`
      );
      await expect(card.locator(`[data-label="school-pages-link-${createdSchoolId}"]`)).toHaveAttribute(
        "href",
        `/saas/pages?school_id=${createdSchoolId}`
      );
      await expect(card.locator(`[data-label="school-live-link-${createdSchoolId}"]`)).toHaveAttribute(
        "href",
        `/s/${schoolSlug}`
      );

      // Edit school -> update status to pending so we can exercise Validate modal (Trial -> Approve + Payment)
      await page.locator(`[data-label="school-edit-btn-${createdSchoolId}"]`).click();
      await expect(formDialog).toBeVisible();
      await page.locator('[data-label="school-form-status"]').selectOption("pending");
      await page.locator('[data-label="school-tagline-input"]').fill("Updated Pending Tagline");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="school-form-submit"]'),
        urlPattern: new RegExp(`/api/schools/${createdSchoolId}$`),
        method: "PUT",
        expectedStatus: 200,
      });

      // Filter by Pending & test Validate modal -> Cancel -> Trial -> Approve w/ payment
      await page.locator('[data-label="schools-filter-pending"]').click();
      await expect(card).toBeVisible();
      await page.locator(`[data-label="school-validate-btn-${createdSchoolId}"]`).click();
      const valDialog = page.locator('[data-label="validate-school-dialog"]');
      await expect(valDialog).toBeVisible();

      await page.locator('[data-label="validate-plan-select"]').selectOption("pro");
      await page.locator('[data-label="validate-cycle-select"]').selectOption("yearly");
      await page.locator('[data-label="validate-max-depts"]').fill("5");
      await page.locator('[data-label="validate-max-students"]').fill("900");
      await page.locator('[data-label="validate-record-payment"]').check();
      await expect(page.locator('[data-label="validate-payment-amount"]')).toBeVisible();
      await page.locator('[data-label="validate-payment-amount"]').fill("250000");
      await page.locator('[data-label="validate-payment-method"]').selectOption("baridimob");
      await page.locator('[data-label="validate-discount-percent"]').fill("15");
      await page.locator('[data-label="validate-reason-input"]').fill("Verified campus docs");

      // Test Cancel button first
      await page.locator('[data-label="validate-cancel-btn"]').click();
      await expect(valDialog).not.toBeVisible();

      // Reopen & apply 14-Day Trial (without payment so ledger stays clean)
      await page.locator(`[data-label="school-validate-btn-${createdSchoolId}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="validate-trial-btn"]'),
        urlPattern: new RegExp(`/api/schools/${createdSchoolId}/validate$`),
        method: "POST",
        expectedStatus: 200,
      });
      await page.locator('[data-label="schools-filter-trial"]').click();
      await expect(card.locator(`[data-label="school-status-badge-${createdSchoolId}"]`)).toContainText(
        /trial/i
      );

      // Suspend -> Reactivate quick actions
      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="school-suspend-btn-${createdSchoolId}"]`),
        urlPattern: new RegExp(`/api/schools/${createdSchoolId}/validate$`),
        method: "POST",
        expectedStatus: 200,
      });
      await page.locator('[data-label="schools-filter-suspended"]').click();
      await expect(card.locator(`[data-label="school-status-badge-${createdSchoolId}"]`)).toContainText(
        /suspended/i
      );

      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="school-reactivate-btn-${createdSchoolId}"]`),
        urlPattern: new RegExp(`/api/schools/${createdSchoolId}/validate$`),
        method: "POST",
        expectedStatus: 200,
      });
      await page.locator('[data-label="schools-filter-active"]').click();
      await expect(card.locator(`[data-label="school-status-badge-${createdSchoolId}"]`)).toContainText(
        /active/i
      );

      // Create 2nd school in pending status to test Validate -> Reject & Validate -> Approve
      const r2 = await request.post(`${API_URL}/schools`, {
        headers: adminHeaders,
        data: { name: rejectName, slug: rejectSlug, plan: "starter", seed_defaults: false },
      });
      expect(r2.status()).toBe(201);
      rejectSchoolId = (await r2.json()).id;
      await request.put(`${API_URL}/schools/${rejectSchoolId}`, {
        headers: adminHeaders,
        data: { status: "pending" },
      });

      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="schools-filter-pending"]').click();
      await page.locator(`[data-label="school-validate-btn-${rejectSchoolId}"]`).click();
      await page.locator('[data-label="validate-reason-input"]').fill("Rejected for E2E check");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="validate-reject-btn"]'),
        urlPattern: new RegExp(`/api/schools/${rejectSchoolId}/validate$`),
        method: "POST",
        expectedStatus: 200,
      });
      await page.locator('[data-label="schools-filter-rejected"]').click();
      await expect(
        page.locator(`[data-label="school-status-badge-${rejectSchoolId}"]`)
      ).toContainText(/rejected/i);

      // Reactivate 2nd school via edit -> pending -> Approve & Activate
      await page.locator(`[data-label="school-edit-btn-${rejectSchoolId}"]`).click();
      await page.locator('[data-label="school-form-status"]').selectOption("pending");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="school-form-submit"]'),
        urlPattern: new RegExp(`/api/schools/${rejectSchoolId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await page.locator('[data-label="schools-filter-pending"]').click();
      await page.locator(`[data-label="school-validate-btn-${rejectSchoolId}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="validate-approve-btn"]'),
        urlPattern: new RegExp(`/api/schools/${rejectSchoolId}/validate$`),
        method: "POST",
        expectedStatus: 200,
      });

      await page.locator('[data-label="schools-filter-all"]').click();

      // Switch active school to createdSchoolId, then restore originalActiveSchoolId
      const switchBtn = page.locator(`[data-label="school-switch-btn-${createdSchoolId}"]`);
      if (await switchBtn.isEnabled()) {
        await submitAndAwaitResponse(page, {
          button: switchBtn,
          urlPattern: new RegExp(`/api/schools/${createdSchoolId}/switch$`),
          method: "POST",
          expectedStatus: 200,
        });
      }
      if (originalActiveSchoolId && originalActiveSchoolId !== String(createdSchoolId)) {
        const restoreBtn = page.locator(`[data-label="school-switch-btn-${originalActiveSchoolId}"]`);
        if (await restoreBtn.isEnabled().catch(() => false)) {
          await submitAndAwaitResponse(page, {
            button: restoreBtn,
            urlPattern: new RegExp(`/api/schools/${originalActiveSchoolId}/switch$`),
            method: "POST",
            expectedStatus: 200,
          });
        }
      }

      // Delete both temp schools via UI confirmAction
      for (const idToDelete of [rejectSchoolId, createdSchoolId]) {
        await page.locator(`[data-label="school-delete-btn-${idToDelete}"]`).click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/schools/${idToDelete}$`),
          method: "DELETE",
          expectedStatus: [200, 204],
        });
      }
      createdSchoolId = null;
      rejectSchoolId = null;

      diag.assertClean();
    } finally {
      if (adminHeaders) {
        for (const idToClean of [createdSchoolId, rejectSchoolId]) {
          if (idToClean) {
            await request
              .delete(`${API_URL}/schools/${idToClean}`, { headers: adminHeaders })
              .catch(() => {});
          }
        }
        if (originalActiveSchoolId) {
          await request
            .post(`${API_URL}/schools/${originalActiveSchoolId}/switch`, {
              headers: adminHeaders,
              data: { department_id: null },
            })
            .catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 4. /saas/schools/:schoolId/departments & /saas/departments — Full CRUD, Filters, Reorder
  // ---------------------------------------------------------------------------
  test("4. /saas/schools/:schoolId/departments & /saas/departments: CRUD, icon presets, filters, reorder, edit & delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const tempSchoolName = `SliceJ Depts School ${stamp}`;
    const deptASlug = `slicej-dept-a-${stamp}`;
    const deptBSlug = `slicej-dept-b-${stamp}`;
    let tempSchoolId = null;
    let adminHeaders = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      adminHeaders = await getAuthHeaders(page);

      // Create an isolated school with max_departments: 10 so seeded schools stay clean
      const sRes = await request.post(`${API_URL}/schools`, {
        headers: adminHeaders,
        data: {
          name: tempSchoolName,
          plan: "pro",
          max_departments: 10,
          seed_defaults: false,
        },
      });
      expect(sRes.status()).toBe(201);
      tempSchoolId = (await sRes.json()).id;

      // Navigate to /saas/schools/:schoolId/departments
      await page.goto(`/saas/schools/${tempSchoolId}/departments`);
      await waitForAllLoadingDone(page);

      await expect(page.getByRole("link", { name: /School Complexes/i })).toBeVisible();
      await expect(page.locator('[data-label="dept-all-pages-link"]')).toBeVisible();
      await expect(page.locator('[data-label="dept-quota-badge"]')).toContainText("0 / 10");

      // Open Create Department modal -> test validation & Cancel
      await page.locator('[data-label="dept-new-btn"]').click();
      const deptDialog = page.locator('[data-label="department-form-dialog"]');
      await expect(deptDialog).toBeVisible();
      await page.locator('[data-label="dept-form-submit-btn"]').click();
      await expect(deptDialog.getByRole("alert").first()).toBeVisible();
      await page.locator('[data-label="dept-form-cancel-btn"]').click();
      await expect(deptDialog).not.toBeVisible();

      // Create Dept A (Physical, Default, Active, Seed Landing Page checked)
      await page.locator('[data-label="dept-new-btn"]').click();
      await page.locator('[data-label="dept-name-input"]').fill(`Dept Alpha ${stamp}`);
      await page.locator('[data-label="dept-slug-input"]').fill(deptASlug);
      await page.locator('[data-label="dept-type-select"]').selectOption("academy");
      await page.locator('[data-label="dept-description-input"]').fill("Physical academy division");
      await page.locator('[data-label="dept-accent-input"]').fill("#059669");
      await page.locator('[data-label="dept-icon-input"]').fill("fa-solid fa-school");
      // Click an icon preset button (Science flask)
      await deptDialog.getByRole("button", { name: /Science flask/i }).click();
      await expect(page.locator('[data-label="dept-icon-input"]')).toHaveValue("fa-solid fa-flask");
      await page.locator('[data-label="dept-location-type-select"]').selectOption("physical");
      await page.locator('[data-label="dept-is-default-toggle"]').check();
      await page.locator('[data-label="dept-is-active-toggle"]').check();
      await page.locator('[data-label="dept-seed-landing-toggle"]').check();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="dept-form-submit-btn"]'),
        urlPattern: new RegExp(`/api/schools/${tempSchoolId}/departments$`),
        method: "POST",
        expectedStatus: 201,
      });
      await expect(deptDialog).not.toBeVisible();

      // Create Dept B (Virtual, non-default, seed_landing unchecked)
      await page.locator('[data-label="dept-new-btn"]').click();
      await page.locator('[data-label="dept-name-input"]').fill(`Dept Beta ${stamp}`);
      await page.locator('[data-label="dept-slug-input"]').fill(deptBSlug);
      await page.locator('[data-label="dept-type-select"]').selectOption("library");
      await page.locator('[data-label="dept-location-type-select"]').selectOption("virtual");
      await page.locator('[data-label="dept-seed-landing-toggle"]').uncheck();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="dept-form-submit-btn"]'),
        urlPattern: new RegExp(`/api/schools/${tempSchoolId}/departments$`),
        method: "POST",
        expectedStatus: 201,
      });

      const table = page.locator('[data-label="departments-table"]');
      await expect(table).toContainText(`Dept Alpha ${stamp}`);
      await expect(table).toContainText(`Dept Beta ${stamp}`);
      await expect(page.locator('[data-label="dept-quota-badge"]')).toContainText("2 / 10");

      // Check Edit Landing Page & View Live links
      await expect(page.locator(`[data-label="dept-edit-page-${deptASlug}"]`)).toHaveAttribute(
        "href",
        /\/builder\/[^/]+/
      );
      await expect(page.locator(`[data-label="dept-view-live-${deptASlug}"]`)).toHaveAttribute(
        "href",
        new RegExp(`/s/[^/]+/${deptASlug}`)
      );

      // Filters: Type, Mode, Status, Search + Clear
      await page.locator('[data-label="dept-type-filter"]').selectOption("library");
      await expect(table.locator("tbody tr")).toHaveCount(1);
      await page.locator('[data-label="dept-type-filter"]').selectOption("all");

      await page.locator('[data-label="dept-mode-filter"]').selectOption("virtual");
      await expect(table.locator("tbody tr", { hasText: `Dept Beta ${stamp}` })).toBeVisible();
      await page.locator('[data-label="dept-mode-filter"]').selectOption("all");

      await page.locator("#departments-search").fill(deptASlug);
      await expect(table.locator("tbody tr", { hasText: `Dept Alpha ${stamp}` })).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await expect(table.locator("tbody tr")).toHaveCount(2);

      // Reorder: Move Dept B up
      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="dept-move-up-${deptBSlug}"]`),
        urlPattern: new RegExp(`/api/schools/${tempSchoolId}/departments/reorder$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(table.locator("tbody tr").first()).toContainText(`Dept Beta ${stamp}`);

      // Move Dept B back down
      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="dept-move-down-${deptBSlug}"]`),
        urlPattern: new RegExp(`/api/schools/${tempSchoolId}/departments/reorder$`),
        method: "POST",
        expectedStatus: 200,
      });

      // Edit Dept B -> mark inactive & verify status filter
      await page.locator(`[data-label="dept-edit-${deptBSlug}"]`).click();
      await expect(deptDialog).toBeVisible();
      await page.locator('[data-label="dept-is-active-toggle"]').uncheck();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="dept-form-submit-btn"]'),
        urlPattern: new RegExp(`/api/schools/${tempSchoolId}/departments/[^/]+$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await page.locator('[data-label="dept-status-filter"]').selectOption("inactive");
      await expect(table.locator("tbody tr", { hasText: `Dept Beta ${stamp}` })).toBeVisible();
      await page.locator('[data-label="dept-status-filter"]').selectOption("all");

      // Navigate to /saas/departments, switch school selector to tempSchoolId, and delete both depts
      await page.goto("/saas/departments");
      await waitForAllLoadingDone(page);
      const selector = page.locator('[data-label="dept-school-selector"]');
      await expect(selector).toBeVisible();
      await selector.selectOption(String(tempSchoolId));
      await waitForAllLoadingDone(page);
      await expect(table).toContainText(`Dept Alpha ${stamp}`);

      for (const slug of [deptASlug, deptBSlug]) {
        await page.locator(`[data-label="dept-delete-${slug}"]`).click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/schools/${tempSchoolId}/departments/[^/]+$`),
          method: "DELETE",
          expectedStatus: 200,
        });
      }

      diag.assertClean();
    } finally {
      if (adminHeaders && tempSchoolId) {
        await request
          .delete(`${API_URL}/schools/${tempSchoolId}`, { headers: adminHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 5. /saas/pages — Create Page Modal, Filters, Card/Table Toggle & Sort, Publish, Duplicate, Delete
  // ---------------------------------------------------------------------------
  test("5. /saas/pages: filters, view mode & sorting, create modal with template preset, publish/unpublish, duplicate & delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const tempSchoolName = `SliceJ Pages School ${stamp}`;
    const pageTitle = `SliceJ Admissions ${stamp}`;
    const pageSlug = `slicej-admissions-${stamp}`;
    let tempSchoolId = null;
    let adminHeaders = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      adminHeaders = await getAuthHeaders(page);

      const sRes = await request.post(`${API_URL}/schools`, {
        headers: adminHeaders,
        data: { name: tempSchoolName, plan: "pro", seed_defaults: false },
      });
      expect(sRes.status()).toBe(201);
      tempSchoolId = (await sRes.json()).id;

      await page.goto(`/saas/pages?school_id=${tempSchoolId}`);
      await waitForAllLoadingDone(page);

      await expect(page.getByRole("link", { name: /School Complexes/i })).toBeVisible();
      await expect(page.getByRole("link", { name: /View live site/i })).toBeVisible();

      // Open Create Page modal -> test empty validation -> cancel -> reopen & create
      await page.locator('[data-label="pages-create-btn"]').click();
      const createDialog = page.locator('[data-label="pages-create-dialog"]');
      await expect(createDialog).toBeVisible();
      await page.locator('[data-label="page-create-submit-btn"]').click();
      await expect(createDialog.getByRole("alert").first()).toBeVisible();
      await page.locator('[data-label="page-create-cancel-btn"]').click();
      await expect(createDialog).not.toBeVisible();

      await page.locator('[data-label="pages-create-btn"]').click();
      await expect(createDialog).toBeVisible();
      await page.locator("#page-title").fill(pageTitle);
      await page.locator("#page-slug").fill(pageSlug);
      await page.locator("#page-department").selectOption("");
      await page.locator('[data-label="page-is-home-toggle"]').check();

      // Wait for templates to load and select Blank Canvas or first preset
      await waitForAllLoadingDone(page);
      const presetCard = createDialog.locator('[data-label^="page-template-preset:"]').first();
      if (await presetCard.isVisible().catch(() => false)) {
        await presetCard.click();
      } else {
        await page.locator('[data-label="page-template-blank"]').click();
      }

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="page-create-submit-btn"]'),
        urlPattern: /\/api\/landing-pages$/,
        method: "POST",
        expectedStatus: 201,
      });
      const createdPageId = (await createRes.json()).id;
      await expect(createDialog).not.toBeVisible();

      // Publish -> Unpublish in Card view
      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="page-toggle-publish-${createdPageId}"]`),
        urlPattern: new RegExp(`/api/landing-pages/${createdPageId}/publish$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(page.locator(`[data-label="page-toggle-publish-${createdPageId}"]`)).toContainText(
        /Unpublish/i
      );

      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="page-toggle-publish-${createdPageId}"]`),
        urlPattern: new RegExp(`/api/landing-pages/${createdPageId}/unpublish$`),
        method: "POST",
        expectedStatus: 200,
      });

      // Duplicate page
      const dupRes = await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="page-duplicate-${createdPageId}"]`),
        urlPattern: new RegExp(`/api/landing-pages/${createdPageId}/duplicate$`),
        method: "POST",
        expectedStatus: [200, 201],
      });
      const dupPageId = (await dupRes.json()).id;

      // Filters: status, department scope, search
      await page.locator("#pages-dept-filter").selectOption("none");
      await page.locator("#pages-status-filter").selectOption("draft");
      await page.locator("#pages-search").fill(pageSlug);
      await expect(page.locator(`[data-label="page-builder-link-${createdPageId}"]`)).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await page.locator("#pages-status-filter").selectOption("all");
      await page.locator("#pages-dept-filter").selectOption("all");

      // Switch to Table view and test all 4 sortable headers
      await page.locator('[data-label="pages-view-table"]').click();
      const table = page.locator("table").first();
      await expect(table).toBeVisible();
      for (const headerText of ["Page", "Department", "Status", "Updated"]) {
        const sortBtn = table.locator("thead th button", { hasText: new RegExp(headerText, "i") });
        await sortBtn.click();
      }

      // Delete both pages via Table view actions + confirmAction
      for (const idToDelete of [dupPageId, createdPageId]) {
        await page.locator(`[data-label="page-delete-${idToDelete}"]`).click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/landing-pages/${idToDelete}$`),
          method: "DELETE",
          expectedStatus: 200,
        });
      }

      diag.assertClean();
    } finally {
      if (adminHeaders && tempSchoolId) {
        await request
          .delete(`${API_URL}/schools/${tempSchoolId}`, { headers: adminHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 6. /builder/:pageId — Full Elementor Studio, Canvas, Inspector, ContextMenu, Navigator, Revisions, Templates & Widgets
  // ---------------------------------------------------------------------------
  test("6. /builder/:pageId: full studio controls, canvas DnD/resize/inline-edit, inspector, context menu, navigator, revisions, templates & live gallery lightbox", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page, { allowStatuses: [404] });
    const stamp = Date.now().toString().slice(-6);
    const schoolSlug = `slicej-builder-${stamp}`;
    const pageSlug = `studio-test-${stamp}`;
    let tempSchoolId = null;
    let tempPageId = null;
    let adminHeaders = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      adminHeaders = await getAuthHeaders(page);

      const sRes = await request.post(`${API_URL}/schools`, {
        headers: adminHeaders,
        data: {
          name: `SliceJ Builder School ${stamp}`,
          slug: schoolSlug,
          plan: "pro",
          seed_defaults: false,
        },
      });
      expect(sRes.status()).toBe(201);
      tempSchoolId = (await sRes.json()).id;

      const pRes = await request.post(`${API_URL}/landing-pages`, {
        headers: adminHeaders,
        data: {
          school_id: tempSchoolId,
          title: `Studio Page ${stamp}`,
          slug: pageSlug,
          is_home: false,
          status: "draft",
        },
      });
      expect(pRes.status()).toBe(201);
      tempPageId = (await pRes.json()).id;

      await page.goto(`/builder/${tempPageId}`);
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="builder-studio-page"]')).toBeVisible();
      const canvas = page.locator('[data-label="builder-canvas"]');
      await expect(canvas).toBeVisible();

      // 6A. Toolbar: editable page title + responsive device switcher
      const titleInput = page.locator('[data-label="builder-page-title-input"]');
      await titleInput.fill(`Studio Page Updated ${stamp}`);

      await page.locator('[data-label="builder-device-tablet"]').click();
      await expect(canvas).toHaveCSS("width", "768px");
      await page.locator('[data-label="builder-device-mobile"]').click();
      await expect(canvas).toHaveCSS("width", "375px");
      await page.locator('[data-label="builder-device-desktop"]').click();

      // Unsaved changes guard on Back button -> Stay
      await page.locator('[data-label="builder-back-btn"]').click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await alertDialog.locator('[data-label="niro-alert-cancel"]').click();
      await expect(alertDialog).not.toBeVisible();

      // 6B. Add a 2-column section from bottom structure picker
      const twoColPresetBtn = page.getByRole("button", { name: /Add 2 Columns \(50 \/ 50\) section/i });
      if (!(await twoColPresetBtn.isVisible().catch(() => false))) {
        await page.locator('[data-label="builder-add-section-btn"]').click();
      }
      await twoColPresetBtn.click();

      const firstSection = canvas.locator("section[data-builder-id]").last();
      await expect(firstSection).toBeVisible();

      // Drag column resize handle slightly
      const resizeHandle = firstSection.locator('[role="separator"]').first();
      await expect(resizeHandle).toBeVisible();
      const box = await resizeHandle.boundingBox();
      if (box) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + 40, box.y + box.height / 2);
        await page.mouse.up();
      }

      // Click empty column "Add Widget" trigger to switch to ElementsPanel
      const firstCol = firstSection.locator("div[data-builder-id]").first();
      await firstCol.getByRole("button", { name: /Add Widget/i }).click();
      const elementsPanel = page.locator('[data-label="builder-elements-panel"]');
      await expect(elementsPanel).toBeVisible();

      // ElementsPanel: search, clear search, collapse/expand category, append widgets
      const elSearch = page.locator('[data-label="builder-elements-search"]');
      await elSearch.fill("tabs");
      await expect(page.locator('[data-label="builder-widget-card-tabs"]')).toBeVisible();
      await elementsPanel.getByRole("button", { name: /Clear search/i }).click();
      await expect(elSearch).toHaveValue("");

      // Collapse and expand Basic group
      const basicToggle = elementsPanel.getByRole("button", { name: /^Basic/i });
      await basicToggle.click();
      await expect(basicToggle).toHaveAttribute("aria-expanded", "false");
      await basicToggle.click();
      await expect(basicToggle).toHaveAttribute("aria-expanded", "true");

      // Append Heading, Tabs, Accordion, Alert, Contact Form, Gallery widgets
      for (const wType of ["heading", "tabs", "accordion", "alert", "contact-form", "gallery"]) {
        await page.locator('[data-label="builder-mode-tab-elements"]').click();
        await page.locator(`[data-label="builder-widget-card-${wType}"]`).click();
      }

      // 6C. Test interactive widgets inside Editor canvas
      // Inline edit Heading via double-click
      const headingText = canvas.locator('[title*="Double-click"]').first();
      await headingText.dblclick();
      await page.keyboard.type("Niro Slice J Heading");
      await page.keyboard.press("Enter");
      await expect(canvas).toContainText("Niro Slice J Heading");

      // TabsWidget: click second tab
      const canvasTabs = canvas.locator('[role="tablist"] [role="tab"]');
      await canvasTabs.nth(1).click();
      await expect(canvasTabs.nth(1)).toHaveAttribute("aria-selected", "true");

      // AccordionWidget: click second accordion item
      const accordionBtns = canvas.locator("button[aria-expanded]").filter({
        hasText: /schedules flexible/i,
      });
      await accordionBtns.first().click();
      await expect(accordionBtns.first()).toHaveAttribute("aria-expanded", "true");

      // AlertWidget: enable Dismissible in Inspector -> dismiss in canvas
      const alertWidget = canvas.locator('[role="alert"]').first();
      await alertWidget.click();
      const dismissibleSwitch = page
        .locator('[data-label="builder-inspector-panel"]')
        .getByRole("switch", { name: /Dismissible/i });
      await dismissibleSwitch.click();
      await canvas.getByRole("button", { name: /Dismiss notice/i }).click();
      await expect(canvas.getByRole("button", { name: /Restore notice/i })).toBeVisible();

      // ContactFormWidget: disabled-in-editor toast on submit
      const contactSubmitBtn = canvas.getByRole("button", { name: /Request Callback/i });
      await contactSubmitBtn.click();
      await expect(page.getByText(/disabled in Editor preview/i)).toBeVisible();

      // Configure GalleryWidget with valid SVG data URI image URLs for live lightbox test later
      const galleryItem = canvas.getByText("Main Study Hall").first();
      await galleryItem.click();
      const inspector = page.locator('[data-label="builder-inspector-panel"]');
      await expect(inspector).toBeVisible();
      const firstImgUrlInput = inspector.locator('input[type="text"]').nth(0);
      if (await firstImgUrlInput.isVisible().catch(() => false)) {
        await firstImgUrlInput.fill(SAMPLE_SVG_DATA_URI);
      }

      // 6D. Inspector Tabs (Content / Style / Advanced) for Section
      await firstSection.click({ position: { x: 12, y: 12 } });
      await page.locator('[data-label="builder-column-preset-60-40"]').click();
      await page.locator('[data-label="builder-inspector-tab-style"]').click();
      await inspector.getByRole("button", { name: "Gradient" }).click();
      await inspector.getByRole("button", { name: "Classic" }).click();
      // Shape Divider accordion
      await inspector.getByRole("button", { name: /Shape Divider/i }).click();
      const shapeSelect = inspector.locator("select").last();
      await shapeSelect.selectOption("waves");

      await page.locator('[data-label="builder-inspector-tab-advanced"]').click();
      await inspector.locator('input[placeholder="e.g. admissions"]').fill("hero-sec");
      await inspector.locator('input[placeholder="custom-class another-class"]').fill("e2e-sec");

      // 6E. Right-click ContextMenu on Heading widget (Copy, Paste, Copy Style, Paste Style, Reset Style, Duplicate, Delete)
      const headingWidgetEl = canvas.locator("div[data-builder-id]").filter({
        hasText: "Niro Slice J Heading",
      }).last();
      await headingWidgetEl.click({ button: "right" });
      const ctxMenu = page.locator('[role="menu"]');
      await expect(ctxMenu).toBeVisible();
      await ctxMenu.getByRole("menuitem", { name: /^Copy$/i }).click();

      await headingWidgetEl.click({ button: "right" });
      await expect(ctxMenu).toBeVisible();
      await ctxMenu.getByRole("menuitem", { name: /^Copy Style$/i }).click();

      await headingWidgetEl.click({ button: "right" });
      await expect(ctxMenu).toBeVisible();
      await ctxMenu.getByRole("menuitem", { name: /^Paste Style$/i }).click();

      await headingWidgetEl.click({ button: "right" });
      await expect(ctxMenu).toBeVisible();
      await ctxMenu.getByRole("menuitem", { name: /^Reset Style$/i }).click();

      await headingWidgetEl.click({ button: "right" });
      await expect(ctxMenu).toBeVisible();
      await ctxMenu.getByRole("menuitem", { name: /^Paste$/i }).click();

      // Right-click section -> Save as Template option opens TemplateLibraryModal on Save tab
      await firstSection.click({ button: "right", position: { x: 10, y: 10 } });
      await expect(ctxMenu).toBeVisible();
      await ctxMenu.getByRole("menuitem", { name: /Save as Template/i }).click();
      const tplModal = page.locator('[data-label="builder-templates-modal"]');
      await expect(tplModal).toBeVisible();

      // Save section template -> My Templates -> Insert -> Delete
      await page.locator('[data-label="builder-tpl-name-input"]').fill(`SliceJ Block ${stamp}`);
      await page.locator('[data-label="builder-tpl-desc-input"]').fill("Reusable E2E section");
      const saveTplRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="builder-tpl-save-submit"]'),
        urlPattern: /\/api\/builder\/templates$/,
        method: "POST",
        expectedStatus: 201,
      });
      const createdTplId = (await saveTplRes.json()).id;
      await expect(page.locator('[data-label="builder-tpl-tab-my"]')).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await page.locator(`[data-label="builder-tpl-delete-${createdTplId}"]`).click();
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/builder/templates/${createdTplId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });

      // Browse Section Blocks & Page Presets + insert a block & search inside TemplateLibraryModal
      await page.locator('[data-label="builder-tpl-tab-blocks"]').click();
      await page.locator('[data-label="builder-tpl-search"]').fill("Hero");
      const firstBlockInsertBtn = tplModal
        .locator('[data-label^="builder-tpl-insert-block-"]')
        .first();
      await expect(firstBlockInsertBtn).toBeVisible();
      await firstBlockInsertBtn.click();
      await expect(tplModal).not.toBeVisible();

      // Reopen templates modal briefly to verify Page Presets tab & close
      await page.locator('[data-label="builder-templates-btn"]').click();
      await expect(tplModal).toBeVisible();
      await page.locator('[data-label="builder-tpl-tab-presets"]').click();
      await page.locator('[data-label="builder-tpl-search"]').fill("");
      await tplModal.locator('[data-label="dialog-close"]').click();
      await expect(tplModal).not.toBeVisible();

      // 6F. Global Settings Panel
      await page.locator('[data-label="builder-global-settings-btn"]').click();
      const globalPanel = page.locator('[data-label="builder-global-settings-panel"]');
      await expect(globalPanel).toBeVisible();
      await globalPanel.locator('input[type="text"]').last().fill(`SEO Title ${stamp}`);
      await globalPanel.locator("textarea").first().fill(`SEO Meta Description ${stamp}`);
      await globalPanel.getByRole("button", { name: "Pill" }).click();
      await globalPanel.getByRole("button", { name: "Rounded" }).click();
      await globalPanel.getByRole("button", { name: /JSON Export \/ Import/i }).click();
      await globalPanel.getByRole("button", { name: /paste JSON/i }).click();
      await page.locator('[data-label="builder-global-settings-close"]').click();

      // 6G. Navigator Panel
      await page.locator('[data-label="builder-navigator-btn"]').click();
      const navPanel = page.locator('[data-label="builder-navigator-panel"]');
      await expect(navPanel).toBeVisible();
      // Double-click first section label in navigator to rename it
      const firstNavSection = navPanel.locator("div.rounded-2xl span.font-semibold").first();
      await firstNavSection.dblclick();
      const renameInput = navPanel.locator("div.rounded-2xl input").first();
      if (await renameInput.isVisible().catch(() => false)) {
        await renameInput.fill("Renamed Hero Section");
        await renameInput.press("Enter");
        await expect(navPanel).toContainText("Renamed Hero Section");
      }
      await navPanel.getByRole("button", { name: /Collapse all/i }).click();
      await navPanel.getByRole("button", { name: /Expand all/i }).click();
      const navSearch = navPanel.getByLabel(/Filter navigator tree/i);
      await navSearch.fill("Tabs");
      await navPanel.getByRole("button", { name: /Clear filter/i }).click();
      await page.locator('[data-label="builder-navigator-close"]').click();

      // 6H. Undo / Redo + Save Draft + Publish + Revisions Panel
      await page.locator('[data-label="builder-undo-btn"]').click();
      await page.locator('[data-label="builder-redo-btn"]').click();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="builder-save-draft-btn"]'),
        urlPattern: new RegExp(`/api/landing-pages/${tempPageId}$`),
        method: "PUT",
        expectedStatus: 200,
      });

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="builder-publish-btn"]'),
        urlPattern: new RegExp(`/api/landing-pages/${tempPageId}/publish$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(page.locator('[data-label="builder-status-badge"]')).toContainText(/published/i);
      await expect(page.locator('[data-label="builder-preview-link"]')).toBeVisible();

      // Revisions Panel: Actions tab & Revisions tab (Refresh + Restore)
      await page.locator('[data-label="builder-revisions-btn"]').click();
      const revPanel = page.locator('[data-label="builder-revisions-panel"]');
      await expect(revPanel).toBeVisible();
      await page.locator('[data-label="builder-revisions-tab-history"]').click();
      await page.locator('[data-label="builder-revisions-tab-revisions"]').click();
      await revPanel.getByRole("button", { name: /Refresh/i }).click();
      await waitForAllLoadingDone(page);

      const restoreBtn = revPanel.getByRole("button", { name: /^Restore$/i }).first();
      if (await restoreBtn.isVisible().catch(() => false)) {
        await restoreBtn.click();
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/landing-pages/${tempPageId}/revisions/[^/]+/restore$`),
          method: "POST",
          expectedStatus: 200,
        });
      }
      await page.locator('[data-label="builder-revisions-close"]').click();

      // 6I. Visit Live Published Page -> verify Gallery Lightbox Prev/Next works outside editor
      // First update the gallery widget via API with 2 valid SVG data URIs and publish so lightbox is active
      await request.put(`${API_URL}/landing-pages/${tempPageId}`, {
        headers: adminHeaders,
        data: {
          draft_schema: [
            {
              id: "sec-gallery-e2e",
              type: "section",
              settings: { layout: "contained" },
              styles: {},
              columns: [
                {
                  id: "col-gallery-e2e",
                  type: "column",
                  width: 100,
                  settings: {},
                  styles: {},
                  widgets: [
                    {
                      id: "w-gallery-e2e",
                      type: "gallery",
                      settings: {
                        columns: 2,
                        gap: 16,
                        aspectRatio: "4:3",
                        lightbox: true,
                        items: [
                          { src: SAMPLE_SVG_DATA_URI, alt: "Campus A", caption: "Campus Hall A" },
                          { src: SAMPLE_SVG_DATA_URI, alt: "Campus B", caption: "Campus Lab B" },
                        ],
                      },
                      styles: {},
                    },
                  ],
                },
              ],
            },
          ],
        },
      });
      await request.post(`${API_URL}/landing-pages/${tempPageId}/publish`, {
        headers: adminHeaders,
      });

      await page.goto(`/s/${schoolSlug}/p/${pageSlug}`);
      await waitForAllLoadingDone(page);
      await page.getByRole("button", { name: /View Campus Hall A/i }).click();
      const lightbox = page.getByRole("dialog");
      await expect(lightbox).toBeVisible();
      await expect(lightbox).toContainText("1 / 2");
      await lightbox.getByRole("button", { name: /Next/i }).click();
      await expect(lightbox).toContainText("2 / 2");
      await lightbox.getByRole("button", { name: /Previous/i }).click();
      await expect(lightbox).toContainText("1 / 2");
      await lightbox.locator('[data-label="dialog-close"]').click();
      await expect(lightbox).not.toBeVisible();

      diag.assertClean();
    } finally {
      if (adminHeaders && tempSchoolId) {
        await request
          .delete(`${API_URL}/schools/${tempSchoolId}`, { headers: adminHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 7. /saas/ai-agent — Config Studio, Custom FAQs, Live Playground, Analytics & All 3 Kill Switch Tiers
  // ---------------------------------------------------------------------------
  test("7. /saas/ai-agent: Config Studio, FAQs, Playground 4-Stage Trace, Analytics & Kill Switches (Tier 1/2/3)", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    let targetSchoolId = null;
    let originalAiConfig = null;
    let adminHeaders = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      adminHeaders = await getAuthHeaders(page);

      await page.goto("/saas/ai-agent");
      await waitForAllLoadingDone(page);

      targetSchoolId = await page.locator("#ai-school-selector").inputValue();
      expect(targetSchoolId).toBeTruthy();

      // Snapshot current AI config to restore cleanly in finally
      const cfgRes = await request.get(`${API_URL}/schools/${targetSchoolId}/ai-agent`, {
        headers: adminHeaders,
      });
      if (cfgRes.ok()) {
        originalAiConfig = await cfgRes.json();
      }

      // 7A. Config Studio tab: toggles, domains, budgets, widget appearance, custom FAQ rule, save
      const origName = await page.locator("#ai-name").inputValue();
      await page.locator('[data-label="ai-domains-clear"]').click();
      await page.locator('[data-label="ai-domains-select-all"]').click();
      await page.locator('[data-label="ai-widget-pos-bottom-left"]').click();
      await page.locator('[data-label="ai-widget-pos-bottom-right"]').click();
      await page.locator("#ai-model").selectOption("gemini-3.5-flash-lite");
      await page.locator("#ai-router-model").selectOption("gemini-3.5-flash-lite");

      // Add a zero-token FAQ rule
      const existingFaqCount = await page.locator('[data-label^="ai-faq-q-"]').count();
      await page.locator('[data-label="ai-add-faq-btn"]').click();
      await page.locator(`[data-label="ai-faq-q-${existingFaqCount}"]`).fill(`SliceJ FAQ ${stamp}`);
      await page.locator(`[data-label="ai-faq-k-${existingFaqCount}"]`).fill(`slicejfaq${stamp}`);
      await page
        .locator(`[data-label="ai-faq-a-${existingFaqCount}"]`)
        .fill(`Instant zero-token answer ${stamp}`);

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="ai-config-save-btn"]'),
        urlPattern: new RegExp(`/api/schools/${targetSchoolId}/ai-agent$`),
        method: "PUT",
        expectedStatus: 200,
      });

      // Remove our temporary FAQ rule & save back
      await page.locator(`[data-label="ai-faq-remove-${existingFaqCount}"]`).click();
      await page.locator("#ai-name").fill(origName);
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="ai-config-save-btn"]'),
        urlPattern: new RegExp(`/api/schools/${targetSchoolId}/ai-agent$`),
        method: "PUT",
        expectedStatus: 200,
      });

      // 7B. Live Playground tab: Quick chips (Salam, Off-topic, Injection, Library), custom input, trace inspection, reset
      await page.locator('[data-label="ai-tab-playground"]').click();
      await expect(page.getByText(/4-Stage Orchestrator Trace/i)).toBeVisible();

      for (const chipKey of [
        "aiChipGreeting",
        "aiChipOffTopic",
        "aiChipInjection",
        "aiChipLibrary",
      ]) {
        await submitAndAwaitResponse(page, {
          button: page.locator(`[data-label="ai-playground-chip-${chipKey}"]`),
          urlPattern: new RegExp(`/api/schools/${targetSchoolId}/ai-agent/test$`),
          method: "POST",
          expectedStatus: 200,
        });
      }

      // Click first assistant message to inspect earlier trace, and toggle context preview if present
      const assistantMsgs = page.locator('[role="button"]').filter({
        hasText: /tok/i,
      });
      if ((await assistantMsgs.count()) > 0) {
        await assistantMsgs.first().click();
        await assistantMsgs.last().focus();
        await page.keyboard.press("Enter");
      }
      const ctxToggleBtn = page.getByRole("button", { name: /Show context preview/i });
      if (await ctxToggleBtn.isVisible().catch(() => false)) {
        await ctxToggleBtn.click();
        await expect(page.getByRole("button", { name: /Hide context preview/i })).toBeVisible();
      }

      // Send custom message via input + Send
      await page.locator('[data-label="ai-playground-input"]').fill("Salam");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="ai-playground-send-btn"]'),
        urlPattern: new RegExp(`/api/schools/${targetSchoolId}/ai-agent/test$`),
        method: "POST",
        expectedStatus: 200,
      });

      await page.locator('[data-label="ai-playground-reset-btn"]').click();
      await expect(page.getByText(/Start testing your 4-stage orchestrator/i)).toBeVisible();

      // 7C. Analytics & Telemetry tab
      await page.locator('[data-label="ai-tab-analytics"]').click();
      await waitForAllLoadingDone(page);
      await expect(page.getByText("Total Queries")).toBeVisible();
      await expect(page.getByText("Queries by Route Decision")).toBeVisible();
      await expect(page.getByText("Queries by Routed Domain")).toBeVisible();

      await submitAndAwaitResponse(page, {
        button: page.getByRole("button", { name: /Refresh Analytics/i }),
        urlPattern: new RegExp(`/api/schools/${targetSchoolId}/ai-agent/analytics$`),
        method: "GET",
        expectedStatus: 200,
      });

      await page.locator("#ai-telemetry-search").fill("zero_token");
      await page.locator('[data-label="clear-search"]').click();

      // 7D. Kill Switches tab (Tier 2 School, Tier 1 Global, Tier 3 User Block & Restore)
      await page.locator('[data-label="ai-tab-kill-switches"]').click();
      await expect(page.getByText(/Tier 1: Global Platform Kill Switch/i)).toBeVisible();

      // Tier 2 School Kill -> Verify banner -> Resume School
      await page.locator("#ks-school-reason").fill(`SliceJ School Pause ${stamp}`);
      await page.locator("#ks-school-duration").selectOption("60");
      await page.locator('[data-label="ks-school-kill-btn"]').click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/schools/${targetSchoolId}/ai-agent/kill-switch$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(page.locator('[data-label="ai-manage-kill-switches-btn"]')).toBeVisible();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="ks-school-resume-btn"]'),
        urlPattern: new RegExp(`/api/schools/${targetSchoolId}/ai-agent/kill-switch$`),
        method: "POST",
        expectedStatus: 200,
      });

      // Tier 1 Global Kill -> Resume Global immediately
      await page.locator("#ks-global-reason").fill(`SliceJ Global Pause ${stamp}`);
      await page.locator("#ks-global-duration").selectOption("60");
      await page.locator('[data-label="ks-global-kill-btn"]').click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: /\/api\/ai-agent\/kill-switch\/global$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(page.locator('[data-label="ks-global-resume-btn"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="ks-global-resume-btn"]'),
        urlPattern: /\/api\/ai-agent\/kill-switch\/global$/,
        method: "POST",
        expectedStatus: 200,
      });

      // Tier 3 Block User / Visitor -> Verify in Active User Kill Switches -> Restore
      const visitorKey = `slicej-visitor-${stamp}`;
      await page.locator('[data-label="ks-user-block-btn"]').click();
      await expect(page.getByRole("alert").first()).toBeVisible();

      await page.locator("#ks-user-target").fill(visitorKey);
      await page.locator("#ks-user-duration").selectOption("60");
      await page.locator("#ks-user-reason").fill("SliceJ abuse test");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="ks-user-block-btn"]'),
        urlPattern: new RegExp(`/api/schools/${targetSchoolId}/ai-agent/kill-switch/users$`),
        method: "POST",
        expectedStatus: [200, 201],
      });

      const blockedRow = page.locator("tr", { hasText: visitorKey });
      await expect(blockedRow).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: blockedRow.getByRole("button", { name: /Restore/i }),
        urlPattern: new RegExp(`/api/schools/${targetSchoolId}/ai-agent/kill-switch/users/[^/]+$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(page.locator("tr", { hasText: visitorKey })).toHaveCount(0);

      diag.assertClean();
    } finally {
      if (adminHeaders && targetSchoolId) {
        await request
          .post(`${API_URL}/ai-agent/kill-switch/global`, {
            headers: adminHeaders,
            data: { killed: false },
          })
          .catch(() => {});
        await request
          .post(`${API_URL}/schools/${targetSchoolId}/ai-agent/kill-switch`, {
            headers: adminHeaders,
            data: { killed: false },
          })
          .catch(() => {});
        if (originalAiConfig) {
          await request
            .put(`${API_URL}/schools/${targetSchoolId}/ai-agent`, {
              headers: adminHeaders,
              data: originalAiConfig,
            })
            .catch(() => {});
        }
      }
      diag.dispose();
    }
  });
});
