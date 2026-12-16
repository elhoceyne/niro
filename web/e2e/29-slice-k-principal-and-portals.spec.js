import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  IS_SINGLE_WINDOW,
  assertNoVisualOverflow,
  attachDiagnostics,
  clearSingleWindowStorage,
  expect,
  loginViaUI,
  submitAndAwaitResponse,
  test,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

async function runWithFreshActor(browser, sharedContext, actor, fn) {
  if (IS_SINGLE_WINDOW && sharedContext) {
    const page = await sharedContext.newPage();
    await clearSingleWindowStorage(sharedContext, page);
    await page.bringToFront().catch(() => {});
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, actor);
      await fn(page);
      diag.assertClean();
    } finally {
      diag.dispose();
      await clearSingleWindowStorage(sharedContext, page).catch(() => {});
      await page.close().catch(() => {});
    }
    return;
  }

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const diag = attachDiagnostics(page);
  try {
    await loginViaUI(page, actor);
    await fn(page);
    diag.assertClean();
  } finally {
    diag.dispose();
    await context.close();
  }
}

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getApiHeaders(token, schoolId, deptId) {
  return {
    Authorization: `Bearer ${token}`,
    "X-School-Id": schoolId,
    ...(deptId ? { "X-Department-Id": deptId } : {}),
    Accept: "application/json",
  };
}

async function selectDropdownOption(page, baseLabel, index = 0) {
  await page.locator(`[data-label="${baseLabel}-trigger"]`).click();
  const menu = page.locator(`[data-label="${baseLabel}-menu"]`);
  await expect(menu).toBeVisible();
  const option = menu.locator('button[role="option"]').nth(index);
  await expect(option).toBeVisible();
  await option.click();
}

function parseDzdNumber(text) {
  const cleaned = String(text || "").replace(/[^0-9.-]/g, "");
  return Number(cleaned || 0);
}

test.describe("Slice K: Principal Desk & Cross-School Parent / Student Portals", () => {
  test("RBAC guard & read-only route smoke across /principal-desk, /parent-portal, and /my-portal", async ({
    browser,
    context,
  }) => {
    // 1. Non-staff roles must redirect away from /principal-desk to /dashboard
    for (const actor of [ACTORS.student1, ACTORS.parent1, ACTORS.teacher1]) {
      await runWithFreshActor(browser, context, actor, async (page) => {
        await page.goto("/principal-desk");
        await page.waitForURL((url) => url.pathname === "/dashboard", { timeout: 20_000 });
        await waitForAllLoadingDone(page);
      });
    }

    // 2. Student cross-school portal (/my-portal) read-only check
    await runWithFreshActor(browser, context, ACTORS.student1, async (page) => {
      await page.goto("/my-portal");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="my-portal-page"]')).toBeVisible();
      await expect(page.locator('[data-label="my-portal-tab-groups"]')).toBeVisible();
      await expect(page.locator('[data-label="my-portal-groups-table"]')).toBeVisible();
      await assertNoVisualOverflow(page);
    });

    // 3. Parent portal (/parent-portal) read-only check
    await runWithFreshActor(browser, context, ACTORS.parent1, async (page) => {
      await page.goto("/parent-portal");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="parent-portal-page"]')).toBeVisible();
      await expect(page.locator('[data-label="parent-global-wallet"]')).toBeVisible();
      await assertNoVisualOverflow(page);
    });

    // 4. Staff access (/principal-desk) for employee & school1Admin
    await runWithFreshActor(browser, context, ACTORS.employee, async (page) => {
      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="principal-desk-shell"]')).toBeVisible();
      await expect(page.locator('[data-label="desk-top-bar"]')).toBeVisible();
      await assertNoVisualOverflow(page);
    });

    await runWithFreshActor(browser, context, ACTORS.school1Admin, async (page) => {
      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="principal-desk-shell"]')).toBeVisible();
      await expect(page.locator('[data-label="desk-daily-kpis"]')).toBeVisible();
      await assertNoVisualOverflow(page);
    });
  });

  test("DeskTopBar, Department Switcher, Translate, Notifications Drawer, Calendar & Close Desk", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);

      const topBar = page.locator('[data-label="desk-top-bar"]');
      await expect(topBar).toBeVisible();
      await expect(topBar.locator('[data-label="desk-school-badge"]')).toBeVisible();
      await expect(topBar.locator('[data-label="desk-kpi-sessions"]')).toBeVisible();
      await expect(topBar.locator('[data-label="desk-kpi-present"]')).toBeVisible();
      await expect(topBar.locator('[data-label="desk-kpi-cash-in"]')).toBeVisible();
      await expect(topBar.locator('[data-label="desk-kpi-expenses"]')).toBeVisible();

      // 1. Department switcher
      const deptSelect = topBar.locator('[data-label="desk-department-switcher"]');
      await expect(deptSelect).toBeVisible();
      const currentDept = await deptSelect.inputValue();
      const deptValues = await deptSelect.evaluate((el) =>
        Array.from(el.options).map((o) => o.value)
      );
      const otherDept = deptValues.find((v) => v !== currentDept);
      if (otherDept !== undefined) {
        const overviewPromise = page.waitForResponse(
          (res) => res.url().includes("/api/principal-desk/overview") && res.request().method() === "GET"
        );
        await deptSelect.selectOption(otherDept);
        expect((await overviewPromise).status()).toBe(200);
        await waitForAllLoadingDone(page);

        const resetPromise = page.waitForResponse(
          (res) => res.url().includes("/api/principal-desk/overview") && res.request().method() === "GET"
        );
        await deptSelect.selectOption(currentDept);
        expect((await resetPromise).status()).toBe(200);
        await waitForAllLoadingDone(page);
      }

      // 2. Translate dropdown (EN -> FR -> AR RTL -> EN LTR)
      const langTrigger = topBar.locator('button[aria-haspopup="menu"]');
      await expect(langTrigger).toBeVisible();
      await langTrigger.click();
      const langMenu = topBar.locator('[role="menu"]');
      await expect(langMenu).toBeVisible();

      await langMenu.locator('button[role="menuitemradio"]', { hasText: /Français/i }).click();
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

      await langTrigger.click();
      await langMenu.locator('button[role="menuitemradio"]', { hasText: /العربية/i }).click();
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

      await langTrigger.click();
      await langMenu.locator('button[role="menuitemradio"]', { hasText: /English/i }).click();
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

      // 3. NotificationDropdown drawer (inspect, open /inbox link check, close)
      const notifTrigger = topBar.locator('button[aria-haspopup="dialog"]');
      await expect(notifTrigger).toBeVisible();
      await notifTrigger.click();
      const notifDrawer = page.locator('[role="dialog"][data-variant="drawer"]');
      await expect(notifDrawer).toBeVisible();
      const inboxLink = notifDrawer.locator('a[href="/inbox"]').first();
      await expect(inboxLink).toBeVisible();
      await expect(notifDrawer.getByRole("button", { name: /Mark all/i })).toBeVisible();
      await notifDrawer.locator('[data-label="dialog-close"]').click();
      await expect(notifDrawer).not.toBeVisible();

      // 4. DeskCalendarCard navigation: prev month -> next month -> select a day -> Today chip
      const calCard = page.locator('[data-label="desk-calendar-card"]');
      await expect(calCard).toBeVisible();
      await calCard.locator('[data-label="desk-cal-prev"]').click();
      await waitForAllLoadingDone(page);
      const todayChip = calCard.locator('[data-label="desk-cal-today"]');
      await expect(todayChip).toBeVisible();
      await todayChip.click();
      await waitForAllLoadingDone(page);

      await calCard.locator('[data-label="desk-cal-next"]').click();
      await waitForAllLoadingDone(page);
      await expect(calCard.locator('[data-label="desk-cal-today"]')).toBeVisible();
      await calCard.locator('[data-label="desk-cal-today"]').click();
      await waitForAllLoadingDone(page);

      const firstDayBtn = calCard.locator('[data-label^="desk-cal-day-"]').first();
      await firstDayBtn.click();
      await waitForAllLoadingDone(page);
      if (await calCard.locator('[data-label="desk-cal-today"]').isVisible()) {
        await calCard.locator('[data-label="desk-cal-today"]').click();
        await waitForAllLoadingDone(page);
      }

      // 5. Center context, refresh button & close-principal-desk
      await expect(page.locator('[data-label="desk-center-context"]')).toBeVisible();
      await page.locator('[data-label="desk-refresh-btn"]').click();
      await waitForAllLoadingDone(page);

      await topBar.locator('[data-label="close-principal-desk"]').click();
      await page.waitForURL((url) => url.pathname === "/dashboard", { timeout: 20_000 });
      await waitForAllLoadingDone(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Student Lifecycle on Principal Desk: Quick Add -> Search/Filter -> Activate -> Register Groups -> GroupPayModal (3 modes + Stepper + Receipt) -> Checkouts -> Wallet -> History Tabs -> Stop Group", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const studentFirst = `DeskStd${stamp}`;
    const studentLast = "Kamel";

    let token = null;
    let schoolId = null;
    let deptId = null;
    let createdUserId = null;
    let createdStudentId = null;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/principal-desk");
    await waitForAllLoadingDone(page);

    token = await page.evaluate(() => window.localStorage.getItem("token"));
    schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    const apiHeaders = getApiHeaders(token, schoolId, deptId);

    try {
      // Switch to All Departments so all school groups/students are available
      await page.locator('[data-label="desk-department-switcher"]').selectOption("");
      await waitForAllLoadingDone(page);

      // 1. Quick Add Student via DeskStudentsListCard -> StudentForm
      await page.locator('[data-label="desk-students-add"]').click();
      const addDialog = page.locator('[data-label="desk-quick-add-student-dialog"]');
      await expect(addDialog).toBeVisible();

      await addDialog.locator('[data-label="student-lastname-input"]').fill(studentLast);
      await addDialog.locator('[data-label="student-firstname-input"]').fill(studentFirst);
      await addDialog.locator('[data-label="student-birthplace-input"]').fill("Algiers");
      await addDialog.locator('[data-label="student-address-input"]').fill("El Biar");
      await addDialog.locator('[data-label="student-birthdate-input"]').fill("2008-03-10");
      await addDialog.locator('[data-label="student-gender-select"]').selectOption("male");

      // Test Generate Email button, then verify email populated
      await addDialog.locator('[data-label="student-generate-email-btn"]').click();
      const generatedEmail = await addDialog.locator('[data-label="student-email-input"]').inputValue();
      expect(generatedEmail).toContain("@niro.edu");

      await selectDropdownOption(page, "student-level", 0);
      await addDialog.locator('[data-label="student-phone-1"]').fill("0555112233");

      // Add and remove second phone row
      await addDialog.locator('[data-label="student-add-phone-btn"]').click();
      await expect(addDialog.locator('[data-label="student-phone-2"]')).toBeVisible();
      await addDialog.locator('[data-label="student-remove-phone-2"]').click();
      await expect(addDialog.locator('[data-label="student-phone-2"]')).toHaveCount(0);

      const createStudentRes = await submitAndAwaitResponse(page, {
        button: addDialog.locator('[data-label="student-save"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdPayload = await createStudentRes.json();
      createdStudentId = createdPayload?.id || createdPayload?.student?.id;
      createdUserId = createdPayload?.user_id || createdPayload?.user?.id;
      expect(createdStudentId).toBeTruthy();
      expect(createdUserId).toBeTruthy();
      await expect(addDialog).not.toBeVisible();

      // 2. Search, clear search, filter debt/all, and select student row
      const studentsCard = page.locator('[data-label="desk-students-card"]');
      await studentsCard.locator('[data-label="desk-students-filter-debt"]').click();
      await studentsCard.locator('[data-label="desk-students-filter-all"]').click();

      const searchInput = studentsCard.locator('[data-label="desk-students-search"]');
      await searchInput.fill(studentFirst);
      await waitForAllLoadingDone(page);

      const targetRow = studentsCard.locator('[data-label="desk-student-row"]', {
        hasText: studentFirst,
      }).first();
      await expect(targetRow).toBeVisible();
      await targetRow.click();
      await waitForAllLoadingDone(page);

      await studentsCard.locator('[data-label="desk-students-search-clear"]').click();
      await waitForAllLoadingDone(page);

      const infoCard = page.locator('[data-label="desk-student-info-card"]');
      await expect(infoCard).toBeVisible();
      await expect(infoCard).toContainText(studentFirst);

      // 3. Activate student from right-rail DeskStudentInfoCard
      const activateBtn = infoCard.locator('[data-label="desk-activate-student"]');
      await expect(activateBtn).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: activateBtn,
        urlPattern: new RegExp(`/api/students/${createdStudentId}/activate$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(activateBtn).toHaveCount(0);

      // 4. Register student in 2 groups via desk-action-register-group
      await infoCard.locator('[data-label="desk-action-register-group"]').click();
      const regDialog = page.locator('[data-label="desk-register-group-dialog"]');
      await expect(regDialog).toBeVisible();
      await waitForAllLoadingDone(page);

      await regDialog.locator('[data-label="desk-register-level-filter"]').selectOption("all");
      await regDialog.locator('[data-label="desk-register-group-search"]').fill("a");
      const clearGroupSearch = regDialog.locator('[data-label="clear-search"]');
      if (await clearGroupSearch.isVisible().catch(() => false)) {
        await clearGroupSearch.click();
      }

      const groupCheckboxes = regDialog.locator('[data-label^="desk-register-group-checkbox-"]');
      const cbCount = await groupCheckboxes.count();
      expect(cbCount).toBeGreaterThanOrEqual(1);
      await groupCheckboxes.nth(0).locator("..").click();
      if (cbCount >= 2) {
        await groupCheckboxes.nth(1).locator("..").click();
      }

      await submitAndAwaitResponse(page, {
        button: regDialog.locator('[data-label="desk-register-group-submit"]'),
        urlPattern: new RegExp(`/api/students/${createdStudentId}/groups$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(regDialog).not.toBeVisible();

      // Verify DeskStudentTablesPanel shows enrolled groups
      const studentPanel = page.locator('[data-label="desk-student-tables-panel"]');
      await expect(studentPanel).toBeVisible();
      const enrolledTable = studentPanel.locator('[data-label="desk-enrolled-groups-table"]');
      await expect(enrolledTable).toBeVisible();

      // 5. GroupPayModal via desk-pay-group-{id}: test all 3 modes + stepper + receipt
      const firstPayBtn = enrolledTable.locator('[data-label^="desk-pay-group-"]').first();
      await firstPayBtn.click();
      const payDialog = page.locator('[data-label="desk-group-pay-dialog"]');
      await expect(payDialog).toBeVisible();

      // Mode 1: settle_existing (if pending checkout exists) -> test checkout select, stepper, bearer/exclusion/reason/notes
      await payDialog.locator('[data-label="group-pay-mode-settle"]').click();
      const checkoutSelect = payDialog.locator('[data-label="group-pay-checkout-select"]');
      if (await checkoutSelect.isVisible().catch(() => false)) {
        const amountInput = payDialog.locator('[data-label="group-pay-amount-input"]');
        const minusBtn = payDialog.locator('[data-label="group-pay-amount-minus"]');
        const plusBtn = payDialog.locator('[data-label="group-pay-amount-plus"]');
        const origVal = Number(await amountInput.inputValue());
        if (await minusBtn.isEnabled()) {
          await minusBtn.click();
          expect(Number(await amountInput.inputValue())).toBeLessThan(origVal);
          await plusBtn.click();
        }
        await payDialog.locator('[data-label="group-pay-method-select"]').selectOption("cash");
        await payDialog.locator('[data-label="group-pay-bearer-select"]').selectOption("school");
        await payDialog.locator('[data-label="group-pay-reason-input"]').fill("E2E partial check");
        await payDialog.locator('[data-label="group-pay-notes-input"]').fill("Paid at desk");

        await submitAndAwaitResponse(page, {
          button: payDialog.locator('[data-label="group-pay-submit"]'),
          urlPattern: /\/api\/checkouts\/pay-group$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        await expect(payDialog.locator('[data-label="group-pay-print-receipt"]')).toBeVisible();
        await payDialog.locator('[data-label="group-pay-done"]').click();
        await expect(payDialog).not.toBeVisible();
      } else {
        await payDialog.locator('[data-label="group-pay-cancel"]').click();
      }

      // Mode 2: advance_periods + exclusion select + discount stepper
      await enrolledTable.locator('[data-label^="desk-pay-group-"]').first().click();
      await expect(payDialog).toBeVisible();
      await payDialog.locator('[data-label="group-pay-mode-advance"]').click();
      await payDialog.locator('[data-label="group-pay-periods-input"]').fill("1");
      await payDialog.locator('[data-label="group-pay-method-select"]').selectOption("baridimob");
      await payDialog.locator('[data-label="group-pay-exclusion-select"]').selectOption("none");
      await payDialog.locator('[data-label="group-pay-notes-input"]').fill("Advance period test");
      await submitAndAwaitResponse(page, {
        button: payDialog.locator('[data-label="group-pay-submit"]'),
        urlPattern: /\/api\/checkouts\/pay-group$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await payDialog.locator('[data-label="group-pay-done"]').click();
      await expect(payDialog).not.toBeVisible();

      // Mode 3: by_sessions
      await enrolledTable.locator('[data-label^="desk-pay-group-"]').first().click();
      await expect(payDialog).toBeVisible();
      await payDialog.locator('[data-label="group-pay-mode-sessions"]').click();
      await payDialog.locator('[data-label="group-pay-sessions-input"]').fill("2");
      await submitAndAwaitResponse(page, {
        button: payDialog.locator('[data-label="group-pay-submit"]'),
        urlPattern: /\/api\/checkouts\/pay-group$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await payDialog.locator('[data-label="group-pay-done"]').click();
      await expect(payDialog).not.toBeVisible();

      // 6. Right-rail Checkouts Dialog (desk-action-checkouts)
      await infoCard.locator('[data-label="desk-action-checkouts"]').click();
      const checkoutsDialog = page.locator('[data-label="desk-checkouts-dialog"]');
      await expect(checkoutsDialog).toBeVisible();
      const selectAllCheckouts = checkoutsDialog.locator('[data-label="desk-checkouts-select-all"]');
      if (await selectAllCheckouts.isVisible().catch(() => false)) {
        await checkoutsDialog.locator('[data-label="desk-checkouts-deselect-all"]').click();
        await selectAllCheckouts.click();
        await checkoutsDialog.locator('[data-label="desk-checkout-method-cash"]').click();
        const firstDiscountInput = checkoutsDialog
          .locator('[data-label^="desk-checkout-discount-"][data-label$="-input"]')
          .first();
        if (await firstDiscountInput.isVisible().catch(() => false)) {
          await firstDiscountInput.fill("0");
        }
        await submitAndAwaitResponse(page, {
          button: checkoutsDialog.locator('[data-label="desk-checkouts-submit"]'),
          urlPattern: /\/api\/checkouts\/pay$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        await expect(checkoutsDialog.locator('[data-label="desk-checkout-receipt-preview"]')).toBeVisible();
        await expect(checkoutsDialog.locator('[data-label="desk-checkout-print-receipt"]')).toBeVisible();
        await checkoutsDialog.locator('[data-label="desk-checkouts-done"]').click();
      } else {
        await checkoutsDialog.locator('[data-label="desk-checkouts-cancel"]').click();
      }
      await expect(checkoutsDialog).not.toBeVisible();

      // 7. Right-rail Wallet Deposit & Auto-Checkout Toggle
      await infoCard.locator('[data-label="desk-action-wallet"]').click();
      const walletDialog = page.locator('[data-label="desk-wallet-deposit-dialog"]');
      await expect(walletDialog).toBeVisible();
      await walletDialog.locator('[data-label="desk-wallet-preset-1000"]').click();
      await expect(walletDialog.locator('[data-label="desk-wallet-amount-input"]')).toHaveValue("1000");
      await walletDialog.locator('[data-label="desk-wallet-method-ccp"]').click();
      await walletDialog.locator('[data-label="desk-wallet-notes-input"]').fill("E2E desk deposit");
      await walletDialog.locator('[data-label="desk-wallet-auto-settle-checkbox"]').uncheck();
      await submitAndAwaitResponse(page, {
        button: walletDialog.locator('[data-label="desk-wallet-deposit-submit"]'),
        urlPattern: /\/api\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(walletDialog).not.toBeVisible();

      const autoToggle = infoCard.locator('[data-label="desk-wallet-auto-checkout-toggle"]');
      await expect(autoToggle).toBeEnabled();
      await submitAndAwaitResponse(page, {
        button: autoToggle,
        urlPattern: /\/api\/wallet\/.+\/settings$/,
        method: "PUT",
        expectedStatus: 200,
      });

      // 8. Bottom History Tabs (monthly payments, checkouts history, attendance log)
      await studentPanel.locator('[data-label="desk-tab-monthly-payments"]').click();
      await studentPanel.locator('[data-label="desk-tab-checkouts-history"]').click();
      await expect(studentPanel.locator('[data-label="desk-checkouts-history-table"]')).toBeVisible();
      await studentPanel.locator('[data-label="desk-tab-attendance-log"]').click();

      // 9. Stop Group Subscription: desk-stop-group-{id} (settlement dialog) & desk-action-stop-group
      await enrolledTable.locator('[data-label^="desk-stop-group-"]').first().click();
      const stopSettlementDialog = page.locator('[data-label="desk-stop-settlement-dialog"]');
      await expect(stopSettlementDialog).toBeVisible();
      await stopSettlementDialog.locator('[data-label="desk-stop-mode-select"]').selectOption("pay_partial");
      await expect(stopSettlementDialog.locator('[data-label="desk-stop-method-select"]')).toBeVisible();
      await expect(stopSettlementDialog.locator('[data-label="desk-stop-partial-amount-input"]')).toBeVisible();
      await stopSettlementDialog.locator('[data-label="desk-stop-mode-select"]').selectOption("waive_all");
      await expect(stopSettlementDialog.locator('[data-label="desk-stop-bearer-select"]')).toBeVisible();
      await stopSettlementDialog.locator('[data-label="desk-stop-bearer-select"]').selectOption("both");
      await stopSettlementDialog.locator('[data-label="desk-stop-reason-input"]').fill("Student transferred");
      await submitAndAwaitResponse(page, {
        button: stopSettlementDialog.locator('[data-label="desk-stop-confirm-btn"]'),
        urlPattern: new RegExp(`/api/principal-desk/students/${createdStudentId}/groups/.+/stop$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(stopSettlementDialog).not.toBeVisible();

      if (cbCount >= 2) {
        await infoCard.locator('[data-label="desk-action-stop-group"]').click();
        const stopRightDialog = page.locator('[data-label="desk-stop-group-dialog"]');
        await expect(stopRightDialog).toBeVisible();
        await stopRightDialog.locator('[data-label^="desk-stop-group-radio-"]').first().check();
        await stopRightDialog.locator('[data-label="desk-stop-group-submit"]').click();

        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/principal-desk/students/${createdStudentId}/groups/.+/stop$`),
          method: "POST",
          expectedStatus: 200,
        });
        await expect(stopRightDialog).not.toBeVisible();
      }

      diag.assertClean();
    } finally {
      diag.dispose();
      if (createdUserId && token) {
        await request
          .delete(`${API_URL}/users/${createdUserId}`, { headers: apiHeaders })
          .catch(() => {});
      }
    }
  });

  test("Day Sessions & Group Session Attendance Panel: Level Filter, Open/Cancel Sheet, Toggle Attendance, Quick Mark Present, Roster Filters & Reschedule Exception", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const today = todayIso();

    let token = null;
    let schoolId = null;
    let deptId = null;
    let apiHeaders = null;
    let createdGroupId = null;
    let createdUserId = null;
    let createdStudentId = null;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/principal-desk");
    await waitForAllLoadingDone(page);

    token = await page.evaluate(() => window.localStorage.getItem("token"));
    schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    apiHeaders = getApiHeaders(token, schoolId, deptId);

    try {
      // Seed a synthetic student, group & session for TODAY so DeskDaySessionsCard & DeskGroupTablesPanel are 100% deterministic
      const ovRes = await request.get(`${API_URL}/principal-desk/overview?date=${today}`, {
        headers: apiHeaders,
      });
      expect(ovRes.status()).toBe(200);
      const ov = await ovRes.json();
      const teacherId = ov?.teachers?.[0]?.id;
      const levelId = ov?.levels?.[0]?.id;
      expect(teacherId).toBeTruthy();
      expect(levelId).toBeTruthy();

      const stuRes = await request.post(`${API_URL}/users`, {
        headers: apiHeaders,
        data: {
          role: "student",
          firstname: `AttStd${stamp}`,
          lastname: "Belaid",
          email: `e2e.att.${stamp}@niro.test`,
          birthplace: "Algiers",
          address: "Algiers",
          birthdate: "2008-01-15",
          gender: "male",
          level_id: levelId,
          phone_number: ["0555998877"],
        },
      });
      expect([200, 201]).toContain(stuRes.status());
      const stuJson = await stuRes.json();
      createdStudentId = stuJson?.id || stuJson?.student?.id;
      createdUserId = stuJson?.user_id || stuJson?.user?.id;
      await request.post(`${API_URL}/students/${createdStudentId}/activate`, { headers: apiHeaders });

      const grpRes = await request.post(`${API_URL}/groups`, {
        headers: apiHeaders,
        data: {
          name: `E2E-Desk-Grp-${stamp}`,
          module: "Physics",
          type: "normal",
          teacher_id: teacherId,
          level_id: levelId,
          price_per_month: 3000,
          nb_session: 4,
          percentage: 50,
          capacity: 20,
          current_month: 1,
          current_nb_session: 1,
        },
      });
      expect([200, 201]).toContain(grpRes.status());
      const grpJson = await grpRes.json();
      createdGroupId = grpJson?.id ?? grpJson?.data?.id ?? grpJson?.group?.id;
      expect(createdGroupId).toBeTruthy();

      await request.post(`${API_URL}/students/${createdStudentId}/groups`, {
        headers: apiHeaders,
        data: {
          groups: [
            {
              id: createdGroupId,
              price_per_month: 3000,
              nb_session: 4,
              rest_session: 4,
              discount: 0,
              current_month: 1,
              current_nb_session: 1,
              percentage: 50,
            },
          ],
        },
      });

      const sessRes = await request.post(`${API_URL}/groups/${createdGroupId}/sessions`, {
        headers: apiHeaders,
        data: {
          starts_at: `${today} 18:30:00`,
          ends_at: `${today} 20:00:00`,
          repeating: "weekly",
          type: "normal",
          classroom: `DeskRoom-${stamp}`,
        },
      });
      expect([200, 201]).toContain(sessRes.status());

      // Reload /principal-desk with All Departments so synthetic group shows up
      await page.locator('[data-label="desk-department-switcher"]').selectOption("");
      await page.locator('[data-label="desk-refresh-btn"]').click();
      await waitForAllLoadingDone(page);

      const sessionsCard = page.locator('[data-label="desk-day-sessions-card"]');
      await expect(sessionsCard).toBeVisible();

      // Test level filter on DeskDaySessionsCard
      const levelSelect = sessionsCard.locator('[data-label="desk-sessions-level-filter"]');
      await levelSelect.selectOption(String(levelId));
      await waitForAllLoadingDone(page);

      const sessionRow = sessionsCard.locator('[data-label="desk-session-row"]', {
        hasText: `E2E-Desk-Grp-${stamp}`,
      }).first();
      await expect(sessionRow).toBeVisible();
      await sessionRow.click();
      await expect(sessionRow.locator('[data-label="desk-session-auto-ready"]')).toBeVisible();

      // Center workspace should now be on Group Session tab
      const groupPanel = page.locator('[data-label="desk-group-tables-panel"]');
      await expect(groupPanel).toBeVisible();
      await expect(groupPanel.locator('[data-label="desk-group-summary-strip"]')).toBeVisible();

      // 1. Open Presence Sheet
      await submitAndAwaitResponse(page, {
        button: groupPanel.locator('[data-label="desk-open-presence-sheet"]'),
        urlPattern: /\/api\/attendance\/presence$/,
        method: "POST",
        expectedStatus: [200, 201],
      });

      // 2. Toggle Attendance (Mark Present -> Filter Present -> Mark Absent -> Filter Unmarked/Debt/All)
      const toggleBtn = groupPanel.locator(`[data-label="desk-toggle-attendance-${createdStudentId}"]`);
      await expect(toggleBtn).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: toggleBtn,
        urlPattern: /\/api\/attendance\/mark\/presence$/,
        method: "POST",
        expectedStatus: 200,
      });

      await groupPanel.locator('[data-label="desk-roster-filter-present"]').click();
      await expect(groupPanel.locator('[data-label="desk-group-roster-table"]')).toContainText(
        `AttStd${stamp}`
      );

      await submitAndAwaitResponse(page, {
        button: groupPanel.locator(`[data-label="desk-toggle-attendance-${createdStudentId}"]`),
        urlPattern: /\/api\/attendance\/remove\/presence$/,
        method: "POST",
        expectedStatus: 200,
      });

      await groupPanel.locator('[data-label="desk-roster-filter-unmarked"]').click();
      await groupPanel.locator('[data-label="desk-roster-filter-debt"]').click();
      await groupPanel.locator('[data-label="desk-roster-filter-all"]').click();

      // Search roster
      await groupPanel.locator('[data-label="desk-group-roster-search"]').fill(`AttStd${stamp}`);
      await expect(groupPanel.locator('[data-label="desk-group-roster-table"]')).toContainText(
        `AttStd${stamp}`
      );
      await groupPanel.locator('[data-label="clear-search"]').click();

      // 3. Test Quick Mark Present from DeskStudentInfoCard (right rail)
      await page.locator('[data-label="desk-students-search"]').fill(`AttStd${stamp}`);
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="desk-student-row"]', { hasText: `AttStd${stamp}` }).first().click();
      await waitForAllLoadingDone(page);

      const quickMarkBtn = page.locator('[data-label="desk-mark-present-quick"]');
      await expect(quickMarkBtn).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: quickMarkBtn,
        urlPattern: /\/api\/attendance\/mark\/presence$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(page.locator('[data-label="desk-present-in-session-badge"]')).toBeVisible();

      // 4. Cancel Presence Sheet via DeskGroupTablesPanel
      await page.locator('[data-label="desk-center-tab-group"]').click();
      await groupPanel.locator('[data-label="desk-cancel-presence-sheet"]').click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: /\/api\/attendance\/sessions\/.+\/cancel$/,
        method: "DELETE",
        expectedStatus: 200,
      });

      // 5. Reschedule Exception via DeskGroupTablesPanel
      await groupPanel.locator('[data-label="desk-reschedule-exception"]').click();
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: /\/api\/sessions\/.+\/exception$/,
        method: "POST",
        expectedStatus: [200, 201],
      });

      diag.assertClean();
    } finally {
      diag.dispose();
      if (createdGroupId && apiHeaders) {
        await request.delete(`${API_URL}/groups/${createdGroupId}`, { headers: apiHeaders }).catch(() => {});
      }
      if (createdUserId && apiHeaders) {
        await request.delete(`${API_URL}/users/${createdUserId}`, { headers: apiHeaders }).catch(() => {});
      }
    }
  });

  test("Teachers Directory, Teacher Operations Panel (Notify, Session Approve/Reject/Exception, Payout Settle/Export/Void) & Quick Expense", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const today = todayIso();

    let apiHeaders = null;
    let createdGroupId = null;
    let createdSessionId = null;
    let createdUserId = null;
    let createdStudentId = null;
    let createdExpenseId = null;
    let settledPayoutId = null;
    let voidedPayout = false;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/principal-desk");
    await waitForAllLoadingDone(page);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    apiHeaders = getApiHeaders(token, schoolId, deptId);

    try {
      await page.locator('[data-label="desk-department-switcher"]').selectOption("");
      await waitForAllLoadingDone(page);

      const ovRes = await request.get(`${API_URL}/principal-desk/overview?date=${today}`, {
        headers: apiHeaders,
      });
      const ov = await ovRes.json();
      const teacher = ov?.teachers?.[0];
      const levelId = ov?.levels?.[0]?.id;
      expect(teacher?.id).toBeTruthy();
      expect(levelId).toBeTruthy();

      // Create synthetic student + group + session for teacher so approve/reject/exception/payout are safe & clean
      const stuRes = await request.post(`${API_URL}/users`, {
        headers: apiHeaders,
        data: {
          role: "student",
          firstname: `TchStd${stamp}`,
          lastname: "Saidi",
          email: `e2e.tchstd.${stamp}@niro.test`,
          birthplace: "Algiers",
          address: "Algiers",
          birthdate: "2008-02-20",
          gender: "female",
          level_id: levelId,
          phone_number: ["0555334455"],
        },
      });
      const stuJson = await stuRes.json();
      createdStudentId = stuJson?.id || stuJson?.student?.id;
      createdUserId = stuJson?.user_id || stuJson?.user?.id;
      await request.post(`${API_URL}/students/${createdStudentId}/activate`, { headers: apiHeaders });

      const grpRes = await request.post(`${API_URL}/groups`, {
        headers: apiHeaders,
        data: {
          name: `E2E-Tch-Grp-${stamp}`,
          module: "Chemistry",
          type: "normal",
          teacher_id: teacher.id,
          level_id: levelId,
          price_per_month: 2000,
          nb_session: 4,
          percentage: 50,
          capacity: 20,
          current_month: 1,
          current_nb_session: 1,
        },
      });
      const grpJson = await grpRes.json();
      createdGroupId = grpJson?.id ?? grpJson?.data?.id ?? grpJson?.group?.id;

      const sessRes = await request.post(`${API_URL}/groups/${createdGroupId}/sessions`, {
        headers: apiHeaders,
        data: {
          starts_at: `${today} 19:00:00`,
          ends_at: `${today} 20:30:00`,
          repeating: "weekly",
          type: "normal",
          classroom: `Lab-${stamp}`,
        },
      });
      const sessJson = await sessRes.json();
      createdSessionId = sessJson?.id ?? sessJson?.data?.id ?? sessJson?.session?.id;

      // Refresh overview
      await page.locator('[data-label="desk-refresh-btn"]').click();
      await waitForAllLoadingDone(page);

      // 1. Teachers Directory Search + Select
      const teachersCard = page.locator('[data-label="desk-teachers-card"]');
      await expect(teachersCard).toBeVisible();
      await teachersCard.locator('[data-label="desk-teachers-search"]').fill(teacher.name.split(" ")[0]);
      const tRow = teachersCard.locator('[data-label="desk-teacher-row"]', {
        hasText: teacher.name,
      }).first();
      await expect(tRow).toBeVisible();
      await tRow.click();
      await teachersCard.locator('[data-label="desk-teachers-search-clear"]').click();

      const teacherPanel = page.locator('[data-label="desk-teacher-tables-panel"]');
      await expect(teacherPanel).toBeVisible();

      // 2. Notify Teacher Dialog
      await teacherPanel.locator('[data-label="desk-notify-teacher-btn"]').click();
      const notifyDialog = page.locator('[data-label="desk-notify-teacher-dialog"]');
      await expect(notifyDialog).toBeVisible();
      await notifyDialog.locator('[data-label="desk-notify-title"]').fill(`Room Notice ${stamp}`);
      await notifyDialog.locator('[data-label="desk-notify-type"]').selectOption("schedule_change");
      await notifyDialog.locator('[data-label="desk-notify-content"]').fill("Session moved to Lab 2.");
      await submitAndAwaitResponse(page, {
        button: notifyDialog.locator('[data-label="desk-send-teacher-notification"]'),
        urlPattern: new RegExp(`/api/principal-desk/teachers/${teacher.id}/notify$`),
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(notifyDialog).not.toBeVisible();

      // 3. Teacher Sessions Table: Approve, Reject & Add Exception on our synthetic session
      if (createdSessionId) {
        const approveBtn = teacherPanel.locator(`[data-label="desk-approve-session-${createdSessionId}"]`);
        await expect(approveBtn).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: approveBtn,
          urlPattern: /\/api\/teachers\/sessions\/approve$/,
          method: "POST",
          expectedStatus: 200,
        });

        await teacherPanel.locator(`[data-label="desk-reject-session-${createdSessionId}"]`).click();
        const rejectDialog = page.locator('[data-label="desk-reject-session-dialog"]');
        await expect(rejectDialog).toBeVisible();
        await rejectDialog.locator('[data-label="desk-reject-reason"]').fill("E2E test reschedule");
        await submitAndAwaitResponse(page, {
          button: rejectDialog.locator('[data-label="desk-confirm-reject-session"]'),
          urlPattern: /\/api\/teachers\/sessions\/reject$/,
          method: "POST",
          expectedStatus: 200,
        });
        await expect(rejectDialog).not.toBeVisible();

        await teacherPanel.locator(`[data-label="desk-exception-session-${createdSessionId}"]`).click();
        const excDialog = page.locator('[data-label="desk-add-exception-dialog"]');
        await expect(excDialog).toBeVisible();
        await excDialog.locator('[data-label="desk-exception-date"]').fill(today);
        await submitAndAwaitResponse(page, {
          button: excDialog.locator('[data-label="desk-confirm-add-exception"]'),
          urlPattern: new RegExp(`/api/sessions/${createdSessionId}/exception$`),
          method: "POST",
          expectedStatus: [200, 201],
        });
        await expect(excDialog).not.toBeVisible();
      }

      // 4. Teacher Payouts Export CSV + Settle + Void
      const passedToggle = teacherPanel.locator('[data-label="desk-teacher-card-passed-only"]');
      if (await passedToggle.isVisible().catch(() => false)) {
        await passedToggle.uncheck();
        await passedToggle.check();
      }

      const exportPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET",
        { timeout: 25_000 }
      );
      await teacherPanel.locator('[data-label="desk-export-teacher-payouts"]').click();
      expect((await exportPromise).status()).toBe(200);

      // If teacher has unpaid payout items, settle & immediately void to leave DB clean
      const settleBtn = teacherPanel.locator('[data-label="desk-settle-teacher-payout-btn"]');
      if (await settleBtn.isEnabled().catch(() => false)) {
        await settleBtn.click();
        const settleDialog = page.locator('[data-label="desk-settle-teacher-payout-dialog"]');
        await expect(settleDialog).toBeVisible();

        const modalPassed = settleDialog.locator('[data-label="desk-teacher-passed-periods-toggle"]');
        await modalPassed.uncheck();
        await modalPassed.check();
        await settleDialog.getByRole("button", { name: /Clear/i }).click();
        await settleDialog.getByRole("button", { name: /Select all/i }).click();
        await settleDialog.locator('[data-label="desk-teacher-method-bank_transfer"]').click();
        await settleDialog.locator('[data-label="desk-teacher-payout-notes"]').fill(`E2E Payout ${stamp}`);

        const settleRes = await submitAndAwaitResponse(page, {
          button: settleDialog.locator('[data-label="desk-confirm-settle-teacher-payout"]'),
          urlPattern: /\/api\/payouts\/settle$/,
          method: "POST",
          expectedStatus: 201,
        });
        settledPayoutId = (await settleRes.json())?.payout?.id ?? null;
        await expect(settleDialog).not.toBeVisible();

        if (settledPayoutId) {
          const voidBtn = teacherPanel.locator(`[data-label="desk-void-teacher-payout-${settledPayoutId}"]`);
          await expect(voidBtn).toBeVisible();
          await voidBtn.click();
          const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
          await expect(alertDialog).toBeVisible();
          await submitAndAwaitResponse(page, {
            button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
            urlPattern: new RegExp(`/api/payouts/${settledPayoutId}/void$`),
            method: "POST",
            expectedStatus: 200,
          });
          voidedPayout = true;
        }
      }

      // 5. DeskQuickExpenseCard -> Add Expense -> Verify KPI & cleanup
      const expenseCard = page.locator('[data-label="desk-quick-expense-card"]');
      await expect(expenseCard).toBeVisible();
      await expect(expenseCard.locator('[data-label="desk-expenses-kpi"]')).toBeVisible();
      await expenseCard.locator('[data-label="desk-expense-amount"]').fill("450");
      await expenseCard.locator('[data-label="desk-expense-type"]').selectOption("supplies");
      await expenseCard.locator('[data-label="desk-expense-department"]').selectOption("");
      await expenseCard.locator('[data-label="desk-expense-description"]').fill(`E2E Desk Exp ${stamp}`);

      const expRes = await submitAndAwaitResponse(page, {
        button: expenseCard.locator('[data-label="desk-expense-submit"]'),
        urlPattern: /\/api\/expenses$/,
        method: "POST",
        expectedStatus: 201,
      });
      createdExpenseId = (await expRes.json())?.id ?? null;

      diag.assertClean();
    } finally {
      diag.dispose();
      if (settledPayoutId && !voidedPayout && apiHeaders) {
        await request.post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers: apiHeaders }).catch(() => {});
      }
      if (createdExpenseId && apiHeaders) {
        await request.delete(`${API_URL}/expenses/${createdExpenseId}`, { headers: apiHeaders }).catch(() => {});
      }
      if (createdGroupId && apiHeaders) {
        await request.delete(`${API_URL}/groups/${createdGroupId}`, { headers: apiHeaders }).catch(() => {});
      }
      if (createdUserId && apiHeaders) {
        await request.delete(`${API_URL}/users/${createdUserId}`, { headers: apiHeaders }).catch(() => {});
      }
    }
  });

  test("DeskDawaratPortal: Workshop Filter, Ticket Pay/Cancel, CSV Export & Teacher Payout Settle/Void", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);

    let apiHeaders = null;
    let ticketPayId = null;
    let ticketCancelId = null;
    let settledPayoutId = null;
    let voidedPayout = false;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/principal-desk");
    await waitForAllLoadingDone(page);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    apiHeaders = getApiHeaders(token, schoolId, deptId);

    try {
      await page.locator('[data-label="desk-department-switcher"]').selectOption("");
      await waitForAllLoadingDone(page);

      // Prepare 2 synthetic waiting tickets via API on first seeded Dawarat
      const dRes = await request.get(`${API_URL}/dawarats/all?perPage=20`, { headers: apiHeaders });
      const dList = (await dRes.json())?.data ?? [];
      const stuRes = await request.get(`${API_URL}/students?perPage=10`, { headers: apiHeaders });
      const students = (await stuRes.json())?.data ?? [];

      if (dList.length > 0 && students.length >= 2) {
        const dawaratId = dList[0].id;
        for (const [idx, st] of [students[0], students[1]].entries()) {
          const tkRes = await request.post(`${API_URL}/tickets`, {
            headers: apiHeaders,
            data: {
              dawarat_id: dawaratId,
              student_id: st.id,
              title: `E2E-Desk-Tk-${stamp}-${idx}`,
              price: Number(dList[0].price_per_month ?? 1500),
              status: "waiting",
            },
          });
          if ([200, 201].includes(tkRes.status())) {
            const tkJson = await tkRes.json();
            const id = tkJson?.data?.id ?? tkJson?.id;
            if (idx === 0) ticketPayId = id;
            else ticketCancelId = id;
          }
        }
      }

      // Switch to Dawarat Portal tab
      await page.locator('[data-label="desk-portal-dawarat"]').click();
      await waitForAllLoadingDone(page);

      const portal = page.locator('[data-label="desk-dawarat-portal"]');
      await expect(portal).toBeVisible();
      await assertNoVisualOverflow(page);

      await portal.locator('[data-label="desk-dawarat-refresh"]').click();
      await waitForAllLoadingDone(page);

      const firstWorkshop = portal.locator('[data-label^="desk-dawarat-item-"]').first();
      if (await firstWorkshop.isVisible().catch(() => false)) {
        await firstWorkshop.click();
        const clearBtn = portal.locator('[data-label="desk-clear-dawarat-filter"]');
        if (await clearBtn.isVisible().catch(() => false)) {
          await clearBtn.click();
        }
        await portal.locator('[data-label="desk-dawarat-search"]').fill("zzzz-no-match");
        await portal.locator('[data-label="clear-search"]').click();
      }

      // Ticket filters & search
      await portal.locator('[data-label="desk-ticket-filter-waiting"]').click();
      await portal.locator('[data-label="desk-ticket-filter-paid"]').click();
      await portal.locator('[data-label="desk-ticket-filter-all"]').click();
      await expect(portal.locator('[data-label="desk-dawarat-tickets-table"]')).toBeVisible();

      if (ticketPayId) {
        await submitAndAwaitResponse(page, {
          button: portal.locator(`[data-label="desk-pay-ticket-${ticketPayId}"]`),
          urlPattern: new RegExp(`/api/tickets/${ticketPayId}/pay$`),
          method: "POST",
          expectedStatus: 200,
        });
      }

      if (ticketCancelId) {
        await portal.locator(`[data-label="desk-cancel-ticket-${ticketCancelId}"]`).click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/tickets/${ticketCancelId}/cancel$`),
          method: "DELETE",
          expectedStatus: 200,
        });
        ticketCancelId = null;
      }

      // Export Dawarat Payouts CSV
      const exportPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET",
        { timeout: 25_000 }
      );
      await portal.locator('[data-label="desk-export-dawarat-payouts"]').click();
      expect((await exportPromise).status()).toBe(200);

      await expect(portal.locator('[data-label="desk-dawarat-payouts-table"]')).toBeVisible();
      const settleBtn = portal.locator('[data-label^="desk-settle-dawarat-"]').first();
      if (await settleBtn.isVisible().catch(() => false)) {
        await settleBtn.click();
        const settleDialog = page.locator('[data-label="desk-settle-dawarat-payout-dialog"]');
        await expect(settleDialog).toBeVisible();
        await settleDialog.locator('[data-label="desk-dawarat-method-ccp"]').click();
        await settleDialog.locator('[data-label="desk-dawarat-payout-notes"]').fill(`E2E Dawarat ${stamp}`);

        const settleRes = await submitAndAwaitResponse(page, {
          button: settleDialog.locator('[data-label="desk-confirm-settle-dawarat-payout"]'),
          urlPattern: /\/api\/payouts\/settle$/,
          method: "POST",
          expectedStatus: 201,
        });
        settledPayoutId = (await settleRes.json())?.payout?.id ?? null;
        await expect(settleDialog).not.toBeVisible();
      }

      diag.assertClean();
    } finally {
      diag.dispose();
      if (settledPayoutId && !voidedPayout && apiHeaders) {
        await request.post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers: apiHeaders }).catch(() => {});
      }
      if (ticketPayId && apiHeaders) {
        await request.delete(`${API_URL}/tickets/${ticketPayId}`, { headers: apiHeaders }).catch(() => {});
      }
      if (ticketCancelId && apiHeaders) {
        await request.delete(`${API_URL}/tickets/${ticketCancelId}`, { headers: apiHeaders }).catch(() => {});
      }
    }
  });

  test("DeskLibraryPortal: Inventory Search/Stock Filters, Order Pay, CSV Export & Author Payout Settle/Void", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const extAuthorName = `DeskLibAuth ${stamp}`;
    const prodName = `DeskLibBook ${stamp}`;

    let apiHeaders = null;
    let createdProductId = null;
    let createdOrderId = null;
    let settledPayoutId = null;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/principal-desk");
    await waitForAllLoadingDone(page);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    apiHeaders = getApiHeaders(token, schoolId, deptId);

    try {
      await page.locator('[data-label="desk-department-switcher"]').selectOption("");
      await waitForAllLoadingDone(page);

      // Create synthetic external-author product & pending order via API
      const clientsRes = await request.get(`${API_URL}/clients?role=client&page=1`, { headers: apiHeaders });
      const clientList = (await clientsRes.json())?.data ?? [];
      if (clientList.length > 0) {
        const prodRes = await request.post(`${API_URL}/products`, {
          headers: apiHeaders,
          data: {
            name: prodName,
            purchase_price: 200,
            price: 1000,
            qte: 10,
            ownership_type: "author",
            author_name: extAuthorName,
            author_cut_type: "fixed",
            author_cut_value: 250,
            description: "E2E Desk Library Product",
          },
        });
        if ([200, 201].includes(prodRes.status())) {
          const pj = await prodRes.json();
          createdProductId = pj?.id ?? pj?.product?.id;
        }
        if (createdProductId) {
          const ordRes = await request.post(`${API_URL}/orders/clients/${clientList[0].id}`, {
            headers: apiHeaders,
            data: {
              products: [{ id: createdProductId, qte: 1, price: 1000 }],
              total: 1000,
            },
          });
          if ([200, 201].includes(ordRes.status())) {
            const oj = await ordRes.json();
            createdOrderId = oj?.id ?? oj?.order?.id;
          }
        }
      }

      // Switch to Library Portal
      await page.locator('[data-label="desk-portal-library"]').click();
      await waitForAllLoadingDone(page);

      const portal = page.locator('[data-label="desk-library-portal"]');
      await expect(portal).toBeVisible();
      await assertNoVisualOverflow(page);

      await portal.locator('[data-label="desk-library-refresh"]').click();
      await waitForAllLoadingDone(page);

      // Stock filters & product search
      await portal.locator('[data-label="desk-stock-filter-low"]').click();
      await portal.locator('[data-label="desk-stock-filter-all"]').click();
      if (createdProductId) {
        await portal.locator('[data-label="desk-library-product-search"]').fill(prodName);
        await portal.locator(`[data-label="desk-library-product-${createdProductId}"]`).click();
        await portal.locator('[data-label="clear-search"]').click();
      }

      // Order filters & pay synthetic order
      await portal.locator('[data-label="desk-order-filter-pending"]').click();
      await portal.locator('[data-label="desk-order-filter-paid"]').click();
      await portal.locator('[data-label="desk-order-filter-all"]').click();
      await expect(portal.locator('[data-label="desk-library-orders-table"]')).toBeVisible();

      if (createdOrderId) {
        await portal.locator(`[data-label="desk-pay-order-${createdOrderId}"]`).click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/orders/${createdOrderId}/pay$`),
          method: "POST",
          expectedStatus: 200,
        });
      }

      // Export Author Royalties CSV & Settle Author Payout
      const exportPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET",
        { timeout: 25_000 }
      );
      await portal.locator('[data-label="desk-export-library-payouts"]').click();
      expect((await exportPromise).status()).toBe(200);

      const authorsTable = portal.locator('[data-label="desk-library-authors-table"]');
      await expect(authorsTable).toBeVisible();
      const settleAuthorBtn = authorsTable.locator('[data-label^="desk-settle-author-"]').first();
      if (await settleAuthorBtn.isVisible().catch(() => false)) {
        await settleAuthorBtn.click();
        const settleDialog = page.locator('[data-label="desk-settle-author-payout-dialog"]');
        await expect(settleDialog).toBeVisible();
        await settleDialog.getByRole("button", { name: /Clear/i }).click();
        await settleDialog.getByRole("button", { name: /Select all/i }).click();
        await settleDialog.locator('[data-label="desk-library-method-card"]').click();
        await settleDialog.locator('[data-label="desk-library-payout-notes"]').fill(`E2E Lib ${stamp}`);

        const settleRes = await submitAndAwaitResponse(page, {
          button: settleDialog.locator('[data-label="desk-confirm-settle-author-payout"]'),
          urlPattern: /\/api\/payouts\/settle$/,
          method: "POST",
          expectedStatus: 201,
        });
        settledPayoutId = (await settleRes.json())?.payout?.id ?? null;
        await expect(settleDialog).not.toBeVisible();
      }

      diag.assertClean();
    } finally {
      diag.dispose();
      if (settledPayoutId && apiHeaders) {
        await request.post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers: apiHeaders }).catch(() => {});
      }
      if (createdProductId && !createdOrderId && apiHeaders) {
        await request.delete(`${API_URL}/products/${createdProductId}`, { headers: apiHeaders }).catch(() => {});
      }
    }
  });

  test("DeskELearnPortal: Refresh, CSV Export, Quick Navigations, Row Actions & Plan-Blocked Fallback", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);

      const elearnTab = page.locator('[data-label="desk-portal-elearn"]');
      if (await elearnTab.isVisible().catch(() => false)) {
        await elearnTab.click();
        await waitForAllLoadingDone(page);

        const managePlanBtn = page.locator('[data-label="desk-elearn-manage-plan"]');
        if (await managePlanBtn.isVisible().catch(() => false)) {
          await managePlanBtn.click();
          await page.waitForURL((url) => url.pathname.startsWith("/saas/schools"), { timeout: 15_000 });
        } else {
          const portal = page.locator('[data-label="desk-elearn-portal"]');
          await expect(portal).toBeVisible();
          await assertNoVisualOverflow(page);

          await portal.locator('[data-label="desk-elearn-refresh"]').click();
          await waitForAllLoadingDone(page);

          const exportBtn = portal.locator('[data-label="desk-elearn-export-csv"]');
          if (await exportBtn.isVisible().catch(() => false)) {
            const exportPromise = page.waitForResponse(
              (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET",
              { timeout: 25_000 }
            );
            await exportBtn.click();
            expect((await exportPromise).status()).toBe(200);
          }

          // Check row action buttons if present, then test quick nav buttons
          const openBoard = portal.locator('[data-label^="desk-elearn-open-board-"]').first();
          if (await openBoard.isVisible().catch(() => false)) {
            await openBoard.click();
            await page.waitForURL((url) => url.pathname.startsWith("/elearn/whiteboards/"), { timeout: 15_000 });
            await page.goto("/principal-desk");
            await waitForAllLoadingDone(page);
            await page.locator('[data-label="desk-portal-elearn"]').click();
            await waitForAllLoadingDone(page);
          }

          const joinMeeting = portal.locator('[data-label^="desk-elearn-join-meeting-"]').first();
          if (await joinMeeting.isVisible().catch(() => false)) {
            await joinMeeting.click();
            await page.waitForURL((url) => url.pathname.startsWith("/elearn/meetings/"), { timeout: 15_000 });
            await page.goto("/principal-desk");
            await waitForAllLoadingDone(page);
            await page.locator('[data-label="desk-portal-elearn"]').click();
            await waitForAllLoadingDone(page);
          }

          const editCourse = portal.locator('[data-label^="desk-elearn-edit-course-"]').first();
          if (await editCourse.isVisible().catch(() => false)) {
            await editCourse.click();
            await page.waitForURL((url) => url.pathname.includes("/elearn/courses/"), { timeout: 15_000 });
            await page.goto("/principal-desk");
            await waitForAllLoadingDone(page);
            await page.locator('[data-label="desk-portal-elearn"]').click();
            await waitForAllLoadingDone(page);
          }

          await portal.locator('[data-label="desk-elearn-whiteboards"]').click();
          await page.waitForURL((url) => url.pathname === "/elearn/whiteboards", { timeout: 15_000 });
          await page.goto("/principal-desk");
          await waitForAllLoadingDone(page);
          await page.locator('[data-label="desk-portal-elearn"]').click();
          await waitForAllLoadingDone(page);

          await portal.locator('[data-label="desk-elearn-meetings"]').click();
          await page.waitForURL((url) => url.pathname === "/elearn/meetings", { timeout: 15_000 });
          await page.goto("/principal-desk");
          await waitForAllLoadingDone(page);
          await page.locator('[data-label="desk-portal-elearn"]').click();
          await waitForAllLoadingDone(page);

          await portal.locator('[data-label="desk-elearn-courses"]').click();
          await page.waitForURL((url) => url.pathname === "/elearn/courses", { timeout: 15_000 });
        }
      }

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Cross-School Parent Portal (/parent-portal): Global Top-Up, Child Wallet Deposit, Allocate to School & Pay Checkouts", async ({
    page,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);

    try {
      await loginViaUI(page, ACTORS.parent1);
      await page.goto("/parent-portal");
      await waitForAllLoadingDone(page);

      const portalPage = page.locator('[data-label="parent-portal-page"]');
      await expect(portalPage).toBeVisible();
      await assertNoVisualOverflow(page);

      const globalCard = page.locator('[data-label="parent-global-wallet"]');
      await expect(globalCard).toBeVisible();
      const beforeGlobal = parseDzdNumber(await globalCard.textContent());

      // 1. Global Parent Wallet Top-Up
      await page.locator('[data-label="parent-global-topup-btn"]').click();
      const topupDialog = page.locator('[data-label="parent-global-topup-dialog"]');
      await expect(topupDialog).toBeVisible();
      await topupDialog.locator('[data-label="parent-global-topup-amount"]').fill("2000");
      await topupDialog.locator('[data-label="parent-global-topup-method"]').selectOption("ccp");
      await submitAndAwaitResponse(page, {
        button: topupDialog.locator('[data-label="parent-global-topup-confirm"]'),
        urlPattern: /\/api\/parent\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(topupDialog).not.toBeVisible();

      const afterTopupGlobal = parseDzdNumber(await globalCard.textContent());
      expect(afterTopupGlobal).toBeGreaterThanOrEqual(beforeGlobal + 2000);

      // 2. Child Section: Deposit to Child School Wallet & Allocate from Global Wallet
      const firstChild = page.locator('[data-label^="parent-child-"]').first();
      await expect(firstChild).toBeVisible();

      const depositBtn = firstChild.locator('[data-label^="parent-deposit-"]').first();
      await depositBtn.click();
      const depositDialog = page.locator('[data-label="parent-deposit-dialog"]');
      await expect(depositDialog).toBeVisible();
      await depositDialog.locator('[data-label="parent-deposit-amount"]').fill("500");
      await depositDialog.locator('[data-label="parent-deposit-method"]').selectOption("baridimob");
      await depositDialog.locator('[data-label="parent-deposit-auto-settle"]').uncheck();
      await submitAndAwaitResponse(page, {
        button: depositDialog.locator('[data-label="parent-deposit-confirm"]'),
        urlPattern: /\/api\/parent\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(depositDialog).not.toBeVisible();

      const allocateBtn = firstChild.locator('[data-label^="parent-allocate-"]').first();
      await expect(allocateBtn).toBeVisible();
      await allocateBtn.click();
      const allocateDialog = page.locator('[data-label="parent-allocate-dialog"]');
      await expect(allocateDialog).toBeVisible();
      await allocateDialog.locator('[data-label="parent-allocate-amount"]').fill("500");
      await allocateDialog.locator('[data-label="parent-allocate-auto-settle"]').uncheck();
      await submitAndAwaitResponse(page, {
        button: allocateDialog.locator('[data-label="parent-allocate-confirm"]'),
        urlPattern: /\/api\/parent\/wallet\/allocate$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(allocateDialog).not.toBeVisible();

      const afterAllocateGlobal = parseDzdNumber(await globalCard.textContent());
      expect(afterAllocateGlobal).toBeLessThan(afterTopupGlobal);

      // 3. Pay checkouts (from child wallet or parent global wallet) when unpaid checkouts exist
      const payChildBtn = page.locator('[data-label^="parent-pay-"]:not([data-label^="parent-pay-global-"])').first();
      if (await payChildBtn.isVisible().catch(() => false)) {
        await payChildBtn.click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: /\/api\/parent\/checkouts\/pay$/,
          method: "POST",
          expectedStatus: 200,
        });
      }

      const payGlobalBtn = page.locator('[data-label^="parent-pay-global-"]').first();
      if (await payGlobalBtn.isVisible().catch(() => false)) {
        await payGlobalBtn.click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: /\/api\/parent\/checkouts\/pay$/,
          method: "POST",
          expectedStatus: 200,
        });
      }

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Cross-School Student Portal (/my-portal): Wallets & All 4 Cross-School Tabs", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await loginViaUI(page, ACTORS.student1);
      await page.goto("/my-portal");
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="my-portal-page"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      await page.locator('[data-label="my-portal-tab-groups"]').click();
      await expect(page.locator('[data-label="my-portal-groups-table"]')).toBeVisible();

      await page.locator('[data-label="my-portal-tab-library"]').click();
      await expect(page.locator('[data-label="my-portal-library-table"]')).toBeVisible();

      await page.locator('[data-label="my-portal-tab-dawarat"]').click();
      await expect(page.locator('[data-label="my-portal-dawarat-table"]')).toBeVisible();

      await page.locator('[data-label="my-portal-tab-elearn"]').click();
      await expect(page.locator('[data-label="my-portal-elearn-table"]')).toBeVisible();

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
