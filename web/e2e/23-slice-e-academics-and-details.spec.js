import { expect, test } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  logoutViaUI,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

function authHeaders(token, schoolId, deptId) {
  return {
    Authorization: `Bearer ${token}`,
    "X-School-Id": schoolId,
    ...(deptId ? { "X-Department-Id": deptId } : {}),
    Accept: "application/json",
  };
}

async function getAuthContext(page) {
  return page.evaluate(() => ({
    token: window.localStorage.getItem("token"),
    schoolId: window.localStorage.getItem("active_school_id"),
    deptId: window.localStorage.getItem("active_department_id"),
  }));
}

async function selectFromDropdown(page, baseLabel, searchTerm, optionTextPattern) {
  const trigger = page.locator(`[data-label="${baseLabel}-trigger"]`);
  await expect(trigger).toBeVisible();
  await trigger.click();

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

function formatDateYMD(offsetDays = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function getTimelineLaneByResourceId(page, resourceId) {
  return page.locator(`td.fc-timeline-lane[data-resource-id="${resourceId}"]`);
}

test.describe.serial("Slice E: Levels, Groups, Sessions & Attendance + Detail Pages", () => {
  test("Read-only (prod-safe): staff /levels & /levels/:id search, pagination, sorting, and detail navigation", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      const { token, schoolId, deptId } = await getAuthContext(page);
      const headers = authHeaders(token, schoolId, deptId);

      // --- /levels ---
      const levelsInitResPromise = page.waitForResponse(
        (res) => res.url().includes("/api/levels") && res.request().method() === "GET"
      );
      await page.goto("/levels");
      const levelsInitRes = await levelsInitResPromise;
      expect(levelsInitRes.status()).toBe(200);
      await waitForAllLoadingDone(page);

      const levelsTable = page.locator('[data-label="levels-table"]');
      await expect(levelsTable).toBeVisible();
      await assertNoVisualOverflow(page);

      // Search & clear search
      const levelsSearch = page.locator('[data-label="levels-table-search"]');
      await expect(levelsSearch).toBeVisible();
      const searchLevelsRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/levels") &&
          res.url().includes("search=NoSuchLevelXYZ") &&
          res.request().method() === "GET"
      );
      await levelsSearch.fill("NoSuchLevelXYZ");
      expect((await searchLevelsRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const clearLevelsSearchRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/levels") &&
          !res.url().includes("NoSuchLevelXYZ") &&
          res.request().method() === "GET"
      );
      await levelsTable.locator('[data-label="clear-search"]').click();
      expect((await clearLevelsSearchRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Per-page selector across 5, 10, 20, 50, all
      const perPageSelect = page.locator('[data-label="levels-per-page-select"]');
      for (const val of ["10", "20", "50", "all", "5"]) {
        const perPageRes = page.waitForResponse(
          (res) => res.url().includes("/api/levels") && res.request().method() === "GET"
        );
        await perPageSelect.selectOption(val);
        expect((await perPageRes).status()).toBe(200);
        await waitForAllLoadingDone(page);
      }

      // Sortable headers (Education, Year, Specialty)
      for (const colHeader of ["Education", "Year", "Specialty"]) {
        const sortBtn = levelsTable.locator(`thead th[data-label="${colHeader}"] button`);
        await expect(sortBtn).toBeVisible();
        const sortRes = page.waitForResponse(
          (res) => res.url().includes("/api/levels") && res.request().method() === "GET"
        );
        await sortBtn.click();
        expect((await sortRes).status()).toBe(200);
        await waitForAllLoadingDone(page);
      }

      // Pagination Previous/Next buttons if multiple pages exist
      const nextBtn = levelsTable.getByRole("button", { name: /^Next$/i });
      const prevBtn = levelsTable.getByRole("button", { name: /^Previous$/i });
      await expect(prevBtn).toBeDisabled();
      if (await nextBtn.isEnabled()) {
        const page2Res = page.waitForResponse(
          (res) =>
            res.url().includes("/api/levels") &&
            res.url().includes("page=2") &&
            res.request().method() === "GET"
        );
        await nextBtn.click();
        expect((await page2Res).status()).toBe(200);
        await waitForAllLoadingDone(page);
        await expect(prevBtn).toBeEnabled();

        const page1Res = page.waitForResponse(
          (res) =>
            res.url().includes("/api/levels") &&
            res.url().includes("page=1") &&
            res.request().method() === "GET"
        );
        await prevBtn.click();
        expect((await page1Res).status()).toBe(200);
        await waitForAllLoadingDone(page);
      }

      // Switch to all levels and find a level (prefer one that has groups for /levels/:id check)
      await perPageSelect.selectOption("all");
      await waitForAllLoadingDone(page);

      const allGroupsApi = await request.get(`${API_URL}/groups/all`, { headers });
      expect(allGroupsApi.status()).toBe(200);
      const allGroupsList = await allGroupsApi.json();
      const firstExistingGroup = Array.isArray(allGroupsList)
        ? allGroupsList[0]
        : allGroupsList?.data?.[0];

      // Click level row -> /levels/:id
      const targetLevelId = firstExistingGroup?.level_id;
      const levelDetailResPromise = page.waitForResponse(
        (res) => /\/api\/levels\/[^/?]+$/.test(res.url()) && res.request().method() === "GET"
      );
      if (targetLevelId) {
        const targetRow = levelsTable.locator(`tbody tr[data-row-key="${targetLevelId}"]`);
        if ((await targetRow.count()) > 0) {
          await targetRow.click();
        } else {
          await levelsTable.locator("tbody tr[data-row-key]").first().click();
        }
      } else {
        await levelsTable.locator("tbody tr[data-row-key]").first().click();
      }
      expect((await levelDetailResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/levels\/[^/]+$/);

      // --- /levels/:id ---
      const summaryDl = page.locator("dl");
      await expect(summaryDl).toBeVisible();
      await expect(summaryDl).toContainText("Education");
      await expect(summaryDl).toContainText("Year");
      await expect(summaryDl).toContainText("Specialty");
      await expect(page.getByText(/\d+\s+assigned/i)).toBeVisible();
      await assertNoVisualOverflow(page);

      const levelGroupsSearch = page.locator("#level-groups-search");
      await expect(levelGroupsSearch).toBeVisible();
      await levelGroupsSearch.fill("NoSuchAssignedGroupXYZ999");
      await expect(page.getByText(/No matching groups found\./i)).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();

      // Click a group row if any exist -> /groups/:id, then verify Return to Levels
      const levelGroupRows = page.locator('tbody tr[data-row-key]');
      if ((await levelGroupRows.count()) > 0 && (await levelGroupRows.first().locator("td").count()) > 1) {
        await levelGroupRows.first().click();
        await waitForAllLoadingDone(page);
        await expect(page).toHaveURL(/\/groups\/[^/]+$/);
        await page.goBack();
        await waitForAllLoadingDone(page);
        await expect(page).toHaveURL(/\/levels\/[^/]+$/);
      }

      await page.getByRole("button", { name: /Return to Levels/i }).click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/levels$/);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Read-only (prod-safe): staff /groups, /groups/:id, /sessions & /attendance filters, sorting, tabs & calendars", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      const { token, schoolId, deptId } = await getAuthContext(page);
      const headers = authHeaders(token, schoolId, deptId);

      const allGroupsApi = await request.get(`${API_URL}/groups/all`, { headers });
      expect(allGroupsApi.status()).toBe(200);
      const allGroupsList = await allGroupsApi.json();
      const firstExistingGroup = Array.isArray(allGroupsList)
        ? allGroupsList[0]
        : allGroupsList?.data?.[0];

      // --- /groups (staff) ---
      const groupsInitResPromise = page.waitForResponse(
        (res) => res.url().includes("/api/groups") && res.request().method() === "GET"
      );
      await page.goto("/groups");
      expect((await groupsInitResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const groupsTable = page.locator('[data-label="groups-table"]');
      await expect(groupsTable).toBeVisible();
      await assertNoVisualOverflow(page);

      if (firstExistingGroup) {
        const cutOverview = page.locator('[data-label="groups-cut-overview"]');
        await expect(cutOverview).toBeVisible();
        await expect(cutOverview).toContainText(/percentage/i);
        await expect(cutOverview).toContainText(/fixed/i);
      }

      // Search on #groups-search
      const groupsSearch = page.locator("#groups-search");
      await expect(groupsSearch).toBeVisible();
      const emptyGroupSearchRes = page.waitForResponse(
        (res) =>
          res.url().includes("/api/groups") &&
          res.url().includes("search=NoSuchGroupXYZ") &&
          res.request().method() === "GET"
      );
      await groupsSearch.fill("NoSuchGroupXYZ");
      expect((await emptyGroupSearchRes).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await groupsTable.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      // Level & teacher filter dropdowns
      const levelFilterTrigger = page.locator('[data-label="groups-level-filter-trigger"]');
      if (await levelFilterTrigger.isVisible()) {
        await levelFilterTrigger.click();
        const levelMenu = page.locator('[data-label="groups-level-filter-menu"]');
        await expect(levelMenu).toBeVisible();
        const firstOpt = levelMenu.locator('button[role="option"]').first();
        if ((await firstOpt.count()) > 0) {
          const filterRes = page.waitForResponse(
            (res) => res.url().includes("/api/groups") && res.request().method() === "GET"
          );
          await firstOpt.click();
          expect((await filterRes).status()).toBe(200);
          await waitForAllLoadingDone(page);
          await levelFilterTrigger.click();
          await levelMenu.locator('button[role="option"]').first().click();
          await waitForAllLoadingDone(page);
        } else {
          await page.keyboard.press("Escape");
        }
      }

      const teacherFilterTrigger = page.locator('[data-label="groups-teacher-filter-trigger"]');
      if (await teacherFilterTrigger.isVisible()) {
        await teacherFilterTrigger.click();
        const teacherMenu = page.locator('[data-label="groups-teacher-filter-menu"]');
        await expect(teacherMenu).toBeVisible();
        const firstTeacherOpt = teacherMenu.locator('button[role="option"]').first();
        if ((await firstTeacherOpt.count()) > 0) {
          const tFilterRes = page.waitForResponse(
            (res) => res.url().includes("/api/groups") && res.request().method() === "GET"
          );
          await firstTeacherOpt.click();
          expect((await tFilterRes).status()).toBe(200);
          await waitForAllLoadingDone(page);
          await teacherFilterTrigger.click();
          await teacherMenu.locator('button[role="option"]').first().click();
          await waitForAllLoadingDone(page);
        } else {
          await page.keyboard.press("Escape");
        }
      }

      // Column sorting (Group [sortKey: module], Capacity, Type)
      for (const colHeader of ["Group", "Capacity", "Type"]) {
        const sortBtn = groupsTable.locator(`thead th[data-label="${colHeader}"] button`);
        await expect(sortBtn).toBeVisible();
        const sortRes = page.waitForResponse(
          (res) => res.url().includes("/api/groups") && res.request().method() === "GET"
        );
        await sortBtn.click();
        expect((await sortRes).status()).toBe(200);
        await waitForAllLoadingDone(page);
      }

      // Click teacher group header row -> /users/:user_id
      const teacherHeaderRow = groupsTable.locator("tbody tr.cursor-pointer").first();
      if ((await teacherHeaderRow.count()) > 0) {
        await teacherHeaderRow.click();
        await waitForAllLoadingDone(page);
        await expect(page).toHaveURL(/\/users\/[^/]+$/);
        await page.goto("/groups");
        await waitForAllLoadingDone(page);
      }

      // --- /groups/:id (staff) ---
      if (firstExistingGroup?.id) {
        const groupDetailPromise = page.waitForResponse(
          (res) =>
            res.url().includes(`/api/groups/${firstExistingGroup.id}`) &&
            res.url().includes("include=workspace") &&
            res.request().method() === "GET"
        );
        await page.goto(`/groups/${firstExistingGroup.id}`);
        expect((await groupDetailPromise).status()).toBe(200);
        await waitForAllLoadingDone(page);

        await expect(page.locator('[data-label="group-summary-header"]')).toBeVisible();
        await assertNoVisualOverflow(page);

        // Switch SegmentedTabs: sessions -> GroupSessions FullCalendar views -> editing_sessions -> members
        await page.locator('button[role="tab"][data-label="sessions"]').click();
        await waitForAllLoadingDone(page);
        await expect(page.locator(".fc")).toBeVisible();
        for (const fcBtn of [
          ".fc-resourceTimeline-button",
          ".fc-timeGridWeek-button",
          ".fc-listWeek-button",
          ".fc-timeLineWeek-button",
          ".fc-prev-button",
          ".fc-today-button",
          ".fc-next-button",
          ".fc-today-button",
        ]) {
          await page.locator(fcBtn).click();
        }

        await page.locator('button[role="tab"][data-label="editing_sessions"]').click();
        await waitForAllLoadingDone(page);
        await expect(page.locator('[data-label="schedule-session-btn"]')).toBeVisible();

        await page.locator('button[role="tab"][data-label="members"]').click();
        await waitForAllLoadingDone(page);

        await page.getByRole("button", { name: /Return to groups/i }).click();
        await waitForAllLoadingDone(page);
        await expect(page).toHaveURL(/\/groups$/);
      }

      // --- /sessions ---
      const sessionsResPromise = page.waitForResponse(
        (res) => res.url().includes("/api/sessions") && res.request().method() === "GET"
      );
      await page.goto("/sessions");
      expect((await sessionsResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="sessions-tab-view"]')).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await expect(page.locator(".fc")).toBeVisible();
      await assertNoVisualOverflow(page);

      for (const fcBtn of [
        ".fc-resourceTimeline-button",
        ".fc-timeGridWeek-button",
        ".fc-listWeek-button",
        ".fc-timeLineWeek-button",
        ".fc-prev-button",
        ".fc-today-button",
        ".fc-next-button",
        ".fc-today-button",
      ]) {
        await page.locator(fcBtn).click();
      }

      await page.locator('[data-label="sessions-tab-edit"]').click();
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="schedule-session-btn"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      // --- /attendance ---
      await page.goto("/attendance");
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/No presence sheets selected/i)).toBeVisible();
      await expect(page.locator('[data-label="presence-new-btn"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      await page.locator('[data-label="presence-new-btn"]').click();
      const presenceDialog = page.locator('[data-label="presence-sessions-dialog"]');
      await expect(presenceDialog).toBeVisible();
      await waitForAllLoadingDone(page);
      await expect(presenceDialog.locator(".fc")).toBeVisible();

      for (const fcBtn of [
        ".fc-resourceTimeline-button",
        ".fc-timeLineWeek-button",
        ".fc-listDay-button",
        ".fc-timeGridWeek-button",
      ]) {
        await presenceDialog.locator(fcBtn).click();
      }

      await presenceDialog.locator('[data-label="dialog-close"]').click();
      await expect(presenceDialog).not.toBeVisible();

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Read-only (prod-safe): student1 & teacher1 /groups and teacher /groups/:id navigation", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      // =========================================================================
      // 1. STUDENT (student1): /groups
      // =========================================================================
      await loginViaUI(page, ACTORS.student1);
      const studentGroupsRes = page.waitForResponse(
        (res) => res.url().includes("/api/user/groups") && res.request().method() === "GET"
      );
      await page.goto("/groups");
      expect((await studentGroupsRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const studentSearch = page.locator("#student-groups-search");
      await expect(studentSearch).toBeVisible();
      await assertNoVisualOverflow(page);

      for (const colHeader of ["Group", "Teacher", "Level", "Type", "Status"]) {
        await page.locator(`thead th[data-label="${colHeader}"] button`).click();
      }

      await studentSearch.fill("NoSuchStudentGroupXYZ999");
      await expect(page.getByText(/No matching groups found\./i)).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await logoutViaUI(page);

      // =========================================================================
      // 2. TEACHER (teacher1): /groups and /groups/:id
      // =========================================================================
      await loginViaUI(page, ACTORS.teacher1);
      const teacherGroupsRes = page.waitForResponse(
        (res) => res.url().includes("/api/user/groups") && res.request().method() === "GET"
      );
      await page.goto("/groups");
      expect((await teacherGroupsRes).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const teacherSearch = page.locator("#teacher-groups-search");
      await expect(teacherSearch).toBeVisible();
      await assertNoVisualOverflow(page);

      for (const colHeader of ["Group", "Capacity", "Teacher", "Level", "Type"]) {
        await page.locator(`thead th[data-label="${colHeader}"] button`).click();
      }

      await teacherSearch.fill("NoSuchTeacherGroupXYZ999");
      await expect(page.getByText(/No matching groups found\./i)).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();

      const viewGroupBtn = page.locator('button[aria-label="View group"]').first();
      if ((await viewGroupBtn.count()) > 0) {
        await viewGroupBtn.click();
        await waitForAllLoadingDone(page);
        await expect(page).toHaveURL(/\/groups\/[^/]+$/);
        await expect(page.locator('[data-label="group-summary-header"]')).toBeVisible();
        await page.getByRole("button", { name: /Return to groups/i }).click();
        await waitForAllLoadingDone(page);
        await expect(page).toHaveURL(/\/groups$/);
      }

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Levels CRUD + Zod validation + High school specialty & year cap + /levels/:id detail page", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);

    await loginViaUI(page, ACTORS.school1Admin);
    const { token, schoolId, deptId } = await getAuthContext(page);
    const headers = authHeaders(token, schoolId, deptId);
    let createdLevelId = null;

    try {
      await page.goto("/levels");
      await waitForAllLoadingDone(page);

      // Find two unused high-school (year, specialty) pairs to avoid uniqueness 422
      const existingRes = await request.get(`${API_URL}/levels?perPage=1000`, { headers });
      expect(existingRes.status()).toBe(200);
      const existingLevels = (await existingRes.json())?.data ?? [];
      const takenKey = new Set(
        existingLevels.map(
          (l) =>
            `${String(l.education).toLowerCase()}|${String(l.year)}|${String(
              l.specialty || ""
            ).toLowerCase()}`
        )
      );

      const hsSpecialties = [
        "CCST",
        "ES",
        "TS",
        "mathematics",
        "CCL",
        "literature",
        "languages",
        "philosophy",
      ];
      const candidates = [];
      for (const yr of ["1", "2", "3"]) {
        for (const sp of hsSpecialties) {
          if (!takenKey.has(`high school|${yr}|${sp.toLowerCase()}`)) {
            candidates.push({ education: "high school", year: yr, specialty: sp });
          }
        }
      }
      // Fallback to higher education / preschool if all HS combinations are taken
      if (candidates.length < 2) {
        for (const edu of ["higher education", "preschool", "primary school"]) {
          for (const yr of ["1", "2", "3", "4", "5"]) {
            if (!takenKey.has(`${edu}|${yr}|`)) {
              candidates.push({ education: edu, year: yr, specialty: "" });
            }
          }
        }
      }
      expect(candidates.length).toBeGreaterThanOrEqual(2);
      const firstCand = candidates[0];
      const secondCand = candidates[1];

      // Open LevelForm dialog & test empty Zod validation
      await page.locator('[data-label="add-level-btn"]').click();
      const levelDialog = page.locator('[data-label="level-form-dialog"]');
      await expect(levelDialog).toBeVisible();

      await page.locator('[data-label="level-form-submit-btn"]').click();
      await expect(levelDialog.locator('[role="alert"]').first()).toBeVisible();

      // Verify high school triggers specialty select & caps year at 3
      await page.locator('[data-label="level-education-select"]').selectOption("high school");
      await expect(page.locator('[data-label="level-specialty-select"]')).toBeVisible();
      await expect(
        page.locator('[data-label="level-year-select"] option[value="4"]')
      ).toHaveCount(0);
      await expect(
        page.locator('[data-label="level-year-select"] option[value="5"]')
      ).toHaveCount(0);

      // Create valid level
      await page
        .locator('[data-label="level-education-select"]')
        .selectOption(firstCand.education);
      await page.locator('[data-label="level-year-select"]').selectOption(firstCand.year);
      if (firstCand.education === "high school") {
        await page
          .locator('[data-label="level-specialty-select"]')
          .selectOption(firstCand.specialty);
      }

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="level-form-submit-btn"]'),
        urlPattern: /\/api\/levels$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(levelDialog).not.toBeVisible();

      // Locate created level ID from API
      const afterCreateRes = await request.get(`${API_URL}/levels?perPage=1000`, { headers });
      const afterCreateList = (await afterCreateRes.json())?.data ?? [];
      const createdLevel = afterCreateList.find(
        (l) =>
          String(l.education).toLowerCase() === firstCand.education &&
          String(l.year) === firstCand.year &&
          String(l.specialty || "").toLowerCase() === firstCand.specialty.toLowerCase()
      );
      expect(createdLevel?.id).toBeTruthy();
      createdLevelId = createdLevel.id;

      // Show all levels so created row is visible
      await page.locator('[data-label="levels-per-page-select"]').selectOption("all");
      await waitForAllLoadingDone(page);

      // Edit level -> assert prefilled values -> update to secondCand
      await page.locator(`[data-label="edit-level-${createdLevelId}"]`).click();
      await expect(levelDialog).toBeVisible();
      await expect(page.locator('[data-label="level-education-select"]')).toHaveValue(
        firstCand.education
      );
      await expect(page.locator('[data-label="level-year-select"]')).toHaveValue(firstCand.year);

      await page
        .locator('[data-label="level-education-select"]')
        .selectOption(secondCand.education);
      await page.locator('[data-label="level-year-select"]').selectOption(secondCand.year);
      if (secondCand.education === "high school") {
        await page
          .locator('[data-label="level-specialty-select"]')
          .selectOption(secondCand.specialty);
      }

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="level-form-submit-btn"]'),
        urlPattern: new RegExp(`/api/levels/${createdLevelId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(levelDialog).not.toBeVisible();

      // Navigate to /levels/:id for our newly created level & return
      const levelsTable = page.locator('[data-label="levels-table"]');
      await levelsTable.locator(`tbody tr[data-row-key="${createdLevelId}"]`).click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(new RegExp(`/levels/${createdLevelId}$`));
      await expect(page.locator("dl")).toBeVisible();
      await expect(page.getByText(/0 assigned/i)).toBeVisible();
      await expect(page.getByText(/No groups assigned to this level\./i)).toBeVisible();

      await page.getByRole("button", { name: /Return to Levels/i }).click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/levels$/);

      await page.locator('[data-label="levels-per-page-select"]').selectOption("all");
      await waitForAllLoadingDone(page);

      // Delete flow: test cancel first, then confirm
      await page.locator(`[data-label="delete-level-${createdLevelId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await alertDialog.locator('[data-label="niro-alert-cancel"]').click();
      await expect(alertDialog).not.toBeVisible();
      await expect(page.locator(`[data-label="delete-level-${createdLevelId}"]`)).toBeVisible();

      await page.locator(`[data-label="delete-level-${createdLevelId}"]`).click();
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/levels/${createdLevelId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(alertDialog).not.toBeVisible();
      createdLevelId = null;

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
      if (createdLevelId) {
        await request
          .delete(`${API_URL}/levels/${createdLevelId}`, { headers })
          .catch(() => {});
      }
    }
  });

  test("Groups CRUD + InfoGroup modal + /groups/:id + nested InfoStudent (Stepper, Pay, Receipt, Inscription Fee, Register Group) + Remove Member", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const groupName = `SliceE-${stamp}`;
    const studentEmail = `e2e.slicee.${stamp}@niro.test`;
    const studentFirst = `SliceE${stamp}`;

    await loginViaUI(page, ACTORS.school1Admin);
    const { token, schoolId, deptId } = await getAuthContext(page);
    const headers = authHeaders(token, schoolId, deptId);

    let createdGroupId = null;
    let createdStudentId = null;
    let createdUserId = null;

    try {
      // Seed an activated synthetic student via API so Add Member + InfoStudent have clean debt & unpaid inscription fee
      const optsRes = await request.get(`${API_URL}/school/options?only=levels`, { headers });
      expect(optsRes.status()).toBe(200);
      const firstLevelId = (await optsRes.json())?.levels?.[0]?.id;
      expect(firstLevelId).toBeTruthy();

      const createUserRes = await request.post(`${API_URL}/users`, {
        headers,
        data: {
          firstname: studentFirst,
          lastname: "Academics",
          address: "Hydra",
          birthdate: "2008-03-15",
          birthplace: "Algiers",
          role: "student",
          phone_numbers: ["0555998877"],
          gender: "female",
          email: studentEmail,
          level_id: firstLevelId,
        },
      });
      expect([200, 201]).toContain(createUserRes.status());
      const userJson = await createUserRes.json();
      createdStudentId = userJson?.id || userJson?.student?.id;
      createdUserId = userJson?.user_id || userJson?.user?.id;
      expect(createdStudentId).toBeTruthy();
      expect(createdUserId).toBeTruthy();

      const activateRes = await request.post(`${API_URL}/students/${createdStudentId}/activate`, {
        headers,
      });
      expect(activateRes.status()).toBe(200);

      // Stub window.print so ReactToPrint on StudentInscriptionFee never blocks
      await page.addInitScript(() => {
        window.print = () => {};
      });

      await page.goto("/groups");
      await waitForAllLoadingDone(page);

      const groupsTable = page.locator('[data-label="groups-table"]');
      await expect(groupsTable).toBeVisible();

      // 1. Add Group via GroupForm (Step 1 + Step 2)
      await page.locator('[data-label="add-group-btn"]').click();
      const groupDialog = page.locator('[data-label="group-form-dialog"]');
      await expect(groupDialog).toBeVisible();

      await page.locator('[data-label="group-name-input"]').fill(groupName);
      await page.locator('[data-label="group-annex-input"]').fill("city center");
      await selectFromDropdown(page, "group-teacher", "", null);
      await selectFromDropdown(page, "group-module", "", null);
      await selectFromDropdown(page, "group-level", "", null);
      await page.locator('[data-label="group-type-select"]').selectOption("normal");

      // Toggle cut type between percentage and fixed
      await page.locator('[data-label="group-cut-type-fixed"]').click();
      await expect(page.locator('[data-label="group-fixed-cut"]')).toBeVisible();
      await expect(page.locator('[data-label="group-fixed-scope"]')).toBeVisible();
      await page.locator('[data-label="group-cut-type-percentage"]').click();
      await expect(page.locator('[data-label="group-percentage"]')).toBeVisible();

      await page.locator('[data-label="group-cut-type-fixed"]').click();
      await page.locator('[data-label="group-fixed-cut"]').fill("1200");
      await page.locator('[data-label="group-fixed-scope"]').selectOption("per_session");
      await page.locator('[data-label="group-nb-session-input"]').fill("4");
      await page.locator('[data-label="group-capacity-input"]').fill("1");
      await page.locator('[data-label="group-price-input"]').fill("4000");
      await page.locator('[data-label="group-billing-interval"]').selectOption("custom_weeks");
      await page.locator('[data-label="group-billing-interval-count"]').fill("3");

      const createGroupRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="group-next"]'),
        urlPattern: /\/api\/groups$/,
        method: "POST",
        expectedStatus: 200,
      });
      const createdGroup = await createGroupRes.json();
      createdGroupId = createdGroup?.id;
      expect(createdGroupId).toBeTruthy();

      // Step 2: ProgramEditing + group-save
      await expect(page.locator('[data-label="group-save"]')).toBeVisible();
      await expect(groupDialog.locator('[data-label="schedule-session-btn"]')).toBeVisible();
      await page.locator('[data-label="group-save"]').click();
      await expect(groupDialog).not.toBeVisible();

      // Search for the created group
      await page.locator("#groups-search").fill(groupName);
      await waitForAllLoadingDone(page);
      const groupRow = groupsTable.locator("tbody tr", { hasText: groupName });
      await expect(groupRow).toBeVisible();
      await expect(groupRow.locator(`[data-label="group-interval-badge-${createdGroupId}"]`)).toContainText("3w");

      // 2. Edit Group -> assert prefilled -> update to percentage + monthly
      const fetchGroupResPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/groups/${createdGroupId}`) && res.request().method() === "GET"
      );
      await page.locator(`[data-label="edit-group-${createdGroupId}"]`).click();
      expect((await fetchGroupResPromise).status()).toBe(200);
      await expect(groupDialog).toBeVisible();

      await expect(page.locator('[data-label="group-name-input"]')).toHaveValue(groupName);
      await expect(page.locator('[data-label="group-fixed-cut"]')).toHaveValue(/^1200(\.00)?$/);
      await expect(page.locator('[data-label="group-billing-interval"]')).toHaveValue("custom_weeks");
      await expect(page.locator('[data-label="group-billing-interval-count"]')).toHaveValue("3");

      await page.locator('[data-label="group-cut-type-percentage"]').click();
      await page.locator('[data-label="group-percentage"]').fill("65");
      await page.locator('[data-label="group-billing-interval"]').selectOption("monthly");
      await page.locator('[data-label="group-billing-interval-count"]').fill("1");

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="group-next"]'),
        urlPattern: new RegExp(`/api/groups/${createdGroupId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await page.locator('[data-label="group-save"]').click();
      await expect(groupDialog).not.toBeVisible();

      // 3. InfoGroup dialog (info-group-<id>) -> tabs + Add Member Cancel + Add Member Save (with capacity confirm)
      await page.locator(`[data-label="info-group-${createdGroupId}"]`).click();
      const infoDialog = page.locator('[data-label="group-info-dialog"]');
      await expect(infoDialog).toBeVisible();
      await waitForAllLoadingDone(page);
      await expect(infoDialog.locator('[data-label="group-summary-header"]')).toBeVisible();

      await infoDialog.locator('button[role="tab"][data-label="sessions"]').click();
      await waitForAllLoadingDone(page);
      await infoDialog.locator('button[role="tab"][data-label="editing_sessions"]').click();
      await waitForAllLoadingDone(page);
      await infoDialog.locator('button[role="tab"][data-label="members"]').click();
      await waitForAllLoadingDone(page);

      // Add Member Cancel test
      const unenrolledResPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/groups/${createdGroupId}/students/unenrolled`) &&
          res.request().method() === "GET"
      );
      await infoDialog.locator('[data-label="group-add-member-btn"]').click();
      expect((await unenrolledResPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      const studentCheckbox = infoDialog.locator(`[data-label="group-member-checkbox-${createdStudentId}"]`);
      await expect(studentCheckbox).toBeVisible();
      await studentCheckbox.check();
      await infoDialog.locator('[data-label="group-cancel-members-btn"]').click();
      await expect(infoDialog.locator(`[data-label="group-pay-debt-${createdStudentId}"]`)).toHaveCount(0);

      // Add Member Save test -> capacity is 1, selectedCount is 1 -> triggers capacity alert confirm
      await infoDialog.locator('[data-label="group-add-member-btn"]').click();
      await waitForAllLoadingDone(page);
      await infoDialog.locator(`[data-label="group-member-checkbox-${createdStudentId}"]`).check();
      await infoDialog.locator('[data-label="group-save-members-btn"]').click();

      const capacityAlert = page.locator('[data-label="niro-alert-dialog"]');
      await expect(capacityAlert).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: capacityAlert.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/groups/${createdGroupId}/students$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(capacityAlert).not.toBeVisible();
      await expect(infoDialog.locator(`[data-label="group-pay-debt-${createdStudentId}"]`)).toBeVisible();

      await infoDialog.locator('[data-label="dialog-close"]').click();
      await expect(infoDialog).not.toBeVisible();

      // 4. Navigate to /groups/:id detail page -> test nested InfoStudent (Inscription Fee, Register New Group, Checkout Pay + Stepper + Receipt) -> Remove Member
      await page.goto(`/groups/${createdGroupId}`);
      await waitForAllLoadingDone(page);

      const summaryHeader = page.locator('[data-label="group-summary-header"]');
      await expect(summaryHeader).toBeVisible();
      await expect(summaryHeader).toContainText(groupName);
      await expect(summaryHeader).toContainText("1 / 1");
      await expect(summaryHeader).toContainText(/65%/);
      await assertNoVisualOverflow(page);

      // Open nested InfoStudent modal via Pay Debt button
      await page.locator(`[data-label="group-pay-debt-${createdStudentId}"]`).click();
      const studentInfoModal = page.locator('[data-label="Student\'s Info"]');
      await expect(studentInfoModal).toBeVisible();
      await waitForAllLoadingDone(page);

      // 4a. Test Inscription Fees -> POST /inscription_fees/pay -> transitions to GroupRegister
      const inscriptionBtn = studentInfoModal.getByRole("button", { name: /Inscription Fees/i });
      await expect(inscriptionBtn).toBeVisible();
      await inscriptionBtn.click();
      await expect(studentInfoModal.locator("#student-fee-amount")).toBeVisible();

      await submitAndAwaitResponse(page, {
        button: studentInfoModal.getByRole("button", { name: /^Pay$/i }),
        urlPattern: /\/api\/inscription_fees\/pay$/,
        method: "POST",
        expectedStatus: [200, 201],
      });

      // 4b. Register New Group (from StudentInscriptionFee next/onAfterPrint -> step === "register")
      const regTable = studentInfoModal.locator('[data-label="group-register-table"]');
      await expect(regTable).toBeVisible();
      await waitForAllLoadingDone(page);
      const otherGroupCheckbox = regTable.locator('[data-label^="group-register-checkbox-"]').first();
      let registeredOtherGroup = false;
      if ((await otherGroupCheckbox.count()) > 0) {
        await otherGroupCheckbox.check();
        await submitAndAwaitResponse(page, {
          button: studentInfoModal.locator('[data-label="group-register-submit-btn"]'),
          urlPattern: new RegExp(`/api/students/${createdStudentId}/groups$`),
          method: "POST",
          expectedStatus: 200,
        });
        registeredOtherGroup = true;
        await expect(studentInfoModal).not.toBeVisible();
      } else {
        await studentInfoModal.getByRole("button", { name: /Cancel/i }).click();
        await studentInfoModal.locator('[data-label="dialog-close"]').click();
      }

      // 4c. Re-open Pay Debt -> select checkout -> test SessionPriceStepper -> Pay -> CheckoutReceipt -> Back to Groups
      const checkoutsListPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/students/${createdStudentId}/checkouts`) &&
          res.request().method() === "GET"
      );
      await page.locator(`[data-label="group-pay-debt-${createdStudentId}"]`).click();
      const checkoutsRes = await checkoutsListPromise;
      expect(checkoutsRes.status()).toBe(200);
      const studentCheckouts = await checkoutsRes.json();
      await expect(studentInfoModal).toBeVisible();
      await waitForAllLoadingDone(page);

      // Prefer paying the checkout for the existing group (if registered) so createdGroupId has no paid checkout and can be deleted cleanly with 200
      const targetCheckout =
        (Array.isArray(studentCheckouts) ? studentCheckouts : []).find(
          (c) => String(c.group_id) !== String(createdGroupId) && Number(c.price || 0) - Number(c.paid_price || 0) > 0
        ) || (Array.isArray(studentCheckouts) ? studentCheckouts[0] : null);
      expect(targetCheckout?.id).toBeTruthy();

      const checkoutRow = studentInfoModal.locator(`tbody tr[data-row-key="${targetCheckout.id}"]`);
      const checkoutCheckbox = checkoutRow.locator('input[type="checkbox"]');
      await expect(checkoutCheckbox).toBeVisible();
      await checkoutCheckbox.check();

      // Test SessionPriceStepper minus & plus on paid_price
      const paidMinus = studentInfoModal.locator(`[data-label="info-student-checkout-paid-${targetCheckout.id}-minus"]`);
      const paidPlus = studentInfoModal.locator(`[data-label="info-student-checkout-paid-${targetCheckout.id}-plus"]`);
      const paidInput = studentInfoModal.locator(`[data-label="info-student-checkout-paid-${targetCheckout.id}-input"]`);
      await expect(paidInput).toBeVisible();
      const initialPaid = Number(await paidInput.inputValue());
      if (await paidMinus.isEnabled()) {
        await paidMinus.click();
        expect(Number(await paidInput.inputValue())).toBeLessThan(initialPaid);
        await paidPlus.click();
        expect(Number(await paidInput.inputValue())).toBeCloseTo(initialPaid, 1);
      }

      await submitAndAwaitResponse(page, {
        button: studentInfoModal.getByRole("button", { name: /^Pay$/i }),
        urlPattern: /\/api\/checkouts\/pay$/,
        method: "POST",
        expectedStatus: [200, 201],
      });

      await expect(studentInfoModal.getByText(/Checkouts Receipt/i)).toBeVisible();
      await studentInfoModal.getByRole("button", { name: /Back to Groups/i }).click();
      await studentInfoModal.locator('[data-label="dialog-close"]').click();
      await expect(studentInfoModal).not.toBeVisible();

      // 4d. Test Remove Member -> DELETE /groups/:id/students/:student_id (also cleans pending checkout on createdGroupId)
      await page.locator(`[data-label="group-remove-member-${createdStudentId}"]`).click();
      const removeAlert = page.locator('[data-label="niro-alert-dialog"]');
      await expect(removeAlert).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: removeAlert.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/groups/${createdGroupId}/students/${createdStudentId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(removeAlert).not.toBeVisible();

      // Return to Groups and delete the synthetic group via UI (or a fresh deletable group if targetCheckout was on createdGroupId)
      await page.getByRole("button", { name: /Return to groups/i }).click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/groups$/);

      if (registeredOtherGroup && String(targetCheckout.group_id) !== String(createdGroupId)) {
        const searchDelResPromise = page.waitForResponse(
          (res) =>
            res.url().includes("/api/groups") &&
            res.url().includes(groupName) &&
            res.request().method() === "GET"
        );
        await page.locator("#groups-search").fill(groupName);
        expect((await searchDelResPromise).status()).toBe(200);
        await waitForAllLoadingDone(page);
        await page.locator(`[data-label="delete-group-${createdGroupId}"]`).click();
        const deleteGroupAlert = page.locator('[data-label="niro-alert-dialog"]');
        await expect(deleteGroupAlert).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: deleteGroupAlert.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/groups/${createdGroupId}$`),
          method: "DELETE",
          expectedStatus: 200,
        });
        createdGroupId = null;
      }

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
      if (createdGroupId) {
        await request.delete(`${API_URL}/groups/${createdGroupId}`, { headers }).catch(() => {});
      }
      if (createdUserId) {
        await request.delete(`${API_URL}/users/${createdUserId}`, { headers }).catch(() => {});
      }
    }
  });

  test("Sessions /sessions: manual form (category + original date + notes + 409 conflict), calendar drag-select, resize, drag-drop (200 & 409 revert), exception & delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page, { allowStatuses: [409] });
    const stamp = Date.now().toString().slice(-6);
    const groupName = `SessE2E-${stamp}`;
    const secondGroupName = `SessE2E2-${stamp}`;
    const todayYMD = formatDateYMD(0);
    const yesterdayYMD = formatDateYMD(-1);
    const nextWeekYMD = formatDateYMD(7);

    await loginViaUI(page, ACTORS.school1Admin);
    const { token, schoolId, deptId } = await getAuthContext(page);
    const headers = authHeaders(token, schoolId, deptId);

    let createdGroupId = null;
    let secondGroupId = null;
    const createdSessionIds = [];

    try {
      // Create two clean synthetic groups via API for isolated session & 409 conflict testing
      const optsRes = await request.get(`${API_URL}/school/options?only=levels,teachers`, {
        headers,
      });
      expect(optsRes.status()).toBe(200);
      const optsJson = await optsRes.json();
      const teacher = optsJson?.teachers?.[0];
      const level = optsJson?.levels?.[0];
      expect(teacher?.id).toBeTruthy();
      expect(level?.id).toBeTruthy();
      const firstModule = (teacher.modules || "Mathematics").split("|").filter(Boolean)[0] || "Mathematics";

      const grpRes = await request.post(`${API_URL}/groups`, {
        headers,
        data: {
          name: groupName,
          annex: "city center",
          teacher_id: teacher.id,
          module: firstModule,
          level_id: level.id,
          type: "normal",
          teacher_cut_type: "percentage",
          percentage: 60,
          nb_session: 4,
          capacity: 15,
          price_per_month: 3000,
          billing_interval: "monthly",
          billing_interval_count: 1,
        },
      });
      expect(grpRes.status()).toBe(200);
      createdGroupId = (await grpRes.json())?.id;
      expect(createdGroupId).toBeTruthy();

      const grp2Res = await request.post(`${API_URL}/groups`, {
        headers,
        data: {
          name: secondGroupName,
          annex: "city center",
          teacher_id: teacher.id,
          module: firstModule,
          level_id: level.id,
          type: "special",
          teacher_cut_type: "percentage",
          percentage: 60,
          nb_session: 4,
          capacity: 15,
          price_per_month: 3000,
          billing_interval: "monthly",
          billing_interval_count: 1,
        },
      });
      expect(grp2Res.status()).toBe(200);
      secondGroupId = (await grp2Res.json())?.id;
      expect(secondGroupId).toBeTruthy();

      await page.goto("/sessions");
      await waitForAllLoadingDone(page);

      // View tab toolbar buttons
      await expect(page.locator('[data-label="sessions-tab-view"]')).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await page.locator(".fc-resourceTimeline-button").click();
      await page.locator(".fc-timeGridWeek-button").click();
      await page.locator(".fc-listWeek-button").click();
      await page.locator(".fc-timeLineWeek-button").click();

      // Switch to Edit tab -> ProgramEditing
      await page.locator('[data-label="sessions-tab-edit"]').click();
      await waitForAllLoadingDone(page);
      await expect(page.locator(".fc")).toBeVisible();

      // 1. Manual Schedule Session -> recovery_teacher_absence -> verify original_date + notes -> POST /groups/:id/sessions
      await page.locator('[data-label="schedule-session-btn"]').click();
      const sessionDialog = page.locator('[data-label="session-form-dialog"]');
      await expect(sessionDialog).toBeVisible();

      await page.locator('[data-label="session-classroom-select"]').selectOption("S2");
      await page.locator('[data-label="session-date-input"]').fill(todayYMD);
      await page.locator('[data-label="session-start-time-input"]').fill("19:00");
      await page.locator('[data-label="session-end-time-input"]').fill("20:00");
      await selectFromDropdown(page, "session-group", groupName, groupName);
      await page.locator('[data-label="session-repeating-select"]').selectOption("weekly");

      const roomDeptSelect = page.locator('[data-label="session-room-department-select"]');
      if ((await roomDeptSelect.locator("option").count()) > 1) {
        const deptVal = await roomDeptSelect.locator("option").nth(1).getAttribute("value");
        if (deptVal) await roomDeptSelect.selectOption(deptVal);
      }

      // Verify original date appears for recovery_teacher_absence & early_reschedule
      await page
        .locator('[data-label="session-category-select"]')
        .selectOption("early_reschedule");
      await expect(page.locator('[data-label="session-original-date"]')).toBeVisible();
      await page
        .locator('[data-label="session-category-select"]')
        .selectOption("recovery_teacher_absence");
      await expect(page.locator('[data-label="session-original-date"]')).toBeVisible();
      await page.locator('[data-label="session-original-date"]').fill(yesterdayYMD);
      await page.locator('[data-label="session-notes-input"]').fill("E2E recovery note");

      const createWeeklyRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${createdGroupId}/sessions$`),
        method: "POST",
        expectedStatus: 200,
      });
      const weeklySession = await createWeeklyRes.json();
      expect(weeklySession?.id).toBeTruthy();
      createdSessionIds.push(weeklySession.id);
      await expect(sessionDialog).not.toBeVisible();

      // 2. Test 409 Conflict Banner in SessionForm using secondGroupName -> then resolve in room CC next week (used for 409 drag-drop revert test too)
      await page.locator('[data-label="schedule-session-btn"]').click();
      await expect(sessionDialog).toBeVisible();
      await page.locator('[data-label="session-classroom-select"]').selectOption("S2");
      await page.locator('[data-label="session-date-input"]').fill(todayYMD);
      await page.locator('[data-label="session-start-time-input"]').fill("19:30");
      await page.locator('[data-label="session-end-time-input"]').fill("20:30");
      await selectFromDropdown(page, "session-group", secondGroupName, secondGroupName);
      await page.locator('[data-label="session-repeating-select"]').selectOption("once");

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${secondGroupId}/sessions$`),
        method: "POST",
        expectedStatus: 409,
      });
      const conflictBanner = page.locator('[data-label="session-conflict-banner"]');
      await expect(conflictBanner).toBeVisible();
      await expect(conflictBanner).toContainText("S2");

      // Resolve by moving to CC 7 days from today at 19:00-20:00
      await page.locator('[data-label="session-classroom-select"]').selectOption("CC");
      await page.locator('[data-label="session-date-input"]').fill(nextWeekYMD);
      await page.locator('[data-label="session-start-time-input"]').fill("19:00");
      await page.locator('[data-label="session-end-time-input"]').fill("20:00");
      const futureOnceRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${secondGroupId}/sessions$`),
        method: "POST",
        expectedStatus: 200,
      });
      const futureOnceSession = await futureOnceRes.json();
      if (futureOnceSession?.id) createdSessionIds.push(futureOnceSession.id);
      await expect(sessionDialog).not.toBeVisible();

      // 3. Drag-select an empty slot on ProgramEditing calendar -> opens SessionForm pre-filled
      const optionalLane = getTimelineLaneByResourceId(page, "OPTIONAL");
      await optionalLane.scrollIntoViewIfNeeded();
      const laneBox = await optionalLane.boundingBox();
      if (laneBox && laneBox.width > 120) {
        const startX = laneBox.x + 15;
        const endX = startX + 60;
        const midY = laneBox.y + laneBox.height / 2;
        await page.mouse.move(startX, midY);
        await page.mouse.down();
        await page.mouse.move(endX, midY, { steps: 6 });
        await page.mouse.up();

        if (await sessionDialog.isVisible().catch(() => false)) {
          await expect(page.locator('[data-label="session-classroom-select"]')).toHaveCount(0);
          await selectFromDropdown(page, "session-group", groupName, groupName);
          await page.locator('[data-label="session-repeating-select"]').selectOption("once");
          const dragCreateRes = await submitAndAwaitResponse(page, {
            button: page.locator('[data-label="session-submit-btn"]'),
            urlPattern: new RegExp(`/api/groups/${createdGroupId}/sessions$`),
            method: "POST",
            expectedStatus: 200,
          });
          const dragSession = await dragCreateRes.json();
          if (dragSession?.id) createdSessionIds.push(dragSession.id);
          await expect(sessionDialog).not.toBeVisible();
        }
      }

      // 4. Event Resize & Drag-and-Drop (PUT /sessions/:id -> 200 + 409 revert)
      const s2Lane = getTimelineLaneByResourceId(page, "S2");
      const weeklyEventEl = s2Lane.locator(".fc-event", { hasText: firstModule }).first();
      await weeklyEventEl.scrollIntoViewIfNeeded();
      await expect(weeklyEventEl).toBeVisible();

      const eventBox = await weeklyEventEl.boundingBox();
      expect(eventBox).toBeTruthy();

      // 4a. Resize right edge -> PUT /sessions/:id (200)
      const resizeResPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/sessions/${weeklySession.id}`) &&
          res.request().method() === "PUT"
      );
      await page.mouse.move(eventBox.x + eventBox.width - 3, eventBox.y + eventBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(eventBox.x + eventBox.width + 35, eventBox.y + eventBox.height / 2, {
        steps: 6,
      });
      await page.mouse.up();
      const resizeRes = await resizeResPromise;
      expect(resizeRes.status()).toBe(200);
      await waitForAllLoadingDone(page);

      // 4b. Drag weekly event from S2 onto CC at 19:00 -> collides with futureOnceSession 7 days ahead -> 409 revert!
      const ccLane = getTimelineLaneByResourceId(page, "CC");
      await ccLane.scrollIntoViewIfNeeded();
      const ccBox = await ccLane.boundingBox();
      const updatedBox = await weeklyEventEl.boundingBox();
      if (ccBox && updatedBox) {
        const conflictDropPromise = page.waitForResponse(
          (res) =>
            res.url().includes(`/api/sessions/${weeklySession.id}`) &&
            res.request().method() === "PUT"
        );
        await page.mouse.move(
          updatedBox.x + updatedBox.width / 2,
          updatedBox.y + updatedBox.height / 2
        );
        await page.mouse.down();
        await page.mouse.move(
          updatedBox.x + updatedBox.width / 2,
          ccBox.y + ccBox.height / 2,
          { steps: 8 }
        );
        await page.mouse.up();
        const conflictDropRes = await conflictDropPromise;
        expect(conflictDropRes.status()).toBe(409);
        await waitForAllLoadingDone(page);
        // Event reverted back to S2
        await expect(s2Lane.locator(".fc-event", { hasText: firstModule }).first()).toBeVisible();
      }

      // 5. Event Click -> niro-alert-dialog with Delete This (POST /sessions/:id/exception) & Delete All (DELETE /sessions/:id)
      await s2Lane.locator(".fc-event", { hasText: firstModule }).first().click();
      const eventAlert = page.locator('[data-label="niro-alert-dialog"]');
      await expect(eventAlert).toBeVisible();
      await expect(eventAlert.locator('[data-label="niro-alert-deny"]')).toBeVisible();
      await expect(eventAlert.locator('[data-label="niro-alert-confirm"]')).toBeVisible();

      // 5a. Delete This Session (exception on today's occurrence)
      await submitAndAwaitResponse(page, {
        button: eventAlert.locator('[data-label="niro-alert-deny"]'),
        urlPattern: new RegExp(`/api/sessions/${weeklySession.id}/exception$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(eventAlert).not.toBeVisible();

      // 5b. Advance to next week where weekly occurrence still exists & Delete All (DELETE /sessions/:id)
      await page.locator(".fc-next-button").click();
      const nextWeekS2Lane = getTimelineLaneByResourceId(page, "S2");
      const nextWeekEvent = nextWeekS2Lane.locator(".fc-event", { hasText: firstModule }).first();
      if ((await nextWeekEvent.count()) > 0) {
        await nextWeekEvent.scrollIntoViewIfNeeded();
        await nextWeekEvent.click();
        await expect(eventAlert).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: eventAlert.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/sessions/${weeklySession.id}$`),
          method: "DELETE",
          expectedStatus: 200,
        });
        await expect(eventAlert).not.toBeVisible();
      }

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
      for (const sid of createdSessionIds) {
        await request.delete(`${API_URL}/sessions/${sid}`, { headers }).catch(() => {});
      }
      if (createdGroupId) {
        await request.delete(`${API_URL}/groups/${createdGroupId}`, { headers }).catch(() => {});
      }
      if (secondGroupId) {
        await request.delete(`${API_URL}/groups/${secondGroupId}`, { headers }).catch(() => {});
      }
    }
  });

  test("Attendance /attendance: PresenceForm views & create, PresenceSheet mark/remove, makeup badge, search, print, dismiss, and cancel", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const groupName = `AttE2E-${stamp}`;
    const studentEmail = `e2e.att.${stamp}@niro.test`;
    const studentFirst = `AttStudent${stamp}`;
    const todayYMD = formatDateYMD(0);

    await loginViaUI(page, ACTORS.school1Admin);
    const { token, schoolId, deptId } = await getAuthContext(page);
    const headers = authHeaders(token, schoolId, deptId);

    let createdGroupId = null;
    let createdSessionId = null;
    let createdStudentId = null;
    let createdUserId = null;
    let createdPresenceId = null;

    try {
      const optsRes = await request.get(`${API_URL}/school/options?only=levels,teachers`, {
        headers,
      });
      expect(optsRes.status()).toBe(200);
      const optsJson = await optsRes.json();
      const teacher = optsJson?.teachers?.[0];
      const level = optsJson?.levels?.[0];
      const firstModule =
        (teacher.modules || "Mathematics").split("|").filter(Boolean)[0] || "Mathematics";

      // Create synthetic group
      const grpRes = await request.post(`${API_URL}/groups`, {
        headers,
        data: {
          name: groupName,
          annex: "city center",
          teacher_id: teacher.id,
          module: firstModule,
          level_id: level.id,
          type: "normal",
          teacher_cut_type: "percentage",
          percentage: 60,
          nb_session: 4,
          capacity: 10,
          price_per_month: 3000,
          billing_interval: "monthly",
          billing_interval_count: 1,
        },
      });
      expect(grpRes.status()).toBe(200);
      createdGroupId = (await grpRes.json())?.id;
      expect(createdGroupId).toBeTruthy();

      // Create and activate synthetic student & enroll in group
      const userRes = await request.post(`${API_URL}/users`, {
        headers,
        data: {
          firstname: studentFirst,
          lastname: "Attendance",
          address: "Hydra",
          birthdate: "2008-05-10",
          birthplace: "Algiers",
          role: "student",
          phone_numbers: ["0555112233"],
          gender: "male",
          email: studentEmail,
          level_id: level.id,
        },
      });
      expect([200, 201]).toContain(userRes.status());
      const userJson = await userRes.json();
      createdStudentId = userJson?.id || userJson?.student?.id;
      createdUserId = userJson?.user_id || userJson?.user?.id;
      expect(createdStudentId).toBeTruthy();
      expect(createdUserId).toBeTruthy();

      expect(
        (await request.post(`${API_URL}/students/${createdStudentId}/activate`, { headers })).status()
      ).toBe(200);

      expect(
        (
          await request.post(`${API_URL}/groups/${createdGroupId}/students`, {
            headers,
            data: { students: [createdStudentId] },
          })
        ).status()
      ).toBe(200);

      // Schedule a session today at 20:30-21:30 in OPTIONAL (shows up in PresenceForm current week)
      const sessRes = await request.post(`${API_URL}/groups/${createdGroupId}/sessions`, {
        headers,
        data: {
          classroom: "OPTIONAL",
          starts_at: `${todayYMD}T20:30:00`,
          ends_at: `${todayYMD}T21:30:00`,
          repeating: "once",
          group_id: createdGroupId,
          session_category: "early_reschedule",
          original_date: todayYMD,
        },
      });
      expect(sessRes.status()).toBe(200);
      createdSessionId = (await sessRes.json())?.id;
      expect(createdSessionId).toBeTruthy();

      await page.addInitScript(() => {
        window.print = () => {};
      });

      await page.goto("/attendance");
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/No presence sheets selected/i)).toBeVisible();

      // Open PresenceForm dialog
      await page.locator('[data-label="presence-new-btn"]').click();
      const presenceDialog = page.locator('[data-label="presence-sessions-dialog"]');
      await expect(presenceDialog).toBeVisible();
      await waitForAllLoadingDone(page);

      // Switch PresenceForm calendar views
      await presenceDialog.locator(".fc-resourceTimeline-button").click();
      await presenceDialog.locator(".fc-timeLineWeek-button").click();
      await presenceDialog.locator(".fc-listDay-button").click();
      await presenceDialog.locator(".fc-timeGridWeek-button").click();

      // Click our synthetic session event -> POST /attendance/presence
      const sessionEvent = presenceDialog
        .locator(".fc-event", { hasText: firstModule })
        .filter({ hasText: /8:30|20:30/ })
        .first();
      await sessionEvent.scrollIntoViewIfNeeded();
      await expect(sessionEvent).toBeVisible();

      const createPresencePromise = page.waitForResponse(
        (res) => res.url().includes("/api/attendance/presence") && res.request().method() === "POST"
      );
      await sessionEvent.click();
      const createPresenceRes = await createPresencePromise;
      expect(createPresenceRes.status()).toBe(200);
      const presenceData = await createPresenceRes.json();
      createdPresenceId = presenceData?.id;
      expect(createdPresenceId).toBeTruthy();

      // Close PresenceForm dialog -> verify PresenceSheet card renders
      await presenceDialog.locator('[data-label="dialog-close"]').click();
      await expect(presenceDialog).not.toBeVisible();
      await waitForAllLoadingDone(page);

      const sheetCard = page.locator(`[data-label="presence-sheet-${createdPresenceId}"]`);
      await expect(sheetCard).toBeVisible();
      await expect(
        sheetCard.locator(`[data-label="presence-category-badge-${createdPresenceId}"]`)
      ).toBeVisible();
      await expect(sheetCard).toContainText("0 / 1");

      // Mark presence via checkbox -> 1 / 1 (controlled async checkbox updates after mark + sheets reload)
      const checkbox = sheetCard.locator(`[data-label="presence-checkbox-${createdStudentId}"]`);
      await expect(checkbox).toBeVisible();
      const markResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/attendance/mark/presence") &&
          res.request().method() === "POST"
      );
      const reloadAfterMarkPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/attendance/presence/sheets") &&
          res.request().method() === "GET"
      );
      await checkbox.click();
      expect((await markResPromise).status()).toBe(200);
      expect((await reloadAfterMarkPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(sheetCard).toContainText("1 / 1");
      await expect(checkbox).toBeChecked();

      // Remove presence via checkbox -> 0 / 1
      const removeResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/attendance/remove/presence") &&
          res.request().method() === "POST"
      );
      const reloadAfterRemovePromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/attendance/presence/sheets") &&
          res.request().method() === "GET"
      );
      await checkbox.click();
      expect((await removeResPromise).status()).toBe(200);
      expect((await reloadAfterRemovePromise).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(sheetCard).toContainText("0 / 1");
      await expect(checkbox).not.toBeChecked();

      // Test student search input inside PresenceSheet
      const sheetSearch = sheetCard.locator(`[data-label="presence-search-${createdPresenceId}"]`);
      await sheetSearch.fill("NoSuchPresenceStudentXYZ");
      await expect(sheetCard.getByText(/No students found\./i)).toBeVisible();
      await sheetCard.locator('[data-label="clear-search"]').click();
      await expect(checkbox).toBeVisible();

      // Test Print button (ReactToPrint)
      await sheetCard.locator(`[data-label="presence-print-${createdPresenceId}"]`).click();

      // Test Dismiss button -> removes sheet from local active list without deleting DB record
      await sheetCard.locator(`[data-label="presence-dismiss-${createdPresenceId}"]`).click();
      await expect(sheetCard).toHaveCount(0);

      // Mark student as makeup_absence via API, then re-open same sheet via PresenceForm to verify makeup badge renders
      const makeupRes = await request.post(`${API_URL}/attendance/mark/presence`, {
        headers,
        data: {
          presence: createdPresenceId,
          student: createdStudentId,
          attendance_mode: "makeup_absence",
        },
      });
      expect(makeupRes.status()).toBe(200);

      await page.locator('[data-label="presence-new-btn"]').click();
      await expect(presenceDialog).toBeVisible();
      await waitForAllLoadingDone(page);
      const reopenPromise = page.waitForResponse(
        (res) => res.url().includes("/api/attendance/presence") && res.request().method() === "POST"
      );
      await sessionEvent.scrollIntoViewIfNeeded();
      await sessionEvent.click();
      expect((await reopenPromise).status()).toBe(200);
      await presenceDialog.locator('[data-label="dialog-close"]').click();
      await waitForAllLoadingDone(page);

      await expect(sheetCard).toBeVisible();
      await expect(
        sheetCard.locator(`[data-label="presence-makeup-badge-${createdStudentId}"]`)
      ).toBeVisible();

      // Test Cancel Session -> niro-alert-confirm -> DELETE /attendance/sessions/:id/cancel
      await sheetCard.locator(`[data-label="presence-cancel-${createdPresenceId}"]`).click();
      const cancelAlert = page.locator('[data-label="niro-alert-dialog"]');
      await expect(cancelAlert).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: cancelAlert.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/attendance/sessions/${createdPresenceId}/cancel$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(cancelAlert).not.toBeVisible();
      await expect(sheetCard).toHaveCount(0);
      createdPresenceId = null;

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
      if (createdPresenceId) {
        await request
          .delete(`${API_URL}/attendance/sessions/${createdPresenceId}/cancel`, { headers })
          .catch(() => {});
      }
      if (createdSessionId) {
        await request.delete(`${API_URL}/sessions/${createdSessionId}`, { headers }).catch(() => {});
      }
      if (createdGroupId) {
        await request.delete(`${API_URL}/groups/${createdGroupId}`, { headers }).catch(() => {});
      }
      if (createdUserId) {
        await request.delete(`${API_URL}/users/${createdUserId}`, { headers }).catch(() => {});
      }
    }
  });
});
