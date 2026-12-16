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

async function selectFromDropdown(page, baseLabel, searchTerm, optionTextPattern) {
  await page.locator(`[data-label="${baseLabel}-trigger"]`).click();
  const menu = page.locator(`[data-label="${baseLabel}-menu"]`);
  await expect(menu).toBeVisible();
  if (searchTerm) {
    await menu.locator(`[data-label="${baseLabel}-search"]`).fill(searchTerm);
  }
  const option = optionTextPattern
    ? menu.locator('button[role="option"]', { hasText: optionTextPattern }).first()
    : menu.locator('button[role="option"]').first();
  await expect(option).toBeVisible();
  await option.click();
}

test.describe.serial("Feature 3B: School Academic Setup (Levels, Teachers, Groups, Sessions & 409 Room Conflict)", () => {
  test.skip(IS_PROD_SAFE, "Mutating suite skipped in prod-safe mode");
  test("Levels & Teachers setup with default cut, levels, and modules on /levels and /teachers", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const teacherEmail = `e2e.prof.${stamp}@niro.test`;
    const teacherFirst = `Prof${stamp}`;
    const teacherLast = "Merabet";

    await loginViaUI(page, ACTORS.school1Admin);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));

    // 1. Levels CRUD on /levels
    await page.goto("/levels");
    await waitForAllLoadingDone(page);

    const levelsTable = page.locator('[data-label="levels-table"]');
    await expect(levelsTable).toBeVisible();
    await assertNoVisualOverflow(page);

    await page.locator('[data-label="add-level-btn"]').click();
    const levelDialog = page.locator('[data-label="level-form-dialog"]');
    await expect(levelDialog).toBeVisible();

    await page.locator('[data-label="level-education-select"]').selectOption("higher education");
    await page.locator('[data-label="level-year-select"]').selectOption("5");

    await submitAndAwaitResponse(page, {
      button: page.locator('[data-label="level-form-submit-btn"]'),
      urlPattern: /\/api\/levels$/,
      method: "POST",
      expectedStatus: 200,
    });
    await expect(levelDialog).not.toBeVisible();

    // Verify new level row & test edit (5 -> 4)
    const levelsListRes = await request.get(`${API_URL}/levels?perPage=100`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-School-Id": schoolId,
        ...(deptId ? { "X-Department-Id": deptId } : {}),
        Accept: "application/json",
      },
    });
    expect(levelsListRes.status()).toBe(200);
    const levelsJson = await levelsListRes.json();
    const createdLevel = (levelsJson.data || []).find(
      (l) => l.education === "higher education" && Number(l.year) === 5
    );
    expect(createdLevel).toBeTruthy();

    // Increase per-page to All so our created level is guaranteed visible in the first table page
    const allOptVal = await page
      .locator('[data-label="levels-per-page-select"] option')
      .first()
      .getAttribute("value");
    if (allOptVal) {
      await page.locator('[data-label="levels-per-page-select"]').selectOption(allOptVal);
      await waitForAllLoadingDone(page);
    }

    await page.locator(`[data-label="edit-level-${createdLevel.id}"]`).click();
    await expect(levelDialog).toBeVisible();
    await page.locator('[data-label="level-year-select"]').selectOption("4");
    await submitAndAwaitResponse(page, {
      button: page.locator('[data-label="level-form-submit-btn"]'),
      urlPattern: new RegExp(`/api/levels/${createdLevel.id}$`),
      method: "PUT",
      expectedStatus: 200,
    });
    await expect(levelDialog).not.toBeVisible();

    // 2. Teacher creation on /teachers with default percentage cut, levels, and modules
    await page.goto("/teachers");
    await waitForAllLoadingDone(page);

    const teachersTable = page.locator('[data-label="teachers-table"]');
    await expect(teachersTable).toBeVisible();

    await page.locator('[data-label="add-teacher-btn"]').click();
    const teacherDialog = page.locator('[data-label="teacher-form-dialog"]');
    await expect(teacherDialog).toBeVisible();

    await page.locator('[data-label="teacher-lastname-input"]').fill(teacherLast);
    await page.locator('[data-label="teacher-firstname-input"]').fill(teacherFirst);
    await page.locator('[data-label="teacher-birthdate-input"]').fill("1987-06-18");
    await page.locator('[data-label="teacher-birthplace-input"]').fill("Oran");
    await page.locator('[data-label="teacher-address-input"]').fill("Hai Yasmine");
    await page.locator('[data-label="teacher-gender-select"]').selectOption("male");
    await page.locator('[data-label="teacher-percentage-input"]').fill("65");
    await page.locator('[data-label="teacher-phone-1"]').fill("0555223344");
    await page.locator('[data-label="teacher-email-input"]').fill(teacherEmail);
    await page.locator('[data-label="teacher-levels-select"]').selectOption("higher education");
    await selectFromDropdown(page, "teacher-module", "Math", /Math/i);

    const createTeacherRes = await submitAndAwaitResponse(page, {
      button: page.locator('[data-label="teacher-form-submit-btn"]'),
      urlPattern: /\/api\/users$/,
      method: "POST",
      expectedStatus: 201,
    });
    const createdTeacherUser = await createTeacherRes.json();
    const createdTeacherUserId = createdTeacherUser?.id;
    expect(createdTeacherUserId).toBeTruthy();
    await expect(teacherDialog).not.toBeVisible();

    await page.locator("#teachers-search").fill(teacherEmail);
    const teacherRow = teachersTable.locator("tbody tr", { hasText: teacherEmail });
    await expect(teacherRow).toBeVisible();
    await expect(
      teacherRow.locator(`[data-label="teacher-cut-badge-${createdTeacherUserId}"]`)
    ).toContainText("65%");

    // Clean up test teacher & test level from test 1 before test 2
    await page.locator(`[data-label="delete-teacher-${createdTeacherUserId}"]`).click();
    const deleteConfirm = page.locator('[data-label="niro-alert-dialog"]');
    await expect(deleteConfirm).toBeVisible();
    await submitAndAwaitResponse(page, {
      button: deleteConfirm.locator('[data-label="niro-alert-confirm"]'),
      urlPattern: new RegExp(`/api/users/${createdTeacherUserId}$`),
      method: "DELETE",
      expectedStatus: 200,
    });
    await expect(teachersTable.locator("tbody tr", { hasText: teacherEmail })).toHaveCount(0);

    await page.goto("/levels");
    await waitForAllLoadingDone(page);
    const allVal2 = await page
      .locator('[data-label="levels-per-page-select"] option')
      .first()
      .getAttribute("value");
    if (allVal2) {
      await page.locator('[data-label="levels-per-page-select"]').selectOption(allVal2);
      await waitForAllLoadingDone(page);
    }
    await page.locator(`[data-label="delete-level-${createdLevel.id}"]`).click();
    await expect(deleteConfirm).toBeVisible();
    await submitAndAwaitResponse(page, {
      button: deleteConfirm.locator('[data-label="niro-alert-confirm"]'),
      urlPattern: new RegExp(`/api/levels/${createdLevel.id}$`),
      method: "DELETE",
      expectedStatus: 200,
    });

    await assertNoVisualOverflow(page);
    diag.assertClean();
    diag.dispose();
  });

  test("Groups (fixed/percentage cuts + billing intervals) and Cross-Department 409 Room Conflict Guard on /groups and /sessions", async ({
    page,
    request,
  }) => {
    // Allow expected 409 conflict status during intentional collision verification
    const diag = attachDiagnostics(page, { allowStatuses: [409] });
    const stamp = Date.now().toString().slice(-6);
    const fixedGroupName = `E2E Fixed ${stamp}`;
    const pctGroupName = `E2E Pct ${stamp}`;
    const uniqueDay = String((Number(stamp) % 27) + 1).padStart(2, "0");
    const sessionDate = `2027-06-${uniqueDay}`;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/groups");
    await waitForAllLoadingDone(page);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    const createdSessionIds = [];
    const createdGroupIds = [];

    try {
      const groupsTable = page.locator('[data-label="groups-table"]');
      await expect(groupsTable).toBeVisible();
      await assertNoVisualOverflow(page);

      // 1. Create Fixed Cut + Custom Weeks group via UI
      await page.locator('[data-label="add-group-btn"]').click();
      const groupDialog = page.locator('[data-label="group-form-dialog"]');
      await expect(groupDialog).toBeVisible();

      await page.locator('[data-label="group-name-input"]').fill(fixedGroupName);
      await selectFromDropdown(page, "group-teacher", "", null);
      await selectFromDropdown(page, "group-module", "", null);
      await selectFromDropdown(page, "group-level", "", null);
      await page.locator('[data-label="group-type-select"]').selectOption("normal");
      await page.locator('[data-label="group-cut-type-fixed"]').click();
      await page.locator('[data-label="group-fixed-cut"]').fill("1500");
      await page.locator('[data-label="group-fixed-scope"]').selectOption("per_session");
      await page.locator('[data-label="group-nb-session-input"]').fill("6");
      await page.locator('[data-label="group-capacity-input"]').fill("20");
      await page.locator('[data-label="group-price-input"]').fill("5000");
      await page.locator('[data-label="group-billing-interval"]').selectOption("custom_weeks");
      await page.locator('[data-label="group-billing-interval-count"]').fill("5");

      const fixedCreateRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="group-next"]'),
        urlPattern: /\/api\/groups$/,
        method: "POST",
        expectedStatus: 200,
      });
      const fixedGroup = await fixedCreateRes.json();
      expect(fixedGroup?.id).toBeTruthy();
      createdGroupIds.push(fixedGroup.id);

      await page.locator('[data-label="group-save"]').click();
      await expect(groupDialog).not.toBeVisible();

      await page.locator("#groups-search").fill(fixedGroupName);
      await waitForAllLoadingDone(page);
      const fixedRow = groupsTable.locator("tbody tr", { hasText: fixedGroupName });
      await expect(fixedRow).toBeVisible();
      await expect(fixedRow.locator(`[data-label="group-cut-badge-${fixedGroup.id}"]`)).toContainText(
        /1,500|1 500|1500/
      );
      await expect(
        fixedRow.locator(`[data-label="group-interval-badge-${fixedGroup.id}"]`)
      ).toContainText("5w");

      // 2. Create Percentage Cut + Monthly group via UI
      await page.locator('[data-label="add-group-btn"]').click();
      await expect(groupDialog).toBeVisible();

      await page.locator('[data-label="group-name-input"]').fill(pctGroupName);
      await selectFromDropdown(page, "group-teacher", "", null);
      await selectFromDropdown(page, "group-module", "", null);
      await selectFromDropdown(page, "group-level", "", null);
      await page.locator('[data-label="group-type-select"]').selectOption("special");
      await page.locator('[data-label="group-cut-type-percentage"]').click();
      await page.locator('[data-label="group-percentage"]').fill("60");
      await page.locator('[data-label="group-nb-session-input"]').fill("4");
      await page.locator('[data-label="group-capacity-input"]').fill("15");
      await page.locator('[data-label="group-price-input"]').fill("3500");
      await page.locator('[data-label="group-billing-interval"]').selectOption("monthly");

      const pctCreateRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="group-next"]'),
        urlPattern: /\/api\/groups$/,
        method: "POST",
        expectedStatus: 200,
      });
      const pctGroup = await pctCreateRes.json();
      expect(pctGroup?.id).toBeTruthy();
      createdGroupIds.push(pctGroup.id);

      await page.locator('[data-label="group-save"]').click();
      await expect(groupDialog).not.toBeVisible();

      // 3. Navigate to /sessions and verify Cross-Department Classroom Conflict Guard (409 -> banner -> resolve in A2)
      await page.goto("/sessions");
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="sessions-tab-edit"]').click();
      await waitForAllLoadingDone(page);

      // Book Room A1 for Fixed Group on unique future date 09:00-10:30
      await page.locator('[data-label="schedule-session-btn"]').click();
      const sessionDialog = page.locator('[data-label="session-form-dialog"]');
      await expect(sessionDialog).toBeVisible();

      await page.locator('[data-label="session-classroom-select"]').selectOption("A1");
      await page.locator('[data-label="session-date-input"]').fill(sessionDate);
      await page.locator('[data-label="session-start-time-input"]').fill("09:00");
      await page.locator('[data-label="session-end-time-input"]').fill("10:30");
      await selectFromDropdown(page, "session-group", fixedGroupName, fixedGroupName);
      await page.locator('[data-label="session-repeating-select"]').selectOption("once");

      const roomDeptSelect = page.locator('[data-label="session-room-department-select"]');
      if ((await roomDeptSelect.locator("option").count()) > 1) {
        const deptVal = await roomDeptSelect.locator("option").nth(1).getAttribute("value");
        await roomDeptSelect.selectOption(deptVal);
      }

      const session1Res = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${fixedGroup.id}/sessions$`),
        method: "POST",
        expectedStatus: 200,
      });
      const session1 = await session1Res.json();
      if (session1?.id) createdSessionIds.push(session1.id);
      await expect(sessionDialog).not.toBeVisible();

      // Attempt overlapping booking in SAME Room A1 for Pct Group -> expects 409 + conflict banner
      await page.locator('[data-label="schedule-session-btn"]').click();
      await expect(sessionDialog).toBeVisible();

      await page.locator('[data-label="session-classroom-select"]').selectOption("A1");
      await page.locator('[data-label="session-date-input"]').fill(sessionDate);
      await page.locator('[data-label="session-start-time-input"]').fill("09:30");
      await page.locator('[data-label="session-end-time-input"]').fill("11:00");
      await selectFromDropdown(page, "session-group", pctGroupName, pctGroupName);
      await page.locator('[data-label="session-repeating-select"]').selectOption("once");

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${pctGroup.id}/sessions$`),
        method: "POST",
        expectedStatus: 409,
      });

      const conflictBanner = page.locator('[data-label="session-conflict-banner"]');
      await expect(conflictBanner).toBeVisible();
      await expect(conflictBanner).toContainText("A1");
      await expect(conflictBanner).toContainText(fixedGroupName);

      // Resolve conflict cleanly by switching to Room A2 -> expects 200
      await page.locator('[data-label="session-classroom-select"]').selectOption("A2");
      const session2Res = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${pctGroup.id}/sessions$`),
        method: "POST",
        expectedStatus: 200,
      });
      const session2 = await session2Res.json();
      if (session2?.id) createdSessionIds.push(session2.id);
      await expect(sessionDialog).not.toBeVisible();

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
      const apiHeaders = {
        Authorization: `Bearer ${token}`,
        "X-School-Id": schoolId,
        ...(deptId ? { "X-Department-Id": deptId } : {}),
        Accept: "application/json",
      };
      for (const sid of createdSessionIds) {
        await request.delete(`${API_URL}/sessions/${sid}`, { headers: apiHeaders }).catch(() => {});
      }
      for (const gid of createdGroupIds) {
        await request.delete(`${API_URL}/groups/${gid}`, { headers: apiHeaders }).catch(() => {});
      }
    }
  });
});
