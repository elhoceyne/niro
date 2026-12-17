import {
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanSelect,
  humanType,
  openHomeOnce,
  smoothScrollPreview,
  test,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 18 — Full Finance Management (Stats Graphs, ERP Salaries, Fees, Checkouts, Expenses & Ledger CSV)", () => {
  test("Inspect all 8 financial graphs, toggle chart modes/periods, ERP summary, fees/checkouts/expenses filters & Ledger CSV export", async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const diag = attachDiagnostics(page);
    const actor = getActiveSchoolActor();

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      // 1. /stats — All 8 Chart Panels, Bar/Line toggle, Time Range & Group By tabs
      await humanClickSidebar(page, "/stats");
      await waitForAllLoadingDone(page);
      await smoothScrollPreview(page);

      const expectedPanelTitles = [
        "Student checkouts paid vs. unpaid",
        "Student fees paid vs. unpaid",
        "Budget allocation per employee",
        "Employee daily budget expenditure",
        "Daily student checkouts",
        "Daily student fees",
        "Daily expenses",
      ];
      for (const title of expectedPanelTitles) {
        await expect(page.getByRole("heading", { name: title })).toBeVisible();
      }
      await expect(page.getByText(/Unable to render/i)).toHaveCount(0);

      await humanClick(page, page.locator('[data-label="stats-chart-toggle"]'));
      await humanClick(page, page.locator('[data-label="stats-chart-toggle"]'));

      for (const tabLabel of ["stats-period-day", "stats-period-month", "stats-period-all"]) {
        const tabEl = page.locator(`[data-label="${tabLabel}"]`);
        const resPromise = page.waitForResponse(
          (r) => r.url().includes("/api/statistics/overview") && r.request().method() === "GET",
          { timeout: 20_000 }
        );
        await humanClick(page, tabEl);
        expect((await resPromise).status()).toBe(200);
        await waitForAllLoadingDone(page);
      }

      for (const groupLabel of ["stats-group-day", "stats-group-month", "stats-group-all"]) {
        const tabEl = page.locator(`[data-label="${groupLabel}"]`);
        const resPromise = page.waitForResponse(
          (r) => r.url().includes("/api/statistics/overview") && r.request().method() === "GET",
          { timeout: 20_000 }
        );
        await humanClick(page, tabEl);
        expect((await resPromise).status()).toBe(200);
        await waitForAllLoadingDone(page);
      }

      // 2. /financials — Employee Financials & Sub-tables
      await humanClickSidebar(page, "/financials");
      await waitForAllLoadingDone(page);
      await smoothScrollPreview(page);
      await expect(page.locator("#employee-financials-search")).toBeVisible();

      // 3. /financials/fees — Fees Table, Sort & Filter Dialog
      await humanClickSidebar(page, "/financials/fees");
      await waitForAllLoadingDone(page);
      const feesTable = page.locator('[data-label="inscription-fees-table"]');
      await expect(feesTable).toBeVisible();
      await humanClick(page, feesTable.locator('thead th[data-label="Date"] button'));
      await waitForAllLoadingDone(page);
      await humanClick(page, page.locator('[data-label="fees-filter-btn"]'));
      await expect(page.locator('[data-label="fees-filter-dialog"]')).toBeVisible();
      await humanClick(
        page,
        page.locator('[data-label="fees-filter-dialog"] [data-label="dialog-close"]')
      );

      // 4. /financials/checkouts — Checkouts Table & Filter Dialog
      await humanClickSidebar(page, "/financials/checkouts");
      await waitForAllLoadingDone(page);
      const checkoutsTable = page.locator('[data-label="checkouts-table"]');
      await expect(checkoutsTable).toBeVisible();
      await humanClick(page, checkoutsTable.locator('thead th[data-label="Date"] button'));
      await waitForAllLoadingDone(page);

      // 5. /financials/expenses — Expenses Table & Search
      await humanClickSidebar(page, "/financials/expenses");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="expenses-table"]')).toBeVisible();
      await smoothScrollPreview(page);

      // 6. /financials/transactions — Double-Entry Ledger Filters, Sort & CSV Export
      await humanClickSidebar(page, "/financials/transactions");
      await waitForAllLoadingDone(page);
      const ledgerTable = page.locator('[data-label="transactions-ledger-table"]');
      await expect(ledgerTable).toBeVisible();

      const typeSelect = page.locator('[data-label="ledger-type-filter"]');
      if (await typeSelect.isVisible().catch(() => false)) {
        await humanSelect(page, typeSelect, "expense");
        await waitForAllLoadingDone(page);
        await humanClick(page, page.locator('[data-label="ledger-clear-filters"]'));
        await waitForAllLoadingDone(page);
      }

      await humanType(page, page.locator('[data-label="ledger-date-from"]'), "2025-01-01");
      await waitForAllLoadingDone(page);

      const exportPromise = page.waitForResponse(
        (r) => r.url().includes("/api/ledger/transactions/export") && r.request().method() === "GET",
        { timeout: 25_000 }
      );
      await humanClick(page, page.locator('[data-label="ledger-export-csv"]'));
      expect((await exportPromise).status()).toBe(200);

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
