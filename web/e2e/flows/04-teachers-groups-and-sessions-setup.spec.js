import {
  assertDialogViewportBounds,
  attachDiagnostics,
  expect,
  futureIso,
  getActiveSchoolActor,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanSelect,
  humanSelectDropdown,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  test,
  todayIso,
  updateFlowState,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 04 — Teachers, Groups (Fixed/Percentage Cuts & Cycles) & Sessions (409 Conflict Guard)", () => {
  test("Setup Teachers, Groups with distinct cuts/intervals, and Weekly + Future Sessions with 409 room conflict resolution", async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const diag = attachDiagnostics(page, { allowStatuses: [409] });
    const actor = getActiveSchoolActor();
    const stamp = Date.now().toString().slice(-6);

    const t1First = `ProfOne${stamp}`;
    const t1Email = `flow.t1.${stamp}@niro.test`;
    const t2First = `ProfTwo${stamp}`;
    const t2Email = `flow.t2.${stamp}@niro.test`;
    const fixedGroupName = `Flow Fixed ${stamp}`;
    const pctGroupName = `Flow Pct ${stamp}`;
    const futureDate = futureIso(30 + (Number(stamp) % 20));
    const todayDate = todayIso();

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      // 1. Teachers Setup (/teachers)
      await humanClickSidebar(page, "/teachers");

      // Teacher 1 (65% cut)
      await humanClick(page, page.locator('[data-label="add-teacher-btn"]'));
      const tDialog = page.locator('[data-label="teacher-form-dialog"]');
      await expect(tDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="teacher-lastname-input"]'), "Mansouri");
      await humanType(page, page.locator('[data-label="teacher-firstname-input"]'), t1First);
      await humanType(page, page.locator('[data-label="teacher-birthdate-input"]'), "1986-06-18");
      await humanType(page, page.locator('[data-label="teacher-birthplace-input"]'), "Oran");
      await humanType(page, page.locator('[data-label="teacher-address-input"]'), "Hai Yasmine");
      await humanSelect(page, page.locator('[data-label="teacher-gender-select"]'), "male");
      await humanType(page, page.locator('[data-label="teacher-percentage-input"]'), "65");
      await humanType(page, page.locator('[data-label="teacher-phone-1"]'), "0555223344");
      await humanType(page, page.locator('[data-label="teacher-email-input"]'), t1Email);
      await humanSelect(page, page.locator('[data-label="teacher-levels-select"]'), "higher education");
      await humanSelectDropdown(page, tDialog, "teacher-module", "Math", /Math/i);
      const t1Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="teacher-form-submit-btn"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const t1UserId = (await t1Res.json())?.id;
      expect(t1UserId).toBeTruthy();

      // Teacher 2 (70% cut)
      await humanClick(page, page.locator('[data-label="add-teacher-btn"]'));
      await expect(tDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="teacher-lastname-input"]'), "Zerrouki");
      await humanType(page, page.locator('[data-label="teacher-firstname-input"]'), t2First);
      await humanType(page, page.locator('[data-label="teacher-birthdate-input"]'), "1989-11-05");
      await humanType(page, page.locator('[data-label="teacher-birthplace-input"]'), "Algiers");
      await humanType(page, page.locator('[data-label="teacher-address-input"]'), "Kouba");
      await humanSelect(page, page.locator('[data-label="teacher-gender-select"]'), "female");
      await humanType(page, page.locator('[data-label="teacher-percentage-input"]'), "70");
      await humanType(page, page.locator('[data-label="teacher-phone-1"]'), "0555334455");
      await humanType(page, page.locator('[data-label="teacher-email-input"]'), t2Email);
      await humanSelect(page, page.locator('[data-label="teacher-levels-select"]'), "higher education");
      await humanSelectDropdown(page, tDialog, "teacher-module", "Phys", /Phys/i);
      const t2Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="teacher-form-submit-btn"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const t2UserId = (await t2Res.json())?.id;

      // 2. Groups Setup (/groups)
      await humanClickSidebar(page, "/groups");

      // Group 1: Fixed Cut per_session + Monthly (4 sessions, 4000 DZD)
      await humanClick(page, page.locator('[data-label="add-group-btn"]'));
      const gDialog = page.locator('[data-label="group-form-dialog"]');
      await assertDialogViewportBounds(page, gDialog);
      await humanType(page, page.locator('[data-label="group-name-input"]'), fixedGroupName);
      await humanSelectDropdown(page, gDialog, "group-teacher", "", t1First);
      await humanSelectDropdown(page, gDialog, "group-module", "", null);
      await humanSelectDropdown(page, gDialog, "group-level", "", null);
      await humanSelect(page, page.locator('[data-label="group-type-select"]'), "normal");
      await humanClick(page, page.locator('[data-label="group-cut-type-fixed"]'));
      await humanType(page, page.locator('[data-label="group-fixed-cut"]'), "1500");
      await humanSelect(page, page.locator('[data-label="group-fixed-scope"]'), "per_session");
      await humanType(page, page.locator('[data-label="group-nb-session-input"]'), "4");
      await humanType(page, page.locator('[data-label="group-capacity-input"]'), "20");
      await humanType(page, page.locator('[data-label="group-price-input"]'), "4000");
      await humanSelect(page, page.locator('[data-label="group-billing-interval"]'), "monthly");

      const fixedRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="group-next"]'),
        urlPattern: /\/api\/groups$/,
        method: "POST",
        expectedStatus: 200,
      });
      const fixedGroupId = (await fixedRes.json())?.id;
      expect(fixedGroupId).toBeTruthy();
      await humanClick(page, page.locator('[data-label="group-save"]'));
      await expect(gDialog).not.toBeVisible();

      // Group 2: Percentage Cut 60% + Custom 5 Weeks
      await humanClick(page, page.locator('[data-label="add-group-btn"]'));
      await expect(gDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="group-name-input"]'), pctGroupName);
      await humanSelectDropdown(page, gDialog, "group-teacher", "", t2First);
      await humanSelectDropdown(page, gDialog, "group-module", "", null);
      await humanSelectDropdown(page, gDialog, "group-level", "", null);
      await humanSelect(page, page.locator('[data-label="group-type-select"]'), "special");
      await humanClick(page, page.locator('[data-label="group-cut-type-percentage"]'));
      await humanType(page, page.locator('[data-label="group-percentage"]'), "60");
      await humanType(page, page.locator('[data-label="group-nb-session-input"]'), "5");
      await humanType(page, page.locator('[data-label="group-capacity-input"]'), "15");
      await humanType(page, page.locator('[data-label="group-price-input"]'), "5000");
      await humanSelect(page, page.locator('[data-label="group-billing-interval"]'), "custom_weeks");
      await humanType(page, page.locator('[data-label="group-billing-interval-count"]'), "5");

      const pctRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="group-next"]'),
        urlPattern: /\/api\/groups$/,
        method: "POST",
        expectedStatus: 200,
      });
      const pctGroupId = (await pctRes.json())?.id;
      await humanClick(page, page.locator('[data-label="group-save"]'));
      await expect(gDialog).not.toBeVisible();

      // 3. Sessions Setup (/sessions): Today Weekly Session + Future Room A1 vs Overlap 409 -> Resolve A2
      await humanClickSidebar(page, "/sessions");
      await humanClick(page, page.locator('[data-label="sessions-tab-edit"]'));
      await waitForAllLoadingDone(page);

      const sessionDialog = page.locator('[data-label="session-form-dialog"]');

      // Today's repeating weekly session for Group 1 in Room A2
      await humanClick(page, page.locator('[data-label="schedule-session-btn"]'));
      await expect(sessionDialog).toBeVisible();
      await humanSelect(page, page.locator('[data-label="session-classroom-select"]'), "A2");
      await humanType(page, page.locator('[data-label="session-date-input"]'), todayDate);
      await humanType(page, page.locator('[data-label="session-start-time-input"]'), "14:00");
      await humanType(page, page.locator('[data-label="session-end-time-input"]'), "15:30");
      await humanSelectDropdown(page, sessionDialog, "session-group", fixedGroupName, fixedGroupName);
      await humanSelect(page, page.locator('[data-label="session-repeating-select"]'), "weekly");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: `/api/groups/${fixedGroupId}/sessions`,
        method: "POST",
        expectedStatus: 200,
      });

      // Future session for Group 1 in Room A1
      await humanClick(page, page.locator('[data-label="schedule-session-btn"]'));
      await humanSelect(page, page.locator('[data-label="session-classroom-select"]'), "A1");
      await humanType(page, page.locator('[data-label="session-date-input"]'), futureDate);
      await humanType(page, page.locator('[data-label="session-start-time-input"]'), "09:00");
      await humanType(page, page.locator('[data-label="session-end-time-input"]'), "10:30");
      await humanSelectDropdown(page, sessionDialog, "session-group", fixedGroupName, fixedGroupName);
      await humanSelect(page, page.locator('[data-label="session-repeating-select"]'), "once");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: `/api/groups/${fixedGroupId}/sessions`,
        method: "POST",
        expectedStatus: 200,
      });

      // Overlapping Group 2 in same Room A1 -> asserts 409 Conflict Banner -> Switch Room A2 -> 200
      await humanClick(page, page.locator('[data-label="schedule-session-btn"]'));
      await humanSelect(page, page.locator('[data-label="session-classroom-select"]'), "A1");
      await humanType(page, page.locator('[data-label="session-date-input"]'), futureDate);
      await humanType(page, page.locator('[data-label="session-start-time-input"]'), "09:30");
      await humanType(page, page.locator('[data-label="session-end-time-input"]'), "11:00");
      await humanSelectDropdown(page, sessionDialog, "session-group", pctGroupName, pctGroupName);
      await humanSelect(page, page.locator('[data-label="session-repeating-select"]'), "once");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: `/api/groups/${pctGroupId}/sessions`,
        method: "POST",
        expectedStatus: 409,
      });
      await expect(page.locator('[data-label="session-conflict-banner"]')).toBeVisible();

      await humanSelect(page, page.locator('[data-label="session-classroom-select"]'), "A2");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: `/api/groups/${pctGroupId}/sessions`,
        method: "POST",
        expectedStatus: 200,
      });

      updateFlowState({
        teacher1First: t1First,
        teacher1Email: t1Email,
        teacher1UserId: t1UserId,
        teacher2First: t2First,
        teacher2UserId: t2UserId,
        fixedGroupName,
        fixedGroupId,
        pctGroupName,
        pctGroupId,
      });

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
