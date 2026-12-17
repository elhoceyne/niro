import {
  ACTORS,
  API_URL,
  attachDiagnostics,
  expect,
  getBrowserApiHeaders,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  smoothScrollPreview,
  test,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 12 — Employee Daily Actions, Quick Expenses & Restricted Coordinator RBAC", () => {
  test("Campus Staff runs Front Desk & Principal Desk Quick Expense; Coordinator RBAC hides /financials and /stats", async ({
    page,
    request,
  }) => {
    test.setTimeout(480_000);
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    let quickExpenseId = null;
    let staffHeaders = null;

    try {
      // 1. Campus Staff (sarah.manager@niro.test) Front Desk + Principal Desk
      await openHomeOnce(page);
      await humanLogin(page, ACTORS.employee.email, ACTORS.employee.password);
      staffHeaders = await getBrowserApiHeaders(page);

      const searchInput = page.locator("#frontdesk-students-search, input[placeholder*='Search' i]").first();
      if (await searchInput.isVisible().catch(() => false)) {
        await humanType(page, searchInput, "Lina");
        await waitForAllLoadingDone(page);
      }

      // Open Principal Desk via top Navbar & post Quick Expense
      await humanClick(page, page.locator('header a[href="/principal-desk"]').first());
      await page.waitForURL((u) => u.pathname === "/principal-desk", { timeout: 25_000 });
      await smoothScrollPreview(page);

      await expect(page.locator('[data-label="desk-quick-expense-card"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="desk-expense-amount"]'), "450");
      await humanType(
        page,
        page.locator('[data-label="desk-expense-description"]'),
        `Staff Desk Exp ${stamp}`
      );
      const qRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="desk-expense-submit"]'),
        urlPattern: /\/api\/expenses$/,
        method: "POST",
        expectedStatus: 201,
      });
      quickExpenseId = (await qRes.json())?.id || null;

      await humanClick(page, page.locator('[data-label="close-principal-desk"]'));
      await page.waitForURL((u) => u.pathname === "/dashboard", { timeout: 25_000 });
      await humanLogout(page);

      // 2. Scoped Coordinator (karim.coordinator@niro.test): Academics accessible, Finance hidden
      await humanLogin(page, ACTORS.coordinator.email, ACTORS.coordinator.password);
      const sidebar = page.locator('aside[aria-label="Sidebar navigation"]');
      await expect(sidebar.locator('a[href="/financials"]')).toHaveCount(0);
      await expect(sidebar.locator('a[href="/stats"]')).toHaveCount(0);

      for (const path of ["/students", "/groups", "/sessions"]) {
        await humanClickSidebar(page, path);
      }
      await humanLogout(page);

      diag.assertClean();
    } finally {
      if (quickExpenseId && staffHeaders) {
        await request
          .delete(`${API_URL}/expenses/${quickExpenseId}`, { headers: staffHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });
});
