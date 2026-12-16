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

const TINY_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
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
        // ignore non-JSON frames
      }
    });
  });
}

async function selectFirstDropdownOption(page, baseLabel) {
  await page.locator(`[data-label="${baseLabel}-trigger"]`).click();
  const menu = page.locator(`[data-label="${baseLabel}-menu"]`);
  await expect(menu).toBeVisible();
  const option = menu.locator('button[role="option"]').first();
  await expect(option).toBeVisible();
  await option.click();
}

async function closeActiveDialog(page) {
  const closeBtn = page.locator('[role="dialog"] [data-label="dialog-close"]').last();
  if (await closeBtn.isVisible().catch(() => false)) {
    await closeBtn.click();
  }
  await waitForAllLoadingDone(page);
}

async function getAuthHeaders(page) {
  const token = await page.evaluate(() => window.localStorage.getItem("token"));
  const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
  const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
  return {
    Authorization: `Bearer ${token}`,
    ...(schoolId ? { "X-School-Id": schoolId } : {}),
    ...(deptId ? { "X-Department-Id": deptId } : {}),
    Accept: "application/json",
  };
}

test.describe("Slice C: Dashboards, News/Posts, Settings, Profile & Inbox", () => {
  test.beforeEach(async ({ page }) => {
    await stubReverbWebSocket(page);
  });

  test("1. /dashboard (SuperAdmin Global Hub & Admin School View read-only controls, KPIs, Cash Flow tabs & 13 Quick Modules)", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await expect(page).toHaveURL(/\/dashboard/);
      await waitForAllLoadingDone(page);

      // Mode SegmentedTabs (admin only)
      const globalTab = page.locator('[data-label="dashboard-mode-global"]');
      const schoolTab = page.locator('[data-label="dashboard-mode-school"]');
      await expect(globalTab).toBeVisible();
      await expect(globalTab).toHaveAttribute("aria-selected", "true");
      await expect(schoolTab).toBeVisible();

      // Refresh Global Overview button
      const refreshOverviewPromise = page.waitForResponse(
        (res) => res.url().includes("/api/saas/global-overview") && res.request().method() === "GET"
      );
      await page.locator('[data-label="refresh-global-overview-btn"]').click();
      const refreshRes = await refreshOverviewPromise;
      expect(refreshRes.status()).toBe(200);
      const overviewData = await refreshRes.json();
      await waitForAllLoadingDone(page);

      // Export All Schools CSV button
      const csvExportPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/saas/global-overview/export") && res.request().method() === "GET"
      );
      await page.locator('[data-label="export-all-schools-csv-btn"]').click();
      expect((await csvExportPromise).status()).toBe(200);

      // Global Hub -> Platform ERP link
      const platformErpLink = page.locator('[data-label="hub-open-platform-erp-link"]');
      await expect(platformErpLink).toHaveAttribute("href", "/saas/platform");
      await platformErpLink.click();
      await page.waitForURL(/\/saas\/platform/);
      await waitForAllLoadingDone(page);
      await page.goto("/dashboard");
      await waitForAllLoadingDone(page);

      // Global Schools Comparison DataTable search & clear-search
      const globalTable = page.locator('[data-label="global-schools-comparison-table"]');
      await expect(globalTable).toBeVisible();
      const globalSearch = page.locator("#global-schools-search");
      await globalSearch.fill("Atlas");
      await expect(globalTable.locator("tbody tr", { hasText: "Atlas" }).first()).toBeVisible();
      const clearGlobalSearch = globalTable.locator('[data-label="clear-search"]');
      if (await clearGlobalSearch.isVisible().catch(() => false)) {
        await clearGlobalSearch.click();
      } else {
        await globalSearch.fill("");
      }
      await expect(globalTable.locator("tbody tr").first()).toBeVisible();

      // Pending school validation link if any pending school exists
      const schools = overviewData?.schools ?? [];
      const pendingSchool = schools.find((s) => String(s.status || "").toLowerCase() === "pending");
      if (pendingSchool) {
        const validateLink = page.locator(`[data-label="hub-validate-school-${pendingSchool.id}"]`);
        await expect(validateLink).toBeVisible();
        await expect(validateLink).toHaveAttribute("href", "/saas/schools?status=pending");
      }

      // Per-row record-sub-<id> opens preselected Record Subscription dialog
      const firstSchool = schools[0];
      expect(firstSchool?.id).toBeTruthy();
      await page.locator(`[data-label="record-sub-${firstSchool.id}"]`).click();
      const subDialog = page.locator('[data-label="record-subscription-dialog"]');
      await expect(subDialog).toBeVisible();
      await expect(subDialog.locator('[data-label="subscription-school-select"]')).toHaveValue(
        String(firstSchool.id)
      );
      await subDialog.locator('[data-label="dialog-close"]').click();
      await expect(subDialog).toBeHidden();

      // Toolbar record-subscription-btn -> test validation errors + Cancel reset
      await page.locator('[data-label="record-subscription-btn"]').click();
      await expect(subDialog).toBeVisible();
      await subDialog.locator('[data-label="subscription-amount-input"]').fill("0");
      await subDialog.locator('[data-label="submit-subscription-btn"]').click();
      await expect(subDialog.locator('[role="alert"]').first()).toBeVisible();

      await subDialog.locator('[data-label="subscription-amount-input"]').fill("9500");
      await subDialog.locator('[data-label="subscription-plan-select"]').selectOption("enterprise");
      await subDialog.locator('[data-label="subscription-cycle-select"]').selectOption("yearly");
      await subDialog.locator('[data-label="subscription-discount-input"]').fill("10");
      await subDialog.locator('[data-label="subscription-method-select"]').selectOption("card");
      await subDialog.locator('[data-label="subscription-notes-input"]').fill("Temp note before cancel");
      await subDialog.getByRole("button", { name: "Cancel" }).click();
      await expect(subDialog).toBeHidden();

      // Reopen & verify form reset
      await page.locator('[data-label="record-subscription-btn"]').click();
      await expect(subDialog).toBeVisible();
      await expect(subDialog.locator('[data-label="subscription-amount-input"]')).toHaveValue("");
      await expect(subDialog.locator('[data-label="subscription-notes-input"]')).toHaveValue("");
      await subDialog.locator('[data-label="dialog-close"]').click();
      await expect(subDialog).toBeHidden();

      // Click manage-school-<id> on first school (switches to School View)
      const niroSchool =
        schools.find((s) => /niro/i.test(s.name || s.slug || "")) || firstSchool;
      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="manage-school-${niroSchool.id}"]`),
        urlPattern: new RegExp(`/api/schools/${niroSchool.id}/switch$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(schoolTab).toHaveAttribute("aria-selected", "true");
      await waitForAllLoadingDone(page);

      // Toggle back to Global & back to School tab
      await globalTab.click();
      await waitForAllLoadingDone(page);
      await expect(globalTab).toHaveAttribute("aria-selected", "true");
      await schoolTab.click();
      await waitForAllLoadingDone(page);
      await expect(schoolTab).toHaveAttribute("aria-selected", "true");

      // Admin School View (Cards + EmployeeDashboard)
      const publicPortalLink = page.locator('a[href^="/s/"]').first();
      await expect(publicPortalLink).toBeVisible();
      await expect(page.locator('a[href="/saas/schools"]').first()).toBeVisible();
      await expect(page.locator('a[href="/stats"]').first()).toBeVisible();

      // Manage Students button opens Dialog
      await page.locator('[data-label="manage-students-btn"]').click();
      await expect(page.locator('[role="dialog"]').last()).toBeVisible();
      await waitForAllLoadingDone(page);
      await closeActiveDialog(page);

      // 4 KPI cards open full-size Dialogs
      for (const kpiLabel of [
        "Active Students",
        "Financial Balance",
        "Cohorts & Faculty",
        "School Accounts",
      ]) {
        await page.locator(`[data-label="${kpiLabel}"]`).click();
        await expect(page.locator('[role="dialog"]').last()).toBeVisible();
        await waitForAllLoadingDone(page);
        await closeActiveDialog(page);
      }

      // Cash Flow SegmentedTabs (day / week / month)
      for (const rangeId of ["day", "month", "week"]) {
        const overviewPromise = page.waitForResponse(
          (res) =>
            res.url().includes("/api/statistics/overview") &&
            res.url().includes(`grouping=${rangeId}`) &&
            res.request().method() === "GET"
        );
        await page.locator(`[data-label="${rangeId}"]`).click();
        expect((await overviewPromise).status()).toBe(200);
        await waitForAllLoadingDone(page);
        await expect(page.locator(`[data-label="${rangeId}"]`)).toHaveAttribute(
          "aria-selected",
          "true"
        );
      }

      // All 13 Quick Module launcher buttons
      const quickModuleKeys = [
        "library",
        "students",
        "sessions",
        "attendance",
        "teachers",
        "groups",
        "dawarats",
        "levels",
        "financials",
        "users",
        "parents",
        "Exams",
        "news",
      ];
      for (const modKey of quickModuleKeys) {
        const modBtn = page.locator(`[data-label="quick-module-${modKey}"]`);
        await expect(modBtn).toBeVisible();
        await modBtn.click();
        await expect(page.locator('[role="dialog"]').last()).toBeVisible();
        await waitForAllLoadingDone(page);
        await closeActiveDialog(page);
      }

      await assertNoVisualOverflow(page);
      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("2. /dashboard (SuperAdmin Record Subscription payment mutation)", async ({ page }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="record-subscription-btn"]').click();
      const subDialog = page.locator('[data-label="record-subscription-dialog"]');
      await expect(subDialog).toBeVisible();

      const schoolSelect = subDialog.locator('[data-label="subscription-school-select"]');
      const firstSchoolVal = await schoolSelect.evaluate((el) => {
        const opts = Array.from(el.options).filter((o) => o.value);
        return opts[0]?.value || "";
      });
      expect(firstSchoolVal).toBeTruthy();
      await schoolSelect.selectOption(firstSchoolVal);
      await subDialog.locator('[data-label="subscription-amount-input"]').fill("15000");
      await subDialog.locator('[data-label="subscription-plan-select"]').selectOption("pro");
      await subDialog.locator('[data-label="subscription-cycle-select"]').selectOption("monthly");
      await subDialog.locator('[data-label="subscription-discount-input"]').fill("0");
      await subDialog.locator('[data-label="subscription-method-select"]').selectOption("bank_transfer");
      await subDialog
        .locator('[data-label="subscription-notes-input"]')
        .fill("E2E Slice C subscription verification");

      const reloadOverviewPromise = page.waitForResponse(
        (res) => res.url().includes("/api/saas/global-overview") && res.request().method() === "GET"
      );
      await submitAndAwaitResponse(page, {
        button: subDialog.locator('[data-label="submit-subscription-btn"]'),
        urlPattern: /\/api\/saas\/subscriptions\/record$/,
        method: "POST",
        expectedStatus: 201,
      });
      expect((await reloadOverviewPromise).status()).toBe(200);
      await expect(subDialog).toBeHidden();
      await waitForAllLoadingDone(page);

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("3. /dashboard (Employee Front Desk read-only: Students DataTable, Detail panel, Group filter, CardGroups minimal & Calendar)", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.employee);
      await expect(page).toHaveURL(/\/dashboard/);
      await waitForAllLoadingDone(page);

      // Search students
      const studentsSearch = page.locator("#employee-students-search");
      await expect(studentsSearch).toBeVisible();
      const linaSearchPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/users") &&
          res.url().includes("search=Lina") &&
          res.request().method() === "GET"
      );
      await studentsSearch.fill("Lina");
      expect((await linaSearchPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Click Lina row -> loads student detail panel
      const linaRow = page.locator("tbody tr", { hasText: "Lina" }).first();
      await expect(linaRow).toBeVisible();
      const detailPromise = page.waitForResponse(
        (res) => /\/api\/users\/[^/?]+/.test(res.url()) && res.request().method() === "GET"
      );
      await linaRow.click();
      expect((await detailPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Print student summary button visible in detail panel
      await expect(page.locator('button[aria-label="Print student summary"]')).toBeVisible();

      // Wallet Deposit / Withdraw dialogs open & close cleanly (read-only check)
      await page.locator('[data-label="wallet-deposit-btn"]').click();
      await expect(page.locator('[data-label="wallet-amount-input"]')).toBeVisible();
      await expect(page.locator('[data-label="wallet-date-input"]')).toBeVisible();
      await closeActiveDialog(page);

      await page.locator('[data-label="wallet-withdraw-btn"]').click();
      await expect(page.locator('[data-label="wallet-amount-input"]')).toBeVisible();
      await closeActiveDialog(page);

      // Click enrolled group row to filter checkouts, then Clear Group Filter
      const studentGroupsTable = page
        .locator("div.border-t")
        .filter({ hasText: "Groups" })
        .locator("table")
        .first();
      const firstEnrolledGroupRow = studentGroupsTable.locator("tbody tr[data-row-key]").first();
      if (await firstEnrolledGroupRow.isVisible().catch(() => false)) {
        await firstEnrolledGroupRow.click();
        await waitForAllLoadingDone(page);
        const clearFilterBtn = page.locator('[data-label="clear-group-filter-btn"]');
        await expect(clearFilterBtn).toBeVisible();
        await clearFilterBtn.click();
        await waitForAllLoadingDone(page);
        await expect(clearFilterBtn).toBeHidden();
      }

      // Clear student search, change rows per page, sort Name column, paginate
      await studentsSearch.fill("");
      await waitForAllLoadingDone(page);

      const perPageSelect = page.locator("#employee-students-per-page");
      const perPage10Promise = page.waitForResponse(
        (res) => res.url().includes("/api/users") && res.request().method() === "GET"
      );
      await perPageSelect.selectOption("10");
      expect((await perPage10Promise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await perPageSelect.selectOption("5");
      await waitForAllLoadingDone(page);

      // Sort by Name
      const studentsTableCard = page.locator('[data-label="Students"]').first();
      const sortNameBtn = studentsTableCard.locator('th[data-label="Name"] button');
      const sortPromise = page.waitForResponse(
        (res) => res.url().includes("/api/users") && res.request().method() === "GET"
      );
      await sortNameBtn.click();
      expect((await sortPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Pagination Next / Previous if multiple pages exist
      const nextBtn = studentsTableCard.getByRole("button", { name: "Next", exact: true });
      if ((await nextBtn.isVisible().catch(() => false)) && (await nextBtn.isEnabled().catch(() => false))) {
        await nextBtn.click();
        await waitForAllLoadingDone(page);
        const prevBtn = studentsTableCard.getByRole("button", { name: "Previous", exact: true });
        await expect(prevBtn).toBeEnabled();
        await prevBtn.click();
        await waitForAllLoadingDone(page);
      }

      // Embedded CardGroups minimal table: search, sort, info/edit/delete (cancel delete)
      const groupsTable = page.locator('[data-label="groups-table"]');
      await expect(groupsTable).toBeVisible();
      const groupsSearch = page.locator("#groups-search-minimal");
      await expect(groupsSearch).toBeVisible();
      await groupsSearch.fill("Math");
      await waitForAllLoadingDone(page);
      await groupsSearch.fill("");
      await waitForAllLoadingDone(page);

      const groupSortBtn = groupsTable.locator("thead th button").first();
      if (await groupSortBtn.isVisible().catch(() => false)) {
        await groupSortBtn.click();
        await waitForAllLoadingDone(page);
      }

      const infoGroupBtn = groupsTable.locator('[data-label^="info-group-"]').first();
      if (await infoGroupBtn.isVisible().catch(() => false)) {
        await infoGroupBtn.click();
        await expect(page.locator('[data-label="group-info-dialog"]')).toBeVisible();
        await waitForAllLoadingDone(page);
        await closeActiveDialog(page);
      }

      const editGroupBtn = groupsTable.locator('[data-label^="edit-group-"]').first();
      if (await editGroupBtn.isVisible().catch(() => false)) {
        await editGroupBtn.click();
        await expect(page.locator('[data-label="group-form-dialog"]')).toBeVisible();
        await waitForAllLoadingDone(page);
        await closeActiveDialog(page);
      }

      const deleteGroupBtn = groupsTable.locator('[data-label^="delete-group-"]').first();
      if (await deleteGroupBtn.isVisible().catch(() => false)) {
        await deleteGroupBtn.click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await alertDialog.locator('[data-label="niro-alert-cancel"]').click();
        await expect(alertDialog).toBeHidden();
      }

      // react-calendar date selection
      const calendarTile = page.locator(".niro-calendar button.react-calendar__tile").nth(10);
      await expect(calendarTile).toBeVisible();
      await calendarTile.click();

      await assertNoVisualOverflow(page);
      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("4. /dashboard (Employee Front Desk mutations: StudentForm, WalletReceipt, Fees, GroupRegister & Checkouts)", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const firstName = `DeskE2E${stamp}`;
    const lastName = "Benali";
    let createdStudentId = null;
    let createdUserId = null;
    let headers = {};

    try {
      await loginViaUI(page, ACTORS.employee);
      await waitForAllLoadingDone(page);
      headers = await getAuthHeaders(page);

      // 1. Register Student via StudentForm modal
      await page.locator('[data-label="register-student-btn"]').click();
      const studentModal = page.locator('[role="dialog"]').last();
      await expect(studentModal).toBeVisible();

      await page.locator('[data-label="student-lastname-input"]').fill(lastName);
      await page.locator('[data-label="student-firstname-input"]').fill(firstName);
      await page.locator('[data-label="student-birthplace-input"]').fill("Algiers");
      await page.locator('[data-label="student-address-input"]').fill("Hydra 12");
      await page.locator('[data-label="student-birthdate-input"]').fill("2008-04-15");
      await page.locator('[data-label="student-gender-select"]').selectOption("female");
      await page.locator('[data-label="student-generate-email-btn"]').click();
      await expect(page.locator('[data-label="student-email-input"]')).toHaveValue(/@niro\.edu$/);
      await selectFirstDropdownOption(page, "student-level");

      // Add & remove phone number
      await page.locator('[data-label="student-add-phone-btn"]').click();
      await expect(page.locator('[data-label="student-phone-2"]')).toBeVisible();
      await page.locator('[data-label="student-remove-phone-2"]').click();
      await expect(page.locator('[data-label="student-phone-2"]')).toHaveCount(0);
      await page.locator('[data-label="student-phone-1"]').fill("0555998877");

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="student-save"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdJson = await createRes.json();
      createdStudentId = createdJson?.id ?? createdJson?.student?.id;
      createdUserId = createdJson?.user_id ?? createdJson?.user?.id;
      expect(createdStudentId).toBeTruthy();
      expect(createdUserId).toBeTruthy();
      await waitForAllLoadingDone(page);

      // Activate synthetic student via API so group enrollment is allowed
      const actRes = await request.post(`${API_URL}/students/${createdStudentId}/activate`, {
        headers,
      });
      expect(actRes.status()).toBe(200);

      // 2. Search and select our synthetic student
      await page.locator("#employee-students-search").fill(firstName);
      await waitForAllLoadingDone(page);
      const row = page.locator("tbody tr", { hasText: firstName }).first();
      await expect(row).toBeVisible();
      const userDetailPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/users/${createdUserId}`) && res.request().method() === "GET"
      );
      await row.click();
      expect((await userDetailPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // 3. WalletReceipt Deposit (+500) & Withdraw (-500)
      await page.locator('[data-label="wallet-deposit-btn"]').click();
      const walletDialog = page.locator('[role="dialog"]').last();
      await expect(walletDialog).toBeVisible();
      await walletDialog.locator("#wallet-amount").fill("500");
      await submitAndAwaitResponse(page, {
        button: walletDialog.getByRole("button", { name: /Deposit/i }),
        urlPattern: /\/api\/wallet\/add$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await closeActiveDialog(page);

      await page.locator('[data-label="wallet-withdraw-btn"]').click();
      const withdrawDialog = page.locator('[role="dialog"]').last();
      await expect(withdrawDialog).toBeVisible();
      await withdrawDialog.locator("#wallet-amount").fill("500");
      await submitAndAwaitResponse(page, {
        button: withdrawDialog.getByRole("button", { name: /Withdraw/i }),
        urlPattern: /\/api\/wallet\/add$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await closeActiveDialog(page);

      // 4. Pay Inscription Fee button -> Fees Dialog (test Cancel, then Pay)
      const payFeeBtn = page.locator('button[aria-label="Pay the inscription fee"]');
      await expect(payFeeBtn).toBeVisible();
      await payFeeBtn.click();
      const feeDialog = page.locator('[role="dialog"]').last();
      await expect(feeDialog).toBeVisible();
      await expect(feeDialog.locator("#fee-amount")).toBeVisible();
      await expect(feeDialog.locator("#fee-date")).toBeVisible();
      await expect(feeDialog.locator("#fee-type")).toBeVisible();
      await feeDialog.getByRole("button", { name: /Cancel/i }).click();
      await expect(feeDialog).toBeHidden();

      await payFeeBtn.click();
      await expect(feeDialog).toBeVisible();
      await feeDialog.locator("#fee-amount").fill("500");
      await submitAndAwaitResponse(page, {
        button: feeDialog.getByRole("button", { name: "Pay", exact: true }),
        urlPattern: /\/api\/inscription_fees\/pay$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await closeActiveDialog(page);

      // 5. Register Group button -> InfoStudent Dialog -> GroupRegister
      await page.locator('[data-label="register-group-btn"]').click();
      const infoDialog = page.locator('[role="dialog"]').last();
      await expect(infoDialog).toBeVisible();
      await waitForAllLoadingDone(page);

      const firstGroupCheckbox = infoDialog
        .locator('[data-label^="group-register-checkbox-"]')
        .first();
      await expect(firstGroupCheckbox).toBeVisible();
      await firstGroupCheckbox.check();
      await submitAndAwaitResponse(page, {
        button: infoDialog.locator('[data-label="group-register-submit-btn"]'),
        urlPattern: new RegExp(`/api/students/${createdStudentId}/groups$`),
        method: "POST",
        expectedStatus: [200, 201],
      });
      await waitForAllLoadingDone(page);
      await closeActiveDialog(page);

      // 6. Checkouts: auto-checkout toggle, wallet deposit dialog (quick amounts, method pills, notes, auto-settle), checkbox + stepper + Pay + Done
      const autoToggle = page.locator('[data-label="checkouts-auto-checkout-toggle"]');
      await expect(autoToggle).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: autoToggle,
        urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
        method: "PUT",
        expectedStatus: 200,
      });
      // Toggle back
      await submitAndAwaitResponse(page, {
        button: autoToggle,
        urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
        method: "PUT",
        expectedStatus: 200,
      });

      // Open Checkouts Wallet Deposit dialog
      await page.locator('[data-label="checkouts-wallet-deposit"]').click();
      const depDialog = page.locator('[data-label="checkouts-wallet-deposit-dialog"]');
      await expect(depDialog).toBeVisible();
      await depDialog.getByRole("button", { name: /1,000|1000/ }).first().click();
      await expect(depDialog.locator('[data-label="wallet-deposit-amount"]')).toHaveValue("1000");
      await depDialog.getByRole("button", { name: /bank transfer/i }).click();
      await depDialog.locator('[data-label="wallet-deposit-notes"]').fill("E2E desk deposit");
      const autoSettleCb = depDialog.locator('[data-label="wallet-deposit-auto-settle"]');
      if (await autoSettleCb.isChecked()) {
        await autoSettleCb.uncheck();
      }
      await submitAndAwaitResponse(page, {
        button: depDialog.locator('[data-label="wallet-deposit-submit"]'),
        urlPattern: /\/api\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(depDialog).toBeHidden();
      await waitForAllLoadingDone(page);

      // Select checkout or session checkbox, adjust stepper, click Pay, and click Done
      const checkoutCb = page.locator('[data-label^="checkout-select-"]').first();
      const sessionCb = page.locator('[data-label^="checkout-session-select-"]').first();
      if (await checkoutCb.isVisible().catch(() => false)) {
        await checkoutCb.check();
        const plusBtn = page.locator('[data-label^="checkout-discount-"][data-label$="-plus"]').first();
        const minusBtn = page.locator('[data-label^="checkout-discount-"][data-label$="-minus"]').first();
        if (await plusBtn.isEnabled().catch(() => false)) {
          await plusBtn.click();
          if (await minusBtn.isEnabled().catch(() => false)) {
            await minusBtn.click();
          }
        }
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="checkouts-pay-btn"]'),
          urlPattern: /\/api\/checkouts\/pay$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        await expect(page.locator('[data-label="checkouts-print-btn"]')).toBeVisible();
        await page.locator('[data-label="checkouts-done-btn"]').click();
        await waitForAllLoadingDone(page);
      } else if (await sessionCb.isVisible().catch(() => false)) {
        await sessionCb.check();
        const minusBtn = page.locator('[data-label^="checkout-session-minus-"]').first();
        const plusBtn = page.locator('[data-label^="checkout-session-plus-"]').first();
        if (await minusBtn.isEnabled().catch(() => false)) {
          await minusBtn.click();
          if (await plusBtn.isEnabled().catch(() => false)) {
            await plusBtn.click();
          }
        }
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="checkouts-pay-btn"]'),
          urlPattern: new RegExp(`/api/checkouts/pay_by_sessions/${createdStudentId}$`),
          method: "POST",
          expectedStatus: [200, 201],
        });
        await expect(page.locator('[data-label="checkouts-print-btn"]')).toBeVisible();
        await page.locator('[data-label="checkouts-done-btn"]').click();
        await waitForAllLoadingDone(page);
      }

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      if (createdUserId && headers.Authorization) {
        await request.delete(`${API_URL}/users/${createdUserId}`, { headers }).catch(() => {});
      }
      diag.dispose();
    }
  });

  test("5. /dashboard (Student, Teacher & Parent sub-views: ProgramCalendar, User card/chart/form, Teacher payouts & Parent oversight)", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });
    try {
      // --- A. Student1 Dashboard (with ProgramCalendar error Retry check) ---
      await loginViaUI(page, ACTORS.student1);
      await expect(page).toHaveURL(/\/dashboard/);

      let failSessionsOnce = true;
      await page.route(/\/api\/sessions(\?.*)?$/, (route) => {
        if (failSessionsOnce && route.request().method() === "GET") {
          failSessionsOnce = false;
          return route.fulfill({ status: 500, json: { message: "Simulated sessions error" } });
        }
        return route.continue();
      });
      const sessions500Promise = page
        .waitForResponse(
          (res) =>
            /\/api\/sessions(\?.*)?$/.test(res.url()) &&
            res.request().method() === "GET" &&
            res.status() === 500,
          { timeout: 20_000 }
        )
        .catch(() => null);
      await page.reload({ waitUntil: "domcontentloaded" });
      await sessions500Promise;
      for (let i = 0; i < 3; i += 1) {
        const alertBtn = page.locator('[data-label="niro-alert-confirm"]').first();
        if (
          await alertBtn
            .waitFor({ state: "visible", timeout: i === 0 ? 5000 : 500 })
            .then(() => true)
            .catch(() => false)
        ) {
          await alertBtn.click();
          await alertBtn.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
        } else {
          break;
        }
      }
      await waitForAllLoadingDone(page);

      const calRetryBtn = page.getByRole("button", { name: "Retry" }).first();
      if (await calRetryBtn.isVisible().catch(() => false)) {
        await calRetryBtn.click();
        await waitForAllLoadingDone(page);
      }
      await page.unroute(/\/api\/sessions(\?.*)?$/);

      // ProgramCalendar toolbar buttons
      const fcRoot = page.locator(".fc");
      await expect(fcRoot).toBeVisible({ timeout: 15_000 });
      for (const btnSelector of [
        ".fc-prev-button",
        ".fc-next-button",
        ".fc-today-button",
        ".fc-resourceTimeline-button",
        ".fc-timeGridWeek-button",
        ".fc-listWeek-button",
        ".fc-timeLineWeek-button",
      ]) {
        const btn = fcRoot.locator(btnSelector);
        if (
          (await btn.isVisible().catch(() => false)) &&
          (await btn.isEnabled().catch(() => false))
        ) {
          await btn.click();
        }
      }

      // User profile card checks: avatar input present, Print user profile hidden (userId prop passed)
      await expect(page.locator('input[type="file"][aria-label="Upload profile picture"]')).toHaveCount(
        1
      );
      await expect(page.locator('button[aria-label="Print user profile"]')).toHaveCount(0);

      // Transactions chart: Switch to line/bar + Period + Grouping SegmentedTabs
      const switchChartBtn = page.getByRole("button", { name: /Switch to (line|bar) chart/i });
      await expect(switchChartBtn).toBeVisible();
      await switchChartBtn.click();
      await expect(page.getByRole("button", { name: /Switch to bar chart/i })).toBeVisible();
      await page.getByRole("button", { name: /Switch to bar chart/i }).click();

      for (const tabLabel of ["Past hour", "Past day", "Last week", "Past 10 days", "Last month", "All time"]) {
        await page.getByRole("tab", { name: tabLabel, exact: true }).click();
      }
      for (const grpLabel of ["Hourly", "Daily", "Weekly", "Monthly", "Individual"]) {
        await page.getByRole("tab", { name: grpLabel, exact: true }).click();
      }

      // General Info form validation check
      const firstInput = page.locator("#user-edit-firstname");
      const origFirst = await firstInput.inputValue();
      await firstInput.fill("");
      await page.locator('[data-label="user-edit-submit-btn"]').click();
      await expect(page.locator('p[role="alert"]').first()).toBeVisible();
      await firstInput.fill(origFirst);

      // Student enrolled groups row filter + Show all checkouts
      const studentGroupRow = page
        .locator('[data-label="Groups"] tbody tr[data-row-key]')
        .first();
      if (await studentGroupRow.isVisible().catch(() => false)) {
        await studentGroupRow.click();
        const showAllBtn = page.getByRole("button", { name: "Show all checkouts" });
        await expect(showAllBtn).toBeVisible();
        await showAllBtn.click();
        await expect(showAllBtn).toBeHidden();
      }
      await expect(page.locator('[data-label="Receipts"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      // --- B. Teacher1 Dashboard ---
      await page.evaluate(() => window.localStorage.clear());
      await loginViaUI(page, ACTORS.teacher1);
      await waitForAllLoadingDone(page);

      // Month prev / next
      const prevMonthBtn = page.locator('button[aria-label="Previous month"]');
      const nextMonthBtn = page.locator('button[aria-label="Next month"]');
      await expect(prevMonthBtn).toBeVisible();
      await prevMonthBtn.click();
      await waitForAllLoadingDone(page);
      await nextMonthBtn.click();
      await waitForAllLoadingDone(page);

      // Select group row to load Students table
      const teacherGroupRow = page
        .locator('[data-label="Groups"] tbody tr[data-row-key]')
        .first();
      if (await teacherGroupRow.isVisible().catch(() => false)) {
        await teacherGroupRow.click();
        await waitForAllLoadingDone(page);
      }

      // Generate Monthly Salary CSV (if teacher has groups)
      const genCsvBtn = page.locator('[data-label="generate-monthly-salary-csv"]');
      if (await genCsvBtn.isEnabled().catch(() => false)) {
        const dlPromise = page.waitForEvent("download", { timeout: 10_000 }).catch(() => null);
        await genCsvBtn.click();
        await dlPromise;
      }

      // Traced Payouts section & SegmentedTabs + Export CSV
      await expect(page.locator('[data-label="teacher-payouts-section"]')).toBeVisible();
      await page.locator('[data-label="payout-scope-month"]').click();
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="payout-scope-all"]').click();
      await waitForAllLoadingDone(page);

      const exportPayoutPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET"
      );
      await page.locator('[data-label="export-teacher-payouts-csv"]').click();
      expect((await exportPayoutPromise).status()).toBe(200);

      // Persist General Info edit & restore (only in non-prod-safe mode)
      if (!IS_PROD_SAFE) {
        const addrInput = page.locator("#user-edit-address");
        const origAddr = await addrInput.inputValue();
        await addrInput.fill("Hydra E2E Updated");
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="user-edit-submit-btn"]'),
          urlPattern: /\/api\/users\/[^/]+$/,
          method: "PUT",
          expectedStatus: 200,
        });
        await addrInput.fill(origAddr || "Algiers");
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="user-edit-submit-btn"]'),
          urlPattern: /\/api\/users\/[^/]+$/,
          method: "PUT",
          expectedStatus: 200,
        });
      }

      // --- C. Parent1 Dashboard ---
      await page.evaluate(() => window.localStorage.clear());
      await loginViaUI(page, ACTORS.parent1);
      await waitForAllLoadingDone(page);

      const childSearch = page.getByPlaceholder("Search students...");
      await expect(childSearch).toBeVisible();
      await childSearch.fill("Lina");
      await childSearch.fill("");

      const collapseBtn = page.locator('button[aria-label="Collapse students"]');
      await expect(collapseBtn).toBeVisible();
      await collapseBtn.click();
      const expandBtn = page.locator('button[aria-label="Expand students"]');
      await expect(expandBtn).toBeVisible();
      await expandBtn.click();

      await assertNoVisualOverflow(page);
      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("6. /news and /posts/:id (read-only navigation, error retry, not-found, and PostForm CRUD + photo lightbox)", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [404, 500] });
    let createdPostId = null;
    let headers = {};

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      headers = await getAuthHeaders(page);

      // 1. /news error state + Retry button
      let shouldFail = true;
      await page.route(/\/api\/posts(\?.*)?$/, (route) => {
        if (shouldFail && route.request().method() === "GET") {
          return route.fulfill({ status: 500, json: { message: "Simulated posts error" } });
        }
        return route.continue();
      });
      await page.goto("/news");
      await waitForAllLoadingDone(page);
      await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
      shouldFail = false;
      await page.getByRole("button", { name: "Retry" }).click();
      await waitForAllLoadingDone(page);
      await page.unroute(/\/api\/posts(\?.*)?$/);

      // Click first existing post Read More -> /posts/:id -> Back to News
      const firstReadMore = page.locator('[data-label^="read-more-post-"]').first();
      if (await firstReadMore.isVisible().catch(() => false)) {
        await firstReadMore.click();
        await page.waitForURL(/\/posts\/[^/]+$/);
        await waitForAllLoadingDone(page);
        await assertNoVisualOverflow(page);
        await page.locator('[data-label="back-to-news-btn"]').click();
        await page.waitForURL(/\/news$/);
        await waitForAllLoadingDone(page);
      }

      // 2. /posts/:id error Retry + non-existent post
      await page.goto("/posts/00000000-0000-0000-0000-000000000000");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="back-to-news-btn"]')).toBeVisible();
      await page.locator('[data-label="back-to-news-btn"]').click();
      await page.waitForURL(/\/news$/);
      await waitForAllLoadingDone(page);

      if (!IS_PROD_SAFE) {
        // 3. Create post with 2 photos via PostForm (with validation + cancel test)
        await page.locator('[data-label="create-post-btn"]').click();
        const postDialog = page.locator('[role="dialog"]').last();
        await expect(postDialog).toBeVisible();

        // Validation on empty submit
        await postDialog.locator('[data-label="post-submit-btn"]').click();
        await expect(postDialog.locator('p[role="alert"]').first()).toBeVisible();

        // Cancel closes dialog
        await postDialog.locator('[data-label="post-cancel-btn"]').click();
        await expect(postDialog).toBeHidden();

        // Reopen and publish with 2 images (upload 3, remove 1)
        const stamp = Date.now().toString().slice(-6);
        const postTitle = `E2E Slice C News ${stamp}`;
        await page.locator('[data-label="create-post-btn"]').click();
        await expect(postDialog).toBeVisible();
        await postDialog.locator("#post-title").fill(postTitle);
        await postDialog.locator("#post-content").fill("Initial Slice C news body content.");

        await postDialog.locator("#post-photos").setInputFiles([
          { name: "photo1.png", mimeType: "image/png", buffer: TINY_PNG_BUFFER },
          { name: "photo2.png", mimeType: "image/png", buffer: TINY_PNG_BUFFER },
          { name: "photo3.png", mimeType: "image/png", buffer: TINY_PNG_BUFFER },
        ]);
        await expect(postDialog.locator('button[aria-label="Remove image"]')).toHaveCount(3, {
          timeout: 15_000,
        });
        await postDialog.locator('button[aria-label="Remove image"]').last().click();
        await expect(postDialog.locator('button[aria-label="Remove image"]')).toHaveCount(2);

        const createPostRes = await submitAndAwaitResponse(page, {
          button: postDialog.locator('[data-label="post-submit-btn"]'),
          urlPattern: /\/api\/posts$/,
          method: "POST",
          expectedStatus: 201,
        });
        const createdPost = await createPostRes.json();
        createdPostId = createdPost?.id;
        expect(createdPostId).toBeTruthy();
        await expect(postDialog).toBeHidden();
        await waitForAllLoadingDone(page);

        // Edit post from /news feed
        await page.locator(`[data-label="edit-post-${createdPostId}"]`).click();
        await expect(postDialog).toBeVisible();
        await postDialog.locator("#post-title").fill(`${postTitle} Updated`);
        await submitAndAwaitResponse(page, {
          button: postDialog.locator('[data-label="post-submit-btn"]'),
          urlPattern: new RegExp(`/api/posts/${createdPostId}$`),
          method: "POST",
          expectedStatus: 200,
        });
        await expect(postDialog).toBeHidden();
        await waitForAllLoadingDone(page);

        // Owner Delete button on /news -> open niro-alert-dialog & cancel so we can test /posts/:id next
        await page.locator(`[data-label="delete-post-${createdPostId}"]`).click();
        const cancelAlert = page.locator('[data-label="niro-alert-dialog"]');
        await expect(cancelAlert).toBeVisible();
        await cancelAlert.locator('[data-label="niro-alert-cancel"]').click();
        await expect(cancelAlert).toBeHidden();

        // Navigate via post title Link -> /posts/:id
        await page.locator(`a[href="/posts/${createdPostId}"]`).click();
        await page.waitForURL(new RegExp(`/posts/${createdPostId}$`));
        await waitForAllLoadingDone(page);

        // Lightbox gallery Previous / Next / Close
        await page.locator('[data-label="post-photo-0"]').click();
        const lightbox = page.locator('[role="dialog"]').last();
        await expect(lightbox).toBeVisible();
        const prevBtn = lightbox.locator('[data-label="lightbox-previous-btn"]');
        const nextBtn = lightbox.locator('[data-label="lightbox-next-btn"]');
        await expect(prevBtn).toBeDisabled();
        await expect(nextBtn).toBeEnabled();
        await nextBtn.click();
        await expect(nextBtn).toBeDisabled();
        await expect(prevBtn).toBeEnabled();
        await prevBtn.click();
        await lightbox.locator('[data-label="dialog-close"]').click();
        await expect(lightbox).toBeHidden();

        // Owner Edit on /posts/:id
        await page.locator('[data-label="post-edit-btn"]').click();
        const editDetailDialog = page.locator('[role="dialog"]').last();
        await expect(editDetailDialog).toBeVisible();
        await editDetailDialog.locator("#post-content").fill("Updated content from post detail.");
        await submitAndAwaitResponse(page, {
          button: editDetailDialog.locator('[data-label="post-submit-btn"]'),
          urlPattern: new RegExp(`/api/posts/${createdPostId}$`),
          method: "POST",
          expectedStatus: 200,
        });
        await expect(editDetailDialog).toBeHidden();
        await waitForAllLoadingDone(page);

        // Owner Delete on /posts/:id -> confirms niro-alert-dialog -> navigates to /news
        await page.locator('[data-label="post-delete-btn"]').click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/posts/${createdPostId}$`),
          method: "DELETE",
          expectedStatus: 200,
        });
        await page.waitForURL(/\/news$/);
        createdPostId = null;
        await waitForAllLoadingDone(page);
      }

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      if (createdPostId && headers.Authorization) {
        await request.delete(`${API_URL}/posts/${createdPostId}`, { headers }).catch(() => {});
      }
      diag.dispose();
    }
  });

  test("7. /settings (Profile link, Retry banner, Avatar upload, General Info validation & save, Password toggles/validation/change)", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });
    let headers = {};
    let passwordChanged = false;
    let origAddress = "";

    try {
      await loginViaUI(page, ACTORS.employee);
      headers = await getAuthHeaders(page);

      // 1. Error banner Retry button
      let shouldFailProfile = true;
      await page.route(/\/api\/profile(\?.*)?$/, (route) => {
        if (shouldFailProfile && route.request().method() === "GET") {
          return route.fulfill({ status: 500, json: { message: "Simulated profile error" } });
        }
        return route.continue();
      });
      await page.goto("/settings");
      await waitForAllLoadingDone(page);
      const retryBtn = page.locator('[data-label="settings-retry-btn"]');
      await expect(retryBtn).toBeVisible();
      shouldFailProfile = false;
      await retryBtn.click();
      await waitForAllLoadingDone(page);
      await page.unroute(/\/api\/profile(\?.*)?$/);

      // 2. Profile link
      const profileLink = page.locator('[data-label="settings-profile-link"]');
      await expect(profileLink).toHaveAttribute("href", "/profile");
      await profileLink.click();
      await page.waitForURL(/\/profile$/);
      await waitForAllLoadingDone(page);
      await page.goto("/settings");
      await waitForAllLoadingDone(page);

      // 3. General Information client validation + field error clearing
      const firstNameInput = page.locator("#settings-firstname");
      const origFirst = await firstNameInput.inputValue();
      await firstNameInput.fill("");
      await page.locator('[data-label="settings-save-profile-btn"]').click();
      await expect(page.locator('p[role="alert"]').first()).toBeVisible();
      await firstNameInput.fill(origFirst);

      // 4. Password eye toggles & client validation
      for (const toggleLabel of [
        "settings-old-password-input-toggle",
        "settings-new-password-input-toggle",
        "settings-confirm-password-input-toggle",
      ]) {
        const toggle = page.locator(`[data-label="${toggleLabel}"]`);
        await expect(toggle).toHaveAttribute("aria-pressed", "false");
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-pressed", "true");
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-pressed", "false");
      }

      await page.locator("#old_password").fill(ACTORS.employee.password);
      await page.locator("#password").fill("short");
      await page.locator("#password_confirmation").fill("mismatch");
      await page.locator('[data-label="settings-update-password-btn"]').click();
      await expect(page.locator('p[role="alert"]').first()).toBeVisible();

      if (!IS_PROD_SAFE) {
        // 5. Avatar upload
        const avatarResPromise = page.waitForResponse(
          (res) => res.url().includes("/api/picture/change") && res.request().method() === "POST"
        );
        const profileReloadAfterAvatar = page.waitForResponse(
          (res) => res.url().includes("/api/profile") && res.request().method() === "GET"
        );
        await page.locator('[data-label="settings-avatar-input"]').setInputFiles({
          name: "avatar.png",
          mimeType: "image/png",
          buffer: TINY_PNG_BUFFER,
        });
        expect((await avatarResPromise).status()).toBe(200);
        await profileReloadAfterAvatar;
        await waitForAllLoadingDone(page);

        // 6. General Info persistence & restore
        const addressInput = page.locator("#settings-address");
        origAddress = await addressInput.inputValue();
        await addressInput.fill("Hydra Settings E2E");
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="settings-save-profile-btn"]'),
          urlPattern: /\/api\/profile$/,
          method: "PUT",
          expectedStatus: 200,
        });
        await page.reload({ waitUntil: "domcontentloaded" });
        await waitForAllLoadingDone(page);
        await expect(page.locator("#settings-address")).toHaveValue("Hydra Settings E2E");

        // Restore original address
        await page.locator("#settings-address").fill(origAddress || "Algiers");
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="settings-save-profile-btn"]'),
          urlPattern: /\/api\/profile$/,
          method: "PUT",
          expectedStatus: 200,
        });

        // 7. Password change & immediate restore to ACTORS.employee.password
        const tempPass = "TempPassE2E99!";
        await page.locator("#old_password").fill(ACTORS.employee.password);
        await page.locator("#password").fill(tempPass);
        await page.locator("#password_confirmation").fill(tempPass);
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="settings-update-password-btn"]'),
          urlPattern: /\/api\/password\/change$/,
          method: "POST",
          expectedStatus: 200,
        });
        passwordChanged = true;
        await expect(page.locator("#old_password")).toHaveValue("");
        await expect(page.locator("#password")).toHaveValue("");
        await expect(page.locator("#password_confirmation")).toHaveValue("");

        // Immediately change password back via UI
        await page.locator("#old_password").fill(tempPass);
        await page.locator("#password").fill(ACTORS.employee.password);
        await page.locator("#password_confirmation").fill(ACTORS.employee.password);
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="settings-update-password-btn"]'),
          urlPattern: /\/api\/password\/change$/,
          method: "POST",
          expectedStatus: 200,
        });
        passwordChanged = false;
      }

      await assertNoVisualOverflow(page);
      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      if (passwordChanged && headers.Authorization) {
        await request
          .post(`${API_URL}/password/change`, {
            headers,
            data: {
              old_password: "TempPassE2E99!",
              password: ACTORS.employee.password,
              password_confirmation: ACTORS.employee.password,
            },
          })
          .catch(() => {});
      }
      diag.dispose();
    }
  });

  test("8. /profile & /inbox (QR dialog, Transactions chart, Activities search/sort/revoke/clear & Inbox full lifecycle)", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });
    const createdNotificationIds = [];
    let headers = {};

    try {
      await loginViaUI(page, ACTORS.employee);
      headers = await getAuthHeaders(page);
      const currentUserId = await page.evaluate(() => window.localStorage.getItem("user_id"));

      // --- A. /profile ---
      await page.goto("/profile");
      await waitForAllLoadingDone(page);

      // Refresh & Settings header buttons
      const refreshProfilePromise = page.waitForResponse(
        (res) => res.url().includes("/api/profile") && res.request().method() === "GET"
      );
      await page.locator('[data-label="profile-refresh-btn"]').click();
      expect((await refreshProfilePromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="profile-settings-btn"]').click();
      await page.waitForURL(/\/settings$/);
      await page.goto("/profile");
      await waitForAllLoadingDone(page);

      // Enlarge QR modal -> close via footer Close & via dialog-close
      await page.locator('[data-label="profile-enlarge-qr-btn"]').click();
      const qrDialog = page.locator('[role="dialog"]').last();
      await expect(qrDialog).toBeVisible();
      await qrDialog.locator('[data-label="Close"]').click();
      await expect(qrDialog).toBeHidden();

      await page.locator('[data-label="profile-enlarge-qr-btn"]').click();
      await expect(qrDialog).toBeVisible();
      await qrDialog.locator('[data-label="dialog-close"]').click();
      await expect(qrDialog).toBeHidden();

      // Transactions SegmentedTabs: chart type, period, grouping
      await page.locator('[data-label="chart-line"]').click();
      await page.locator('[data-label="chart-bar"]').click();
      for (const p of ["period-1h", "period-day", "period-week", "period-10days", "period-month", "period-all"]) {
        await page.locator(`[data-label="${p}"]`).click();
      }
      for (const g of ["grouping-1h", "grouping-day", "grouping-week", "grouping-month", "grouping-all"]) {
        await page.locator(`[data-label="${g}"]`).click();
      }

      // Activities search & sortable headers
      const actSearch = page.locator("#profile-activities-search");
      await expect(actSearch).toBeVisible();
      await actSearch.fill("Chrome");
      await actSearch.fill("");

      const activitiesTable = page.locator('[data-label="Activities & sessions"]');
      for (const headerName of ["Device", "Status", "Date", "Location & IP"]) {
        await activitiesTable.locator(`th[data-label="${headerName}"] button`).click();
      }

      // Toggle embedded Inbox on /profile
      const toggleInboxBtn = page.locator('[data-label="profile-toggle-notifications-btn"]');
      await toggleInboxBtn.click();
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="inbox-mark-all-seen-btn"]')).toBeVisible();
      await toggleInboxBtn.click();

      if (!IS_PROD_SAFE) {
        // Create a second active session via API login so we can test per-row Revoke & Clear All Sessions
        const secondLoginRes = await request.post(`${API_URL}/login`, {
          data: { email: ACTORS.employee.email, password: ACTORS.employee.password },
        });
        expect(secondLoginRes.status()).toBe(200);

        await page.locator('[data-label="profile-refresh-btn"]').click();
        await waitForAllLoadingDone(page);

        const revokeBtn = page.locator('[data-label^="revoke-session-"]').first();
        if (await revokeBtn.isVisible().catch(() => false)) {
          await revokeBtn.click();
          const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
          await expect(alertDialog).toBeVisible();
          await submitAndAwaitResponse(page, {
            button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
            urlPattern: /\/api\/activities\/revoke\/[^/]+$/,
            method: "DELETE",
            expectedStatus: 200,
          });
          await waitForAllLoadingDone(page);
        }

        // Clear all inactive sessions
        const clearSessionsBtn = page.locator('[data-label="profile-clear-sessions-btn"]');
        if (await clearSessionsBtn.isEnabled().catch(() => false)) {
          await clearSessionsBtn.click();
          const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
          await expect(alertDialog).toBeVisible();
          await submitAndAwaitResponse(page, {
            button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
            urlPattern: /\/api\/activities\/clear$/,
            method: "DELETE",
            expectedStatus: 200,
          });
          await waitForAllLoadingDone(page);
        }
      }

      // --- B. /inbox ---
      // Test error banner Retry button
      let failInboxOnce = true;
      await page.route(/\/api\/notifications\/all$/, (route) => {
        if (failInboxOnce && route.request().method() === "GET") {
          failInboxOnce = false;
          return route.fulfill({ status: 500, json: { message: "Simulated inbox error" } });
        }
        return route.continue();
      });
      const inbox500Promise = page
        .waitForResponse(
          (res) =>
            /\/api\/notifications\/all$/.test(res.url()) &&
            res.request().method() === "GET" &&
            res.status() === 500,
          { timeout: 20_000 }
        )
        .catch(() => null);
      await page.goto("/inbox");
      await inbox500Promise;
      for (let i = 0; i < 3; i += 1) {
        const alertBtn = page.locator('[data-label="niro-alert-confirm"]').first();
        if (
          await alertBtn
            .waitFor({ state: "visible", timeout: i === 0 ? 5000 : 500 })
            .then(() => true)
            .catch(() => false)
        ) {
          await alertBtn.click();
          await alertBtn.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
        } else {
          break;
        }
      }
      await waitForAllLoadingDone(page);
      const inboxRetry = page.locator('[data-label="inbox-retry-btn"]');
      if (await inboxRetry.isVisible().catch(() => false)) {
        await inboxRetry.click();
        await waitForAllLoadingDone(page);
      }
      await page.unroute(/\/api\/notifications\/all$/);

      if (!IS_PROD_SAFE && currentUserId) {
        // Seed 3 synthetic notifications for current user
        for (const idx of [1, 2, 3]) {
          const nRes = await request.post(`${API_URL}/notifications`, {
            headers,
            data: {
              user_id: currentUserId,
              type: "info",
              title: `E2E Slice C Alert ${idx}`,
              content: `Synthetic notification ${idx}`,
            },
          });
          expect(nRes.status()).toBe(200);
          const nJson = await nRes.json();
          if (nJson?.id) createdNotificationIds.push(nJson.id);
        }

        await page.reload({ waitUntil: "domcontentloaded" });
        await waitForAllLoadingDone(page);

        const [n1, n2] = createdNotificationIds;
        if (n1) {
          await submitAndAwaitResponse(page, {
            button: page.locator(`[data-label="mark-seen-${n1}"]`),
            urlPattern: new RegExp(`/api/notifications/seen/${n1}$`),
            method: "PUT",
            expectedStatus: 200,
          });
        }
        if (n2) {
          await page.locator(`[data-label="delete-notification-${n2}"]`).click();
          const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
          await expect(alertDialog).toBeVisible();
          await submitAndAwaitResponse(page, {
            button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
            urlPattern: new RegExp(`/api/notifications/${n2}$`),
            method: "DELETE",
            expectedStatus: 200,
          });
        }

        // Mark all seen -> Clear all read notifications
        const markAllBtn = page.locator('[data-label="inbox-mark-all-seen-btn"]');
        if (await markAllBtn.isEnabled().catch(() => false)) {
          await submitAndAwaitResponse(page, {
            button: markAllBtn,
            urlPattern: /\/api\/notifications\/seen\/all$/,
            method: "PUT",
            expectedStatus: 200,
          });
        }

        const clearAllBtn = page.locator('[data-label="inbox-clear-all-btn"]');
        if (await clearAllBtn.isEnabled().catch(() => false)) {
          await clearAllBtn.click();
          const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
          await expect(alertDialog).toBeVisible();
          await submitAndAwaitResponse(page, {
            button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
            urlPattern: /\/api\/notifications\/clear$/,
            method: "DELETE",
            expectedStatus: 200,
          });
          createdNotificationIds.length = 0;
        }
      }

      // Locale / theme sanity check on /inbox
      await setLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      for (const nid of createdNotificationIds) {
        if (headers.Authorization) {
          await request.delete(`${API_URL}/notifications/${nid}`, { headers }).catch(() => {});
        }
      }
      diag.dispose();
    }
  });
});
