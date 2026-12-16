import { expect, test } from "@playwright/test";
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

const SLICE_G_ROUTES = [
  "/stats",
  "/financials",
  "/financials/fees",
  "/financials/checkouts",
  "/financials/transactions",
  "/financials/expenses",
];

async function stubReverbWebSocket(page) {
  await page.routeWebSocket(/\/app\/your-reverb-app-key/, (ws) => {
    ws.send(
      JSON.stringify({
        event: "pusher:connection_established",
        data: JSON.stringify({ socket_id: "e2e.sliceg", activity_timeout: 120 }),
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
        // ignore non-JSON frames
      }
    });
  });
}

async function stubWindowPrint(page) {
  await page.addInitScript(() => {
    window.__e2ePrintCalls = 0;
    window.print = () => {
      window.__e2ePrintCalls += 1;
    };
  });
}

async function getAuthHeaders(page) {
  return page.evaluate(() => {
    const token = window.localStorage.getItem("token");
    const schoolId = window.localStorage.getItem("active_school_id");
    const deptId = window.localStorage.getItem("active_department_id");
    return {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(schoolId && schoolId !== "null" ? { "X-School-Id": schoolId } : {}),
      ...(deptId && deptId !== "null" ? { "X-Department-Id": deptId } : {}),
    };
  });
}

async function dismissAllToastsUI(page) {
  const closeBtns = page.locator('[data-label="niro-toast-close"]');
  const count = await closeBtns.count();
  for (let i = 0; i < count; i += 1) {
    await closeBtns.first().click({ force: true }).catch(() => {});
  }
}

async function assertPrintTriggersSuccessToast(page, triggerLocator) {
  await dismissAllToastsUI(page);
  await expect(triggerLocator).toBeVisible();
  await triggerLocator.click();
  const printToast = page
    .locator('[data-label="niro-toast"][data-toast-type="success"]')
    .filter({ hasText: /Printing completed successfully/i })
    .first();
  await expect(printToast).toBeVisible({ timeout: 15_000 });
  await dismissAllToastsUI(page);
}

async function exerciseSelectOptionControl(page, baseLabel, { apiUrlSubstring }) {
  const trigger = page.locator(`[data-label="${baseLabel}-trigger"]`);
  await expect(trigger).toBeVisible();
  await trigger.click();

  const menu = page.locator(`[data-label="${baseLabel}-menu"]`);
  await expect(menu).toBeVisible();

  const searchInput = page.locator(`[data-label="${baseLabel}-search"]`);
  await expect(searchInput).toBeVisible();

  const prevBtn = menu.locator('button[aria-label="Previous page"]');
  const nextBtn = menu.locator('button[aria-label="Next page"]');
  await expect(prevBtn).toBeVisible();
  await expect(nextBtn).toBeVisible();
  await expect(prevBtn).toBeDisabled();

  // If multiple pages exist, paginate Next -> Previous
  if (await nextBtn.isEnabled()) {
    const nextPageRes = page.waitForResponse(
      (res) =>
        res.url().includes(apiUrlSubstring) &&
        res.url().includes("page=2") &&
        res.request().method() === "GET",
      { timeout: 15_000 }
    );
    await nextBtn.click();
    expect((await nextPageRes).status()).toBe(200);
    await expect(menu).toContainText(/Page\s+2\s*\//i);

    const prevPageRes = page.waitForResponse(
      (res) =>
        res.url().includes(apiUrlSubstring) &&
        res.url().includes("page=1") &&
        res.request().method() === "GET",
      { timeout: 15_000 }
    );
    await prevBtn.click();
    expect((await prevPageRes).status()).toBe(200);
    await expect(menu).toContainText(/Page\s+1\s*\//i);
  }

  // Test search inside SelectOption listbox
  const searchResPromise = page.waitForResponse(
    (res) =>
      res.url().includes(apiUrlSubstring) &&
      res.url().includes("search=") &&
      res.request().method() === "GET",
    { timeout: 15_000 }
  );
  await searchInput.fill("NoSuchOptionXYZ999");
  expect((await searchResPromise).status()).toBe(200);
  await expect(menu).toContainText(/No results found/i);

  const clearInsideSelect = menu.locator('button[aria-label="Clear search"]');
  if (await clearInsideSelect.isVisible()) {
    const resetSearchPromise = page.waitForResponse(
      (res) =>
        res.url().includes(apiUrlSubstring) && res.request().method() === "GET",
      { timeout: 15_000 }
    );
    await clearInsideSelect.click();
    expect((await resetSearchPromise).status()).toBe(200);
  } else {
    await searchInput.fill("");
  }

  // Select first real option if available (and close menu via selection or Escape)
  const firstOption = menu.locator('button[role="option"]').first();
  if ((await firstOption.count()) > 0) {
    await firstOption.click();
    await expect(menu).not.toBeVisible();
  } else {
    await page.keyboard.press("Escape");
    await expect(menu).not.toBeVisible();
  }
}

test.describe.serial("Slice G: Financial Stats, ERP Hub, Fees, Checkouts, Transactions & Expenses", () => {
  test.beforeEach(async ({ page }) => {
    await stubReverbWebSocket(page);
    await stubWindowPrint(page);
  });

  test("1. /stats (FinancialStats): chart type toggle, Time Range & Group By tabs, 8 chart panels & 500 Retry", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/stats");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Verify all 7 secondary ChartPanel headings + primary Transactions card render without ErrorBoundary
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

      // Toggle primary chart BarChart <-> LineChart
      const chartToggleBtn = page.locator('[data-label="stats-chart-toggle"]');
      await expect(chartToggleBtn).toBeVisible();
      await expect(chartToggleBtn).toContainText(/Switch to line chart/i);
      await chartToggleBtn.click();
      await expect(chartToggleBtn).toContainText(/Switch to bar chart/i);
      await expect(page.getByText(/Unable to render/i)).toHaveCount(0);
      await chartToggleBtn.click();
      await expect(chartToggleBtn).toContainText(/Switch to line chart/i);

      // Click every Time Range SegmentedTab (except already-active 'all', click others then return to 'all')
      const periodTabs = [
        { id: "1h", label: "stats-period-1h" },
        { id: "day", label: "stats-period-day" },
        { id: "week", label: "stats-period-week" },
        { id: "10days", label: "stats-period-10days" },
        { id: "month", label: "stats-period-month" },
        { id: "all", label: "stats-period-all" },
      ];
      for (const tab of periodTabs) {
        const resPromise = page.waitForResponse(
          (res) =>
            res.url().includes("/api/statistics/overview") &&
            res.request().method() === "GET" &&
            (tab.id === "all" || res.url().includes(`period=${tab.id}`)),
          { timeout: 20_000 }
        );
        const tabEl = page.locator(`[data-label="${tab.label}"]`);
        await tabEl.click();
        const res = await resPromise;
        expect(res.status()).toBe(200);
        await expect(tabEl).toHaveAttribute("aria-selected", "true");
        await waitForAllLoadingDone(page);
        await expect(page.getByText(/Unable to render/i)).toHaveCount(0);
      }

      // Click every Group By SegmentedTab
      const groupTabs = [
        { id: "1h", label: "stats-group-1h" },
        { id: "day", label: "stats-group-day" },
        { id: "week", label: "stats-group-week" },
        { id: "month", label: "stats-group-month" },
        { id: "all", label: "stats-group-all" },
      ];
      for (const tab of groupTabs) {
        const resPromise = page.waitForResponse(
          (res) =>
            res.url().includes("/api/statistics/overview") &&
            res.request().method() === "GET" &&
            (tab.id === "all" || res.url().includes(`grouping=${tab.id}`)),
          { timeout: 20_000 }
        );
        const tabEl = page.locator(`[data-label="${tab.label}"]`);
        await tabEl.click();
        const res = await resPromise;
        expect(res.status()).toBe(200);
        await expect(tabEl).toHaveAttribute("aria-selected", "true");
        await waitForAllLoadingDone(page);
        await expect(page.getByText(/Unable to render/i)).toHaveCount(0);
      }

      // Verify primary Brush renders if transactions series is non-empty, or empty state message renders
      const hasBrush = (await page.locator(".recharts-brush").count()) > 0;
      const hasEmptySeries = (await page.getByText(/No checkout or expense series/i).count()) > 0;
      expect(hasBrush || hasEmptySeries).toBe(true);

      // Error state & Retry recovery
      let failOverview = true;
      await page.route("**/api/statistics/overview*", async (route) => {
        if (failOverview && route.request().method() === "GET") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated statistics outage" }),
          });
        }
        return route.continue();
      });

      const failedOverviewPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/overview") &&
          res.request().method() === "GET" &&
          res.status() === 500,
        { timeout: 20_000 }
      );
      await page.locator('[data-label="stats-period-day"]').click();
      await failedOverviewPromise;
      await waitForAllLoadingDone(page);

      const retryBtn = page.locator('[data-label="stats-retry-btn"]');
      await expect(retryBtn).toBeVisible();
      await expect(page.locator('main [role="alert"]').first()).toBeVisible();

      failOverview = false;
      const recoveredPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/overview") &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      await recoveredPromise;
      await waitForAllLoadingDone(page);
      await expect(retryBtn).toHaveCount(0);

      diag.assertClean();
    } finally {
      await page.unroute("**/api/statistics/overview*").catch(() => {});
      diag.dispose();
    }
  });

  test("2. /financials (EmployeeFinancials & EmployeeData): search, clear-search, cards/sub-tables, print & 500 Retry", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/financials");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const searchInput = page.locator("#employee-financials-search");
      await expect(searchInput).toBeVisible();

      const printBtns = page.locator('button[aria-label="Print employee financial summary"]');
      const employeeCardCount = await printBtns.count();

      if (employeeCardCount > 0) {
        // Verify card details: currency cumulative_price and avatar/fallback icon
        await expect(page.locator("main h4").filter({ hasText: /DA|DZD/ }).first()).toBeVisible();

        // Trigger Print on first employee card & verify onAfterPrint toast
        await assertPrintTriggersSuccessToast(page, printBtns.first());

        // Verify at least one receipt/expense sub-table or no-transactions message renders cleanly
        const subTableCount = await page
          .locator(
            '[data-label="employee-fees-table"], [data-label="employee-checkouts-table"], [data-label="employee-sessions-table"], [data-label="employee-deposits-table"], [data-label="employee-withdraws-table"], [data-label="employee-expenses-table"]'
          )
          .count();
        const emptyTxCount = await page
          .getByText(/No financial transactions recorded for this employee yet/i)
          .count();
        expect(subTableCount + emptyTxCount).toBeGreaterThan(0);
      } else {
        await expect(page.getByText(/No employee financial records found/i)).toBeVisible();
      }

      // Search for a non-existent employee -> EmptyState -> clear via clear-search button
      const emptySearchRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/employees/financials") &&
          res.url().includes("search=NoSuchEmployeeXYZ999") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await searchInput.fill("NoSuchEmployeeXYZ999");
      expect((await emptySearchRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/No employee financial records found/i)).toBeVisible();

      const clearSearchBtn = page.locator('[data-label="clear-search"]');
      await expect(clearSearchBtn).toBeVisible();
      const resetRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/employees/financials") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await clearSearchBtn.click();
      expect((await resetRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(searchInput).toHaveValue("");

      // Error state & Retry recovery
      let failEmpFin = true;
      await page.route("**/api/statistics/employees/financials*", async (route) => {
        if (failEmpFin && route.request().method() === "GET") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated employee financials outage" }),
          });
        }
        return route.continue();
      });

      const failedRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/employees/financials") &&
          res.request().method() === "GET" &&
          res.status() === 500,
        { timeout: 20_000 }
      );
      await page.reload({ waitUntil: "domcontentloaded" });
      await failedRes;
      for (let i = 0; i < 3; i += 1) {
        const alertConfirm = page.locator('[data-label="niro-alert-confirm"]').first();
        if (await alertConfirm.isVisible({ timeout: i === 0 ? 1500 : 400 }).catch(() => false)) {
          await alertConfirm.click();
        } else {
          break;
        }
      }
      await waitForAllLoadingDone(page);

      const retryBtn = page.locator('[data-label="employee-financials-retry-btn"]');
      await expect(retryBtn).toBeVisible();

      failEmpFin = false;
      const recoveredRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/employees/financials") &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      await recoveredRes;
      await waitForAllLoadingDone(page);
      await expect(retryBtn).toHaveCount(0);

      diag.assertClean();
    } finally {
      await page.unroute("**/api/statistics/employees/financials*").catch(() => {});
      diag.dispose();
    }
  });

  test("3. /financials/fees (InscriptionFees & FeesFilter): search, sort, dialog filters, SelectOption pagination, date validation, clear, print & 500 Retry", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/financials/fees");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const feesTable = page.locator('[data-label="inscription-fees-table"]');
      await expect(feesTable).toBeVisible();

      // Search & clear-search + EmptyState Clear filters button
      const searchInput = page.locator("#inscription-fees-search");
      const emptySearchPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/inscription_fees") &&
          res.url().includes("search=NoSuchFeeXYZ999") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await searchInput.fill("NoSuchFeeXYZ999");
      expect((await emptySearchPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/No inscription fees found/i)).toBeVisible();

      // Click EmptyState "Clear filters" button
      const emptyClearBtn = feesTable.getByRole("button", { name: /^Clear filters$/i });
      await expect(emptyClearBtn).toBeVisible();
      const afterEmptyClearPromise = page.waitForResponse(
        (res) => res.url().includes("/api/inscription_fees") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await emptyClearBtn.click();
      expect((await afterEmptyClearPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(searchInput).toHaveValue("");

      // Test clear-search icon button directly
      const quickSearchPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/inscription_fees") &&
          res.url().includes("search=2026") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await searchInput.fill("2026");
      expect((await quickSearchPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const clearSearchBtn = feesTable.locator('[data-label="clear-search"]');
      await expect(clearSearchBtn).toBeVisible();
      const clearSearchRes = page.waitForResponse(
        (res) => res.url().includes("/api/inscription_fees") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await clearSearchBtn.click();
      expect((await clearSearchRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(searchInput).toHaveValue("");

      // Date column sort header toggle
      const dateSortBtn = feesTable.locator('thead th[data-label="Date"] button');
      await expect(dateSortBtn).toBeVisible();
      const sortAscPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/inscription_fees") &&
          res.url().includes("sortBy=date") &&
          res.url().includes("sortDirection=asc") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await dateSortBtn.click();
      expect((await sortAscPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const sortDescPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/inscription_fees") &&
          res.url().includes("sortBy=date") &&
          res.url().includes("sortDirection=desc") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await dateSortBtn.click();
      expect((await sortDescPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Filter Dialog open & close mechanisms (dialog-close, Escape, backdrop)
      const filterBtn = page.locator('[data-label="fees-filter-btn"]');
      const dialog = page.locator('[data-label="fees-filter-dialog"]');

      await filterBtn.click();
      await expect(dialog).toBeVisible();
      await dialog.locator('[data-label="dialog-close"]').click();
      await expect(dialog).not.toBeVisible();

      await filterBtn.click();
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();

      await filterBtn.click();
      await expect(dialog).toBeVisible();
      await dialog.click({ position: { x: 5, y: 5 } });
      await expect(dialog).not.toBeVisible();

      // Re-open Filter Dialog & test all FeesFilter controls
      await filterBtn.click();
      await expect(dialog).toBeVisible();

      // Date validation: start_date > end_date shows inline FieldError without closing/submitting
      await page.locator("#fees-filter-start").fill("2026-12-25");
      await page.locator("#fees-filter-end").fill("2026-12-10");
      await page.locator('[data-label="fees-filter-apply-btn"]').click();
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('[role="alert"]')).toContainText(
        /End date must be on or after start date/i
      );

      // Reset button resets draft inputs
      await page.locator("#fees-filter-search").fill("temp-draft");
      await page.locator("#fees-filter-type").selectOption("month");
      await page.locator('[data-label="fees-filter-reset-btn"]').click();
      await expect(page.locator("#fees-filter-search")).toHaveValue("");
      await expect(page.locator("#fees-filter-type")).toHaveValue("all");
      await expect(page.locator("#fees-filter-start")).toHaveValue("");
      await expect(page.locator("#fees-filter-end")).toHaveValue("");

      // Test Group & Student SelectOption comboboxes (with multi-page stub so Next/Prev pagination is guaranteed exercised)
      await page.route("**/api/groups/all*", async (route) => {
        const url = new URL(route.request().url());
        const reqPage = Number(url.searchParams.get("page") || "1");
        const q = url.searchParams.get("search") || "";
        if (q.includes("NoSuchOption")) {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ data: [], last_page: 1 }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [
              {
                id: reqPage === 2 ? 902 : 901,
                module: reqPage === 2 ? "Group Page Two" : "Group Page One",
                teacher: { user: { firstname: "Amine" } },
              },
            ],
            last_page: 2,
          }),
        });
      });

      await page.route("**/api/students*", async (route) => {
        const url = new URL(route.request().url());
        const reqPage = Number(url.searchParams.get("page") || "1");
        const q = url.searchParams.get("search") || "";
        if (q.includes("NoSuchOption")) {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ data: [], last_page: 1 }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [
              {
                id: reqPage === 2 ? 802 : 801,
                user: { firstname: reqPage === 2 ? "StudentTwo" : "StudentOne" },
              },
            ],
            last_page: 2,
          }),
        });
      });

      // Reset & re-open so SelectOption hooks load our 2-page data cleanly
      await dialog.locator('[data-label="dialog-close"]').click();
      await filterBtn.click();
      await expect(dialog).toBeVisible();

      await exerciseSelectOptionControl(page, "fees-filter-group", {
        apiUrlSubstring: "/api/groups/all",
      });
      await exerciseSelectOptionControl(page, "fees-filter-student", {
        apiUrlSubstring: "/api/students",
      });

      await page.unroute("**/api/groups/all*").catch(() => {});
      await page.unroute("**/api/students*").catch(() => {});

      // Reset group/student before applying valid period + date range so live backend returns clean results
      await page.locator('[data-label="fees-filter-reset-btn"]').click();
      await page.locator("#fees-filter-type").selectOption("year");
      await page.locator("#fees-filter-start").fill("2025-01-01");
      await page.locator("#fees-filter-end").fill("2027-12-31");

      const applyPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/inscription_fees") &&
          res.url().includes("type=year") &&
          res.url().includes("start_date=2025-01-01") &&
          res.url().includes("end_date=2027-12-31") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.locator('[data-label="fees-filter-apply-btn"]').click();
      expect((await applyPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(dialog).not.toBeVisible();

      // Active filters toolbar Clear all button
      const clearAllBtn = page.locator('[data-label="fees-clear-filters-btn"]');
      await expect(clearAllBtn).toBeVisible();
      const clearAllRes = page.waitForResponse(
        (res) => res.url().includes("/api/inscription_fees") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await clearAllBtn.click();
      expect((await clearAllRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(clearAllBtn).toHaveCount(0);

      // Print button
      await assertPrintTriggersSuccessToast(page, page.locator('[data-label="print-fees-btn"]'));

      // Error state & Retry recovery
      let failFees = true;
      await page.route("**/api/inscription_fees*", async (route) => {
        if (failFees && route.request().method() === "GET") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated fees outage" }),
          });
        }
        return route.continue();
      });

      const failedFeesRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/inscription_fees") &&
          res.request().method() === "GET" &&
          res.status() === 500,
        { timeout: 20_000 }
      );
      await page.reload({ waitUntil: "domcontentloaded" });
      await failedFeesRes;
      await waitForAllLoadingDone(page);

      const retryBtn = feesTable.getByRole("button", { name: /^Retry$/i });
      await expect(retryBtn).toBeVisible();

      failFees = false;
      const recoveredFeesRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/inscription_fees") &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      await recoveredFeesRes;
      await waitForAllLoadingDone(page);
      await expect(retryBtn).toHaveCount(0);

      diag.assertClean();
    } finally {
      await page.unroute("**/api/groups/all*").catch(() => {});
      await page.unroute("**/api/students*").catch(() => {});
      await page.unroute("**/api/inscription_fees*").catch(() => {});
      diag.dispose();
    }
  });

  test("4. /financials/checkouts (Checkouts & CheckoutsFilter): search, sort, dialog filters, SelectOption pagination, date validation, clear, print & 500 Retry", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/financials/checkouts");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const checkoutsTable = page.locator('[data-label="checkouts-table"]');
      await expect(checkoutsTable).toBeVisible();

      // Search & EmptyState "Reset filters" button
      const searchInput = page.locator("#checkouts-search");
      const emptySearchRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/checkouts") &&
          res.url().includes("search=NoSuchCheckoutXYZ999") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await searchInput.fill("NoSuchCheckoutXYZ999");
      expect((await emptySearchRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/No checkouts found/i)).toBeVisible();

      const emptyResetBtn = checkoutsTable.getByRole("button", { name: /^Reset filters$/i });
      await expect(emptyResetBtn).toBeVisible();
      const resetEmptyRes = page.waitForResponse(
        (res) => res.url().includes("/api/checkouts") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await emptyResetBtn.click();
      expect((await resetEmptyRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(searchInput).toHaveValue("");

      // Test clear-search icon button
      const quickSearchRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/checkouts") &&
          res.url().includes("search=Lina") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await searchInput.fill("Lina");
      expect((await quickSearchRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const clearSearchBtn = checkoutsTable.locator('[data-label="clear-search"]');
      await expect(clearSearchBtn).toBeVisible();
      const afterClearRes = page.waitForResponse(
        (res) => res.url().includes("/api/checkouts") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await clearSearchBtn.click();
      expect((await afterClearRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(searchInput).toHaveValue("");

      // Date column sort header toggle
      const dateSortBtn = checkoutsTable.locator('thead th[data-label="Date"] button');
      await expect(dateSortBtn).toBeVisible();
      const sortAscRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/checkouts") &&
          res.url().includes("sortDirection=asc") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await dateSortBtn.click();
      expect((await sortAscRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const sortDescRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/checkouts") &&
          res.url().includes("sortDirection=desc") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await dateSortBtn.click();
      expect((await sortDescRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Filter Dialog open & close mechanisms
      const filterBtn = page.locator('[data-label="checkouts-filter-btn"]');
      const dialog = page.locator('[data-label="checkouts-filter-dialog"]');

      await filterBtn.click();
      await expect(dialog).toBeVisible();
      await dialog.locator('[data-label="dialog-close"]').click();
      await expect(dialog).not.toBeVisible();

      await filterBtn.click();
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();

      // Open Filter Dialog & test validation, Reset, SelectOption pagination & Apply
      await filterBtn.click();
      await expect(dialog).toBeVisible();

      // Date validation: start_date > end_date shows inline FieldError on end_date without calling API
      await page.locator("#checkouts-filter-start").fill("2026-12-25");
      await page.locator("#checkouts-filter-end").fill("2026-12-10");
      await page.locator('[data-label="checkouts-filter-apply-btn"]').click();
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('[role="alert"]')).toContainText(
        /End date must be on or after start date/i
      );

      // Reset button resets draft filter values
      await page.locator("#checkouts-filter-search").fill("draft-query");
      await page.locator("#checkouts-filter-type").selectOption("day");
      await page.locator('[data-label="checkouts-filter-reset-btn"]').click();
      await expect(page.locator("#checkouts-filter-search")).toHaveValue("");
      await expect(page.locator("#checkouts-filter-type")).toHaveValue("all");
      await expect(page.locator("#checkouts-filter-start")).toHaveValue("");
      await expect(page.locator("#checkouts-filter-end")).toHaveValue("");

      // Exercise SelectOption search + pagination
      await page.route("**/api/groups/all*", async (route) => {
        const url = new URL(route.request().url());
        const reqPage = Number(url.searchParams.get("page") || "1");
        const q = url.searchParams.get("search") || "";
        if (q.includes("NoSuchOption")) {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ data: [], last_page: 1 }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [{ id: reqPage === 2 ? 912 : 911, module: `Checkout Group P${reqPage}` }],
            last_page: 2,
          }),
        });
      });

      await page.route("**/api/students*", async (route) => {
        const url = new URL(route.request().url());
        const reqPage = Number(url.searchParams.get("page") || "1");
        const q = url.searchParams.get("search") || "";
        if (q.includes("NoSuchOption")) {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ data: [], last_page: 1 }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [{ id: reqPage === 2 ? 812 : 811, user: { firstname: `CheckoutStdP${reqPage}` } }],
            last_page: 2,
          }),
        });
      });

      await dialog.locator('[data-label="dialog-close"]').click();
      await filterBtn.click();
      await expect(dialog).toBeVisible();

      await exerciseSelectOptionControl(page, "checkouts-filter-group", {
        apiUrlSubstring: "/api/groups/all",
      });
      await exerciseSelectOptionControl(page, "checkouts-filter-student", {
        apiUrlSubstring: "/api/students",
      });

      await page.unroute("**/api/groups/all*").catch(() => {});
      await page.unroute("**/api/students*").catch(() => {});

      // Reset & apply valid period + date range -> verify 200 cleanly (no SQL 500)
      await page.locator('[data-label="checkouts-filter-reset-btn"]').click();
      await page.locator("#checkouts-filter-type").selectOption("year");
      await page.locator("#checkouts-filter-start").fill("2025-01-01");
      await page.locator("#checkouts-filter-end").fill("2027-12-31");

      const applyPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/checkouts") &&
          res.url().includes("type=year") &&
          res.url().includes("start_date=2025-01-01") &&
          res.url().includes("end_date=2027-12-31") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.locator('[data-label="checkouts-filter-apply-btn"]').click();
      expect((await applyPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(dialog).not.toBeVisible();

      // Active filters toolbar Clear filters button
      const clearFiltersBtn = page.locator('[data-label="checkouts-clear-filters-btn"]');
      await expect(clearFiltersBtn).toBeVisible();
      const clearFiltersRes = page.waitForResponse(
        (res) => res.url().includes("/api/checkouts") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await clearFiltersBtn.click();
      expect((await clearFiltersRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(clearFiltersBtn).toHaveCount(0);

      // Print IconButton
      await assertPrintTriggersSuccessToast(
        page,
        page.locator('[data-label="print-checkouts-btn"]')
      );

      // Error state & Retry recovery
      let failCheckouts = true;
      await page.route("**/api/checkouts*", async (route) => {
        if (failCheckouts && route.request().method() === "GET") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated checkouts outage" }),
          });
        }
        return route.continue();
      });

      const failedCheckoutsRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/checkouts") &&
          res.request().method() === "GET" &&
          res.status() === 500,
        { timeout: 20_000 }
      );
      await page.reload({ waitUntil: "domcontentloaded" });
      await failedCheckoutsRes;
      await waitForAllLoadingDone(page);

      const retryBtn = checkoutsTable.getByRole("button", { name: /^Retry$/i });
      await expect(retryBtn).toBeVisible();

      failCheckouts = false;
      const recoveredRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/checkouts") &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      await recoveredRes;
      await waitForAllLoadingDone(page);
      await expect(retryBtn).toHaveCount(0);

      diag.assertClean();
    } finally {
      await page.unroute("**/api/groups/all*").catch(() => {});
      await page.unroute("**/api/students*").catch(() => {});
      await page.unroute("**/api/checkouts*").catch(() => {});
      diag.dispose();
    }
  });

  test("5. /financials/transactions (Transactions): KPIs, Refresh, Export CSV, Direction/Type/Method/Dept/Dates/Search/Clear, Sort, Pagination, SuperAdmin Global Scope & 500 Retry", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });

    try {
      // Part A: school1Admin scoped ledger interactions
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/financials/transactions");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // school1Admin does NOT see superAdmin-only scope switcher
      await expect(page.locator('[data-label="ledger-scope-global"]')).toHaveCount(0);

      // KPI cards render
      for (const kpiLabel of [
        "Total Cash In",
        "Total Cash Out",
        "Net Balance",
        "Ledger Entries",
      ]) {
        await expect(page.locator(`[data-label="${kpiLabel}"]`)).toBeVisible();
      }

      const ledgerTable = page.locator('[data-label="transactions-ledger-table"]');
      await expect(ledgerTable).toBeVisible();

      // Refresh button
      const refreshResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          !res.url().includes("/export") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.locator('[data-label="ledger-refresh"]').click();
      expect((await refreshResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Direction SegmentedTabs
      for (const dir of [
        { label: "ledger-dir-in", query: "direction=in" },
        { label: "ledger-dir-out", query: "direction=out" },
        { label: "ledger-dir-all", query: null },
      ]) {
        const resPromise = page.waitForResponse(
          (res) =>
            res.url().includes("/api/ledger/transactions") &&
            !res.url().includes("/export") &&
            res.request().method() === "GET" &&
            (!dir.query || res.url().includes(dir.query)),
          { timeout: 20_000 }
        );
        const tab = page.locator(`[data-label="${dir.label}"]`);
        await tab.click();
        expect((await resPromise).status()).toBe(200);
        await expect(tab).toHaveAttribute("aria-selected", "true");
        await waitForAllLoadingDone(page);
      }

      // Type, Payment Method, Department, Date From, Date To, Search & Clear Filters
      const typeSelect = page.locator('[data-label="ledger-type-filter"]');
      const typeResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          res.url().includes("type=expense") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await typeSelect.selectOption("expense");
      expect((await typeResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const methodSelect = page.locator('[data-label="ledger-method-filter"]');
      const methodResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          res.url().includes("payment_method=cash") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await methodSelect.selectOption("cash");
      expect((await methodResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const deptSelect = page.locator('[data-label="ledger-department-filter"]');
      if ((await deptSelect.count()) > 0) {
        const firstDeptVal = await deptSelect.evaluate((el) => {
          const opt = Array.from(el.options).find((o) => o.value && o.value !== "all");
          return opt?.value || "";
        });
        if (firstDeptVal) {
          const deptResPromise = page.waitForResponse(
            (res) =>
              res.url().includes("/api/ledger/transactions") &&
              res.url().includes(`department_id=${firstDeptVal}`) &&
              res.request().method() === "GET",
            { timeout: 20_000 }
          );
          await deptSelect.selectOption(firstDeptVal);
          expect((await deptResPromise).status()).toBe(200);
          await waitForAllLoadingDone(page);
        }
      }

      const dateFromRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          res.url().includes("date_from=2025-01-01") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.locator('[data-label="ledger-date-from"]').fill("2025-01-01");
      expect((await dateFromRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const dateToRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          res.url().includes("date_to=2027-12-31") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.locator('[data-label="ledger-date-to"]').fill("2027-12-31");
      expect((await dateToRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const ledgerSearch = page.locator("#ledger-transactions-search");
      const searchRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          res.url().includes("search=test") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await ledgerSearch.fill("test");
      expect((await searchRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Clear search button inside SearchInput
      const clearSearchBtn = ledgerTable.locator('[data-label="clear-search"]');
      await expect(clearSearchBtn).toBeVisible();
      await clearSearchBtn.click();
      await waitForAllLoadingDone(page);
      await expect(ledgerSearch).toHaveValue("");

      // Clear Filters button resets all active filters
      const clearFiltersBtn = page.locator('[data-label="ledger-clear-filters"]');
      await expect(clearFiltersBtn).toBeVisible();
      const clearedRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          !res.url().includes("type=expense") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await clearFiltersBtn.click();
      expect((await clearedRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(clearFiltersBtn).toHaveCount(0);
      await expect(typeSelect).toHaveValue("all");
      await expect(methodSelect).toHaveValue("all");

      // Sortable column headers: occurred_at, direction, type, amount, payment_method
      const sortableColumns = [
        { header: "Direction", sortKey: "direction" },
        { header: "Type", sortKey: "type" },
        { header: "Amount", sortKey: "amount" },
        { header: "Payment Method", sortKey: "payment_method" },
        { header: "Date", sortKey: "occurred_at" },
      ];
      for (const col of sortableColumns) {
        const sortResPromise = page.waitForResponse(
          (res) =>
            res.url().includes("/api/ledger/transactions") &&
            res.url().includes(`sortBy=${col.sortKey}`) &&
            res.request().method() === "GET",
          { timeout: 20_000 }
        );
        await ledgerTable.locator(`thead th[data-label="${col.header}"] button`).click();
        expect((await sortResPromise).status()).toBe(200);
        await waitForAllLoadingDone(page);
      }

      // Export CSV button & success toast
      await dismissAllToastsUI(page);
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
      await expect(
        page
          .locator('[data-label="niro-toast"][data-toast-type="success"]')
          .filter({ hasText: /Ledger CSV exported successfully/i })
          .first()
      ).toBeVisible({ timeout: 10_000 });
      await dismissAllToastsUI(page);

      // TablePagination Previous / Next buttons (intercept 2-page payload so Next & Previous are both exercised)
      await page.route("**/api/ledger/transactions*", async (route) => {
        if (route.request().url().includes("/export")) return route.continue();
        const url = new URL(route.request().url());
        const p = Number(url.searchParams.get("page") || "1");
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [
              {
                id: p === 2 ? 9902 : 9901,
                occurred_at: "2026-12-15T10:00:00Z",
                direction: "in",
                type: "group_checkout",
                amount: p === 2 ? 2000 : 1000,
                payment_method: "cash",
                notes: `Page ${p} row`,
              },
            ],
            last_page: 2,
            summary: { total_in: 3000, total_out: 0, net_balance: 3000, count: 2 },
          }),
        });
      });

      await page.locator('[data-label="ledger-refresh"]').click();
      await waitForAllLoadingDone(page);
      const nextBtn = ledgerTable.getByRole("button", { name: /^Next$/i });
      const prevBtn = ledgerTable.getByRole("button", { name: /^Previous$/i });
      await expect(prevBtn).toBeDisabled();
      await expect(nextBtn).toBeEnabled();

      const page2Res = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          res.url().includes("page=2") &&
          res.request().method() === "GET",
        { timeout: 15_000 }
      );
      await nextBtn.click();
      expect((await page2Res).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(ledgerTable).toContainText("Page 2 / 2");
      await expect(prevBtn).toBeEnabled();

      const page1Res = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          res.url().includes("page=1") &&
          res.request().method() === "GET",
        { timeout: 15_000 }
      );
      await prevBtn.click();
      expect((await page1Res).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(ledgerTable).toContainText("Page 1 / 2");
      await page.unroute("**/api/ledger/transactions*").catch(() => {});

      // Error state & Retry recovery
      let failLedger = true;
      await page.route("**/api/ledger/transactions*", async (route) => {
        if (failLedger && !route.request().url().includes("/export")) {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated ledger outage" }),
          });
        }
        return route.continue();
      });

      const failedLedgerRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          !res.url().includes("/export") &&
          res.status() === 500,
        { timeout: 20_000 }
      );
      await page.locator('[data-label="ledger-refresh"]').click();
      await failedLedgerRes;
      await waitForAllLoadingDone(page);

      const retryBtn = ledgerTable.getByRole("button", { name: /^Retry$/i });
      await expect(retryBtn).toBeVisible();

      failLedger = false;
      const recoveredLedgerRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          !res.url().includes("/export") &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      await recoveredLedgerRes;
      await waitForAllLoadingDone(page);
      await expect(retryBtn).toHaveCount(0);
      await page.unroute("**/api/ledger/transactions*").catch(() => {});

      // Part B: superAdmin Global vs Active School scope toggle
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.superAdmin);
      await page.goto("/financials/transactions");
      await waitForAllLoadingDone(page);

      const schoolScopeTab = page.locator('[data-label="ledger-scope-school"]');
      const globalScopeTab = page.locator('[data-label="ledger-scope-global"]');
      await expect(schoolScopeTab).toBeVisible();
      await expect(globalScopeTab).toBeVisible();
      await expect(schoolScopeTab).toHaveAttribute("aria-selected", "true");

      const globalResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          res.url().includes("scope=global") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await globalScopeTab.click();
      expect((await globalResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(globalScopeTab).toHaveAttribute("aria-selected", "true");
      await expect(page.locator('[data-label="ledger-department-filter"]')).toHaveCount(0);

      const schoolResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/ledger/transactions") &&
          !res.url().includes("scope=global") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await schoolScopeTab.click();
      expect((await schoolResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(schoolScopeTab).toHaveAttribute("aria-selected", "true");

      diag.assertClean();
    } finally {
      await page.unroute("**/api/ledger/transactions*").catch(() => {});
      diag.dispose();
    }
  });

  test("6a. /financials/expenses (Expenses): validation, dialog close, print, EmptyState actions & 500 Retry (read-safe)", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/financials/expenses");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const expensesTable = page.locator('[data-label="expenses-table"]');
      await expect(expensesTable).toBeVisible();

      // Open Add Expense modal & test client-side validation + Cancel / dialog-close
      await page.locator('[data-label="add-expense-btn"]').click();
      const dialog = page.locator('[data-label="expense-form-dialog"]');
      await expect(dialog).toBeVisible();

      // Empty submit displays FormErrorBanner + FieldErrors without closing
      await page.locator('[data-label="expense-form-submit-btn"]').click();
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('[role="alert"]').first()).toBeVisible();
      await expect(dialog).toContainText(/Amount must be greater than 0/i);
      await expect(dialog).toContainText(/Type is required/i);
      await expect(dialog).toContainText(/Description is required/i);

      // Non-positive amount also rejected
      await page.locator('[data-label="expense-total-input"]').fill("-25");
      await page.locator('[data-label="expense-form-submit-btn"]').click();
      await expect(dialog).toContainText(/Amount must be greater than 0/i);

      // Cancel closes dialog
      await page.locator('[data-label="expense-form-cancel-btn"]').click();
      await expect(dialog).not.toBeVisible();

      // Dialog close X button closes dialog
      await page.locator('[data-label="add-expense-btn"]').click();
      await expect(dialog).toBeVisible();
      await dialog.locator('[data-label="dialog-close"]').click();
      await expect(dialog).not.toBeVisible();

      // Print button triggers print view + onAfterPrint toast
      await assertPrintTriggersSuccessToast(
        page,
        page.locator('[data-label="print-expenses-btn"]')
      );

      // Search non-matching -> EmptyState "Clear search" resets search
      const searchInput = page.locator("#expenses-search");
      const emptySearchRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/expenses") &&
          res.url().includes("search=NoSuchExpenseXYZ999") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await searchInput.fill("NoSuchExpenseXYZ999");
      expect((await emptySearchRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/No matching expenses/i)).toBeVisible();

      const clearEmptyBtn = expensesTable.locator('[data-label="Clear search"]');
      await expect(clearEmptyBtn).toBeVisible();
      await clearEmptyBtn.click();
      await waitForAllLoadingDone(page);
      await expect(searchInput).toHaveValue("");

      // EmptyState "Add expense" action button when list is empty (stubbed empty list)
      await page.route("**/api/expenses*", async (route) => {
        if (route.request().method() === "GET") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify([]),
          });
        }
        return route.continue();
      });
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/No expenses recorded/i)).toBeVisible();
      const emptyAddBtn = expensesTable.locator('[data-label="Add expense"]');
      await expect(emptyAddBtn).toBeVisible();
      await emptyAddBtn.click();
      await expect(dialog).toBeVisible();
      await dialog.locator('[data-label="dialog-close"]').click();
      await expect(dialog).not.toBeVisible();
      await page.unroute("**/api/expenses*").catch(() => {});

      // Error state & Retry recovery
      let failExpenses = true;
      await page.route("**/api/expenses*", async (route) => {
        if (failExpenses && route.request().method() === "GET") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated expenses outage" }),
          });
        }
        return route.continue();
      });

      const failedExpRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/expenses") &&
          res.request().method() === "GET" &&
          res.status() === 500,
        { timeout: 20_000 }
      );
      await page.reload({ waitUntil: "domcontentloaded" });
      await failedExpRes;
      await waitForAllLoadingDone(page);

      const retryBtn = expensesTable.getByRole("button", { name: /^Retry$/i });
      await expect(retryBtn).toBeVisible();

      failExpenses = false;
      const recoveredExpRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/expenses") &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      await recoveredExpRes;
      await waitForAllLoadingDone(page);
      await expect(retryBtn).toHaveCount(0);

      diag.assertClean();
    } finally {
      await page.unroute("**/api/expenses*").catch(() => {});
      diag.dispose();
    }
  });

  test("6b. /financials/expenses (Expenses): Create, Department Filter, Search, Sort, Edit, Delete Cancel & Confirm", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const marker = `SLICEG-EXP-${stamp}`;
    let createdExpenseId = null;
    let apiHeaders = {};

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/financials/expenses");
      await waitForAllLoadingDone(page);
      apiHeaders = await getAuthHeaders(page);

      const expensesTable = page.locator('[data-label="expenses-table"]');
      const dialog = page.locator('[data-label="expense-form-dialog"]');

      // 1. Create Expense via UI
      await page.locator('[data-label="add-expense-btn"]').click();
      await expect(dialog).toBeVisible();

      await page.locator('[data-label="expense-total-input"]').fill("2450");
      await page.locator('[data-label="expense-type-input"]').fill("SliceG Supplies");
      await page.locator('[data-label="expense-date"]').fill("2026-12-16");

      const deptSelect = page.locator('[data-label="expense-department"]');
      const firstDeptVal = await deptSelect.evaluate((el) => {
        const opt = Array.from(el.options).find((o) => o.value);
        return opt?.value || "";
      });
      if (firstDeptVal) {
        await deptSelect.selectOption(firstDeptVal);
      }

      await page.locator('[data-label="expense-description-input"]').fill(marker);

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
      await expect(
        page
          .locator('[data-label="niro-toast"][data-toast-type="success"]')
          .filter({ hasText: /Expense added successfully/i })
          .first()
      ).toBeVisible({ timeout: 10_000 });
      await dismissAllToastsUI(page);
      await expect(expensesTable.locator("tbody tr", { hasText: marker })).toBeVisible();

      // 2. Department filter switching (all -> department -> school_wide -> all)
      const deptFilter = page.locator('[data-label="expenses-department-filter"]');
      if (firstDeptVal) {
        await deptFilter.selectOption(firstDeptVal);
        await waitForAllLoadingDone(page);
        await expect(expensesTable.locator("tbody tr", { hasText: marker })).toBeVisible();

        await deptFilter.selectOption("school_wide");
        await waitForAllLoadingDone(page);
        await expect(expensesTable.locator("tbody tr", { hasText: marker })).toHaveCount(0);

        await deptFilter.selectOption("all");
        await waitForAllLoadingDone(page);
        await expect(expensesTable.locator("tbody tr", { hasText: marker })).toBeVisible();
      }

      // 3. Search & clear-search + Date sort header
      const searchInput = page.locator("#expenses-search");
      const searchResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/expenses") &&
          res.url().includes(`search=${marker}`) &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await searchInput.fill(marker);
      expect((await searchResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(expensesTable.locator("tbody tr", { hasText: marker })).toBeVisible();

      await expensesTable.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);
      await expect(searchInput).toHaveValue("");

      const dateSortBtn = expensesTable.locator('thead th[data-label="Date"] button');
      const sortAscRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/expenses") &&
          res.url().includes("sortBy=date") &&
          res.url().includes("sortDirection=asc") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await dateSortBtn.click();
      expect((await sortAscRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const sortDescRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/expenses") &&
          res.url().includes("sortBy=date") &&
          res.url().includes("sortDirection=desc") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await dateSortBtn.click();
      expect((await sortDescRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // 4. Edit Expense (pre-populated values -> PUT /expenses/{id})
      await page.locator(`[data-label="edit-expense-${createdExpenseId}"]`).click();
      await expect(dialog).toBeVisible();
      await expect(page.locator('[data-label="expense-description-input"]')).toHaveValue(marker);

      const editedMarker = `${marker}-UPD`;
      await page.locator('[data-label="expense-total-input"]').fill("2990");
      await page.locator('[data-label="expense-description-input"]').fill(editedMarker);

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="expense-form-submit-btn"]'),
        urlPattern: new RegExp(`/api/expenses/${createdExpenseId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(dialog).not.toBeVisible();
      await expect(
        page
          .locator('[data-label="niro-toast"][data-toast-type="success"]')
          .filter({ hasText: /Expense updated successfully/i })
          .first()
      ).toBeVisible({ timeout: 10_000 });
      await dismissAllToastsUI(page);
      await expect(expensesTable.locator("tbody tr", { hasText: editedMarker })).toBeVisible();

      // 5. Delete Expense: Cancel aborts, Confirm deletes
      const deleteBtn = page.locator(`[data-label="delete-expense-${createdExpenseId}"]`);
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');

      await deleteBtn.click();
      await expect(alertDialog).toBeVisible();
      await page.locator('[data-label="niro-alert-cancel"]').click();
      await expect(alertDialog).not.toBeVisible();
      await expect(expensesTable.locator("tbody tr", { hasText: editedMarker })).toBeVisible();

      await deleteBtn.click();
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/expenses/${createdExpenseId}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      await expect(alertDialog).not.toBeVisible();
      await expect(expensesTable.locator("tbody tr", { hasText: editedMarker })).toHaveCount(0);
      await expect(
        page
          .locator('[data-label="niro-toast"][data-toast-type="success"]')
          .filter({ hasText: /Expense deleted successfully/i })
          .first()
      ).toBeVisible({ timeout: 10_000 });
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

  test("7. Cross-Actor RBAC (employee & coordinator) and EN/AR + Light/Dark + Desktop/Mobile matrix across all 6 Slice G routes", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [403] });

    try {
      // A. Employee with financials/statistics permission visits all 6 Slice G routes cleanly
      await loginViaUI(page, ACTORS.employee);
      for (const routePath of SLICE_G_ROUTES) {
        await page.goto(routePath);
        await waitForAllLoadingDone(page);
        await expect(page).toHaveURL(new RegExp(`${routePath}$`));
        await assertNoVisualOverflow(page);
      }

      // B. Coordinator (lacks financials/statistics) has links hidden and gets 403 on financial stats API
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.coordinator);
      const sidebar = page.locator('aside[aria-label="Sidebar navigation"]');
      await expect(sidebar).toBeVisible();
      await expect(sidebar.locator('a[href="/financials"]')).toHaveCount(0);
      await expect(sidebar.locator('a[href="/stats"]')).toHaveCount(0);

      const coordHeaders = await getAuthHeaders(page);
      for (const endpoint of ["/statistics/overview", "/statistics/employees/financials"]) {
        const res = await request.get(`${API_URL}${endpoint}`, { headers: coordHeaders });
        expect(res.status()).toBe(403);
      }

      // C. school1Admin 4-mode matrix (EN/Light 1440x900, AR/Dark 1440x900, AR/Dark 390x844) on all 6 Slice G routes
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.school1Admin);

      for (const routePath of SLICE_G_ROUTES) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(routePath);
        await waitForAllLoadingDone(page);
        await setLocaleAndTheme(page, { lang: "en", theme: "light" });
        await assertNoVisualOverflow(page);

        await setLocaleAndTheme(page, { lang: "ar", theme: "dark" });
        await assertNoVisualOverflow(page);

        await page.setViewportSize({ width: 390, height: 844 });
        await waitForAllLoadingDone(page);
        await assertNoVisualOverflow(page);

        await setLocaleAndTheme(page, { lang: "en", theme: "light" });
        await page.setViewportSize({ width: 1440, height: 900 });
      }

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
