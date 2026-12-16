import { Buffer } from "node:buffer";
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

const SLICE_D_ROUTES = [
  "/teachers",
  "/students",
  "/parents",
  "/users",
  "/users/:id",
  "/my-checkouts",
  "/my-receipts",
  "/my-exams",
];

// Minimal 1x1 transparent PNG for avatar upload tests
const TINY_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

async function stubReverbWebSocket(page) {
  await page.routeWebSocket(/\/app\/your-reverb-app-key/, (ws) => {
    ws.send(
      JSON.stringify({
        event: "pusher:connection_established",
        data: JSON.stringify({ socket_id: "e2e.sliced", activity_timeout: 120 }),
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

async function selectOptionViaSearch(page, baseLabel, searchTerm = "") {
  const trigger = page.locator(`[data-label="${baseLabel}-trigger"]`);
  await expect(trigger).toBeVisible();
  await trigger.click();

  const menu = page.locator(`[data-label="${baseLabel}-menu"]`);
  await expect(menu).toBeVisible();

  if (searchTerm) {
    const searchInput = page.locator(`[data-label="${baseLabel}-search"]`);
    await expect(searchInput).toBeVisible();
    await searchInput.fill(searchTerm);
  }

  const firstOption = menu.locator('button[role="option"]').first();
  await expect(firstOption).toBeVisible();
  const labelText = (await firstOption.innerText()).trim();
  await firstOption.click();
  await expect(menu).not.toBeVisible();
  return labelText;
}

async function deleteUserViaApi(request, headers, userId) {
  if (!userId || !headers?.Authorization) return;
  await request.delete(`${API_URL}/users/${userId}`, { headers }).catch(() => {});
}

test.describe.serial("Slice D: Users, Teachers, Students, Parents & Self Checkouts/Receipts/Exams", () => {
  test.beforeEach(async ({ page }) => {
    await stubReverbWebSocket(page);
    await stubWindowPrint(page);
  });

  test("1. Read-only Slice D route sweep & table/filter/chart/dialog interactions across all roles", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    const visitedRoutes = new Set();

    try {
      // -----------------------------------------------------------------------
      // A. School1Admin: /teachers, /parents, /users, /users/:id, /students
      // -----------------------------------------------------------------------
      await loginViaUI(page, ACTORS.school1Admin);
      const headers = await getAuthHeaders(page);

      // 1) /teachers
      await page.goto("/teachers");
      visitedRoutes.add("/teachers");
      await waitForAllLoadingDone(page);
      const teachersTable = page.locator('[data-label="teachers-table"]');
      await expect(teachersTable).toBeVisible();
      await assertNoVisualOverflow(page);

      await page.locator("#teachers-search").fill("amine");
      await waitForAllLoadingDone(page);
      await expect(teachersTable.locator("tbody tr").first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      // Sort by Name, Email, Phone Number
      for (const colHeader of ["Name", "Email", "Phone Number"]) {
        const sortBtn = teachersTable.locator(`thead th[data-label="${colHeader}"] button`);
        await expect(sortBtn).toBeVisible();
        await sortBtn.click();
        await waitForAllLoadingDone(page);
      }

      // Pagination check (if multiple pages)
      const teacherNextBtn = teachersTable.getByRole("button", { name: /^Next$/i });
      if (await teacherNextBtn.isEnabled()) {
        await teacherNextBtn.click();
        await waitForAllLoadingDone(page);
        const teacherPrevBtn = teachersTable.getByRole("button", { name: /^Previous$/i });
        await expect(teacherPrevBtn).toBeEnabled();
        await teacherPrevBtn.click();
        await waitForAllLoadingDone(page);
      }

      // 2) /parents
      await page.goto("/parents");
      visitedRoutes.add("/parents");
      await waitForAllLoadingDone(page);
      const parentsTable = page.locator('[data-label="parents-table"]');
      await expect(parentsTable).toBeVisible();
      await assertNoVisualOverflow(page);

      await page.locator('[data-label="parents-per-page-select"]').selectOption("10");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="parents-gender-select"]').selectOption("male");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="parents-gender-select"]').selectOption("");
      await waitForAllLoadingDone(page);

      await page.locator("#parents-search").fill("mourad");
      await waitForAllLoadingDone(page);
      await expect(parentsTable.locator("tbody tr").first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      for (const colHeader of ["Name", "Email", "Gender"]) {
        const sortBtn = parentsTable.locator(`thead th[data-label="${colHeader}"] button`);
        if ((await sortBtn.count()) > 0) {
          await sortBtn.click();
          await waitForAllLoadingDone(page);
        }
      }

      // 3) /users
      await page.goto("/users");
      visitedRoutes.add("/users");
      await waitForAllLoadingDone(page);
      const usersTable = page.locator('[data-label="users-table"]');
      await expect(usersTable).toBeVisible();
      await assertNoVisualOverflow(page);

      await page.locator('[data-label="users-role-filter"]').selectOption("student");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="users-role-filter"]').selectOption("");
      await waitForAllLoadingDone(page);

      await page.locator("#users-search").fill("lina");
      await waitForAllLoadingDone(page);
      await expect(usersTable.locator("tbody tr").first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      for (const colHeader of ["Name", "Email", "Role", "Gender"]) {
        const sortBtn = usersTable.locator(`thead th[data-label="${colHeader}"] button`);
        if ((await sortBtn.count()) > 0) {
          await sortBtn.click();
          await waitForAllLoadingDone(page);
        }
      }

      // School staff RBAC table
      const staffTable = page.locator('[data-label="school-staff-rbac-table"]');
      await expect(staffTable).toBeVisible();
      await expect(staffTable.locator('[data-label^="owner-perms-locked-"]').first()).toBeDisabled();
      await page.locator("#school-staff-rbac-search").fill("sarah");
      await expect(staffTable.locator("tbody tr", { hasText: /sarah/i }).first()).toBeVisible();
      await page.locator("#school-staff-rbac-search").fill("");

      // 4) /users/:id (student, teacher, parent)
      const [studentsApiRes, teachersApiRes, parentsApiRes] = await Promise.all([
        request.get(`${API_URL}/users?role=student&search=lina&perPage=5`, { headers }),
        request.get(`${API_URL}/teachers?search=amine&perPage=5`, { headers }),
        request.get(`${API_URL}/parents?search=mourad&perPage=5`, { headers }),
      ]);
      expect(studentsApiRes.status()).toBe(200);
      expect(teachersApiRes.status()).toBe(200);
      expect(parentsApiRes.status()).toBe(200);

      const student1UserId = (await studentsApiRes.json())?.data?.[0]?.id;
      const teacher1Row = (await teachersApiRes.json())?.data?.[0];
      const teacher1UserId = teacher1Row?.user_id || teacher1Row?.user?.id;
      const parent1Row = (await parentsApiRes.json())?.data?.[0];
      const parent1UserId = parent1Row?.user_id || parent1Row?.user?.id;

      expect(student1UserId).toBeTruthy();
      expect(teacher1UserId).toBeTruthy();
      expect(parent1UserId).toBeTruthy();

      // Student detail page (/users/:id)
      await page.goto(`/users/${student1UserId}`);
      visitedRoutes.add("/users/:id");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await expect(page.locator("svg").first()).toBeVisible();

      // Chart toggle & SegmentedTabs (period & grouping)
      const switchChartBtn = page.getByRole("button", { name: /Switch to (line|bar) chart/i });
      await expect(switchChartBtn).toBeVisible();
      await switchChartBtn.click();
      await expect(page.getByRole("button", { name: /Switch to bar chart/i })).toBeVisible();
      await page.getByRole("button", { name: /Switch to bar chart/i }).click();

      const periodTablist = page
        .locator('[role="tablist"]')
        .filter({ has: page.locator('[data-label="10days"]') });
      const groupingTablist = page
        .locator('[role="tablist"]')
        .filter({ has: page.locator('[data-label="all"]') })
        .filter({ hasNot: page.locator('[data-label="10days"]') });

      for (const id of ["1h", "day", "week", "10days", "month", "all"]) {
        await periodTablist.locator(`[data-label="${id}"]`).click();
      }
      for (const id of ["1h", "day", "week", "month", "all"]) {
        await groupingTablist.locator(`[data-label="${id}"]`).click();
      }

      // Click enrolled group row to filter checkouts & click Show all checkouts to reset
      const groupsTableOnUser = page.locator('[data-label="Groups"]');
      await expect(groupsTableOnUser).toBeVisible();
      const firstStudentGroupRow = groupsTableOnUser.locator("tbody tr[data-row-key]").first();
      if ((await firstStudentGroupRow.count()) > 0) {
        await firstStudentGroupRow.click();
        const showAllBtn = page.getByRole("button", { name: /Show all checkouts/i });
        await expect(showAllBtn).toBeVisible();
        await showAllBtn.click();
        await expect(showAllBtn).not.toBeVisible();
      }

      // Teacher detail page (/users/:id)
      await page.goto(`/users/${teacher1UserId}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await expect(page.locator('[data-label="teacher-payouts-section"]')).toBeVisible();

      await page.locator('[data-label="payout-scope-month"]').click();
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="payout-scope-all"]').click();
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="Previous month"]').click();
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="Next month"]').click();
      await waitForAllLoadingDone(page);

      const teacherGroupsTable = page.locator('[data-label="Groups"]');
      const firstTeacherGroupRow = teacherGroupsTable.locator("tbody tr[data-row-key]").first();
      if ((await firstTeacherGroupRow.count()) > 0) {
        await firstTeacherGroupRow.click();
        const studentsSubTable = page.locator('[data-label="Students"]');
        await expect(studentsSubTable).toBeVisible();
      }

      // Parent detail page (/users/:id)
      await page.goto(`/users/${parent1UserId}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      const parentStudentSearch = page.locator('input[placeholder*="Search students"]');
      await expect(parentStudentSearch).toBeVisible();
      await parentStudentSearch.fill("Lina");
      await expect(page.getByText(/Lina Bouzid/i).first()).toBeVisible();
      await parentStudentSearch.fill("");

      await page.locator('[data-label="Collapse students"]').click();
      await expect(page.locator('[data-label="Expand students"]')).toBeVisible();
      await page.locator('[data-label="Expand students"]').click();
      await expect(page.locator('[data-label="Collapse students"]')).toBeVisible();

      // 5) /students (admin view)
      await page.goto("/students");
      visitedRoutes.add("/students");
      await waitForAllLoadingDone(page);
      const studentsTable = page.locator('[data-label="students-table"]');
      await expect(studentsTable).toBeVisible();
      await assertNoVisualOverflow(page);

      await page.locator("#students-table-search").fill("lina");
      await waitForAllLoadingDone(page);
      await expect(studentsTable.locator("tbody tr").first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      const nameSortBtn = studentsTable.locator('thead th[data-label="Name"] button');
      if ((await nameSortBtn.count()) > 0) {
        await nameSortBtn.click();
        await waitForAllLoadingDone(page);
      }

      await expect(page.locator('[data-label="selected-student-status-badge"]')).toBeVisible();

      // -----------------------------------------------------------------------
      // B. Parent1: /students (Parents/MyStudents)
      // -----------------------------------------------------------------------
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.parent1);
      await page.goto("/students");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await page.locator("#parent-students-search").fill("Lina");
      await expect(page.locator("tbody tr", { hasText: /Lina/i }).first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();

      // Open & close wallet deposit dialog (read-only check)
      const openWalletBtn = page.locator('[data-label="open-wallet-deposit"]').first();
      await expect(openWalletBtn).toBeVisible();
      await openWalletBtn.click();
      const parentWalletDialog = page.locator('[data-label="wallet-deposit-dialog"]');
      await expect(parentWalletDialog).toBeVisible();
      await parentWalletDialog.locator('[data-label="dialog-close"]').click();
      await expect(parentWalletDialog).not.toBeVisible();

      // Navigate via View student icon -> /users/:id
      await page.locator('[data-label="View student"]').first().click();
      await page.waitForURL(/\/users\/[^/]+$/, { timeout: 15_000 });
      await waitForAllLoadingDone(page);

      // -----------------------------------------------------------------------
      // C. Teacher1: /students (Teachers/MyStudents) & /my-exams (Teachers/MyExams)
      // -----------------------------------------------------------------------
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.teacher1);
      await page.goto("/students");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await page.locator("#teacher-students-search").fill("Lina");
      await expect(page.locator("tbody tr", { hasText: /Lina/i }).first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();

      const teacherStudentSort = page.locator('thead th[data-label="Name"] button');
      if ((await teacherStudentSort.count()) > 0) {
        await teacherStudentSort.click();
      }
      await page.locator('[data-label="View student"]').first().click();
      await page.waitForURL(/\/users\/[^/]+$/, { timeout: 15_000 });
      await waitForAllLoadingDone(page);

      await page.goto("/my-exams");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await expect(page.getByRole("button", { name: /Create exam/i }).first()).toBeVisible();

      // -----------------------------------------------------------------------
      // D. Student1: /my-checkouts, /my-receipts, /my-exams
      // -----------------------------------------------------------------------
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.student1);

      // /my-checkouts
      await page.goto("/my-checkouts");
      visitedRoutes.add("/my-checkouts");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await submitAndAwaitResponse(page, {
        button: page.getByRole("button", { name: /^Refresh$/i }),
        urlPattern: /\/api\/user\/checkouts/,
        method: "GET",
        expectedStatus: 200,
      });

      const myDepositBtn = page.locator('[data-label="my-checkouts-wallet-deposit"]');
      if (await myDepositBtn.isVisible()) {
        await myDepositBtn.click();
        const myDepositDialog = page.locator('[data-label="my-checkouts-wallet-deposit-dialog"]');
        await expect(myDepositDialog).toBeVisible();
        await myDepositDialog.locator('[data-label="dialog-close"]').click();
        await expect(myDepositDialog).not.toBeVisible();
      }

      // /my-receipts
      await page.goto("/my-receipts");
      visitedRoutes.add("/my-receipts");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await submitAndAwaitResponse(page, {
        button: page.getByRole("button", { name: /^Refresh$/i }),
        urlPattern: /\/api\/user\/receipts/,
        method: "GET",
        expectedStatus: 200,
      });

      await page.locator("#my-receipts-search").fill("4500");
      await expect(page.locator("tbody tr", { hasText: /4,500|4500/ }).first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();

      await page.locator("#my-receipts-search").fill("ZZZ-NO-MATCH-999");
      const emptyClearBtn = page.getByRole("cell").getByRole("button", { name: /^Clear search$/i });
      await expect(emptyClearBtn).toBeVisible();
      await emptyClearBtn.click();

      for (const colHeader of ["Amount", "Date", "Type"]) {
        const sortBtn = page.locator(`thead th[data-label="${colHeader}"] button`);
        if ((await sortBtn.count()) > 0) {
          await sortBtn.click();
        }
      }

      // /my-exams (Student)
      await page.goto("/my-exams");
      visitedRoutes.add("/my-exams");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await submitAndAwaitResponse(page, {
        button: page.getByRole("button", { name: /^Refresh$/i }),
        urlPattern: /\/api\/user\/exams/,
        method: "GET",
        expectedStatus: 200,
      });

      await page.locator("#student-exams-search").fill("BAC Mathematics");
      await expect(page.locator("tbody tr", { hasText: /BAC Mathematics/i }).first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();

      for (const colHeader of ["Exam", "Date", "Questions", "Score"]) {
        const sortBtn = page.locator(`thead th[data-label="${colHeader}"] button`);
        if ((await sortBtn.count()) > 0) {
          await sortBtn.click();
        }
      }

      const viewAnswersBtn = page.locator('[data-label="View answers"]').first();
      if (await viewAnswersBtn.isVisible()) {
        await viewAnswersBtn.click();
        const answersDialog = page.locator('[role="dialog"]');
        await expect(answersDialog).toBeVisible();
        await expect(answersDialog.locator('[data-label="student-answers-page"]')).toBeVisible();
        await answersDialog.locator('[data-label="dialog-close"]').click();
        await expect(answersDialog).not.toBeVisible();
      }

      for (const route of SLICE_D_ROUTES) {
        expect(visitedRoutes.has(route), `Missing Slice D route coverage: ${route}`).toBe(true);
      }

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("2. Teachers CRUD (/teachers): validation, generate email, phones, levels/modules chips, edit, view, delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const teacherEmail = `e2e.teacher.${stamp}@niro.test`;
    const firstName = `Kamel${stamp}`;
    const updatedFirst = `KamelUpdated${stamp}`;
    let createdUserId = null;
    let headers = null;

    await loginViaUI(page, ACTORS.school1Admin);
    headers = await getAuthHeaders(page);

    try {
      await page.goto("/teachers");
      await waitForAllLoadingDone(page);

      const teachersTable = page.locator('[data-label="teachers-table"]');
      await expect(teachersTable).toBeVisible();

      // Open Add Teacher dialog & test empty validation
      await page.locator('[data-label="add-teacher-btn"]').click();
      const dialog = page.locator('[data-label="teacher-form-dialog"]');
      await expect(dialog).toBeVisible();

      await page.locator('[data-label="teacher-form-submit-btn"]').click();
      await expect(dialog.locator('[role="alert"]').first()).toBeVisible();

      // Fill fields & generate email
      await page.locator('[data-label="teacher-lastname-input"]').fill("Ziani");
      await page.locator('[data-label="teacher-firstname-input"]').fill(firstName);
      await page.locator('[data-label="teacher-birthdate-input"]').fill("1989-07-20");
      await page.locator('[data-label="teacher-birthplace-input"]').fill("Algiers");
      await page.locator('[data-label="teacher-address-input"]').fill("Kouba Street 14");
      await page.locator('[data-label="teacher-gender-select"]').selectOption("male");
      await page.locator('[data-label="teacher-percentage-input"]').fill("65");

      await page.locator('[data-label="teacher-generate-email-btn"]').click();
      await expect(page.locator('[data-label="teacher-email-input"]')).toHaveValue(/@niro\.edu$/);
      await page.locator('[data-label="teacher-email-input"]').fill(teacherEmail);

      // Phone add & remove
      await page.locator('[data-label="teacher-phone-1"]').fill("0555112233");
      await dialog.getByRole("button", { name: /Add phone/i }).click();
      await expect(page.locator('[data-label="teacher-phone-2"]')).toBeVisible();
      await page.locator('[data-label="teacher-phone-2"]').fill("0555998877");
      await dialog.locator('[data-label="Remove phone"]').last().click();
      await expect(page.locator('[data-label="teacher-phone-2"]')).toHaveCount(0);

      // Levels select & chip remove
      await page.locator('[data-label="teacher-levels-select"]').selectOption("high school");
      await page.locator('[data-label="teacher-levels-select"]').selectOption("middle school");
      const levelChips = dialog.locator("ul").first().locator("li");
      await expect(levelChips).toHaveCount(2);
      await levelChips.last().locator("button").click();
      await expect(levelChips).toHaveCount(1);

      // Module SelectOption search & chip remove
      await selectOptionViaSearch(page, "teacher-module", "math");
      await selectOptionViaSearch(page, "teacher-module", "physics");
      const moduleChips = dialog.locator("ul").nth(1).locator("li");
      await expect(moduleChips).toHaveCount(2);
      await moduleChips.last().locator("button").click();
      await expect(moduleChips).toHaveCount(1);

      // Submit Add Teacher
      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="teacher-form-submit-btn"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdJson = await createRes.json();
      createdUserId = createdJson?.user_id || createdJson?.user?.id || createdJson?.id;
      expect(createdUserId).toBeTruthy();
      await expect(dialog).not.toBeVisible();

      // Search & verify row
      await page.locator("#teachers-search").fill(teacherEmail);
      await waitForAllLoadingDone(page);
      const createdRow = teachersTable.locator("tbody tr", { hasText: teacherEmail });
      await expect(createdRow).toBeVisible();
      await expect(
        createdRow.locator(`[data-label="teacher-cut-badge-${createdUserId}"]`)
      ).toContainText("65%");

      // Edit Teacher
      await page.locator(`[data-label="edit-teacher-${createdUserId}"]`).click();
      await expect(dialog).toBeVisible();
      await expect(page.locator('[data-label="teacher-email-input"]')).toBeDisabled();
      await page.locator('[data-label="teacher-firstname-input"]').fill(updatedFirst);
      await page.locator('[data-label="teacher-percentage-input"]').fill("75");

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="teacher-form-submit-btn"]'),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(dialog).not.toBeVisible();
      await expect(
        teachersTable.locator("tbody tr", { hasText: updatedFirst })
      ).toBeVisible();
      await expect(
        page.locator(`[data-label="teacher-cut-badge-${createdUserId}"]`)
      ).toContainText("75%");

      // View Teacher -> /users/:id
      await page.locator(`[data-label="view-teacher-${createdUserId}"]`).click();
      await page.waitForURL(new RegExp(`/users/${createdUserId}$`), { timeout: 15_000 });
      await waitForAllLoadingDone(page);

      // Back to /teachers & test Delete cancel then confirm
      await page.goto("/teachers");
      await waitForAllLoadingDone(page);
      await page.locator("#teachers-search").fill(teacherEmail);
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="delete-teacher-${createdUserId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await alertDialog.locator('[data-label="niro-alert-cancel"]').click();
      await expect(alertDialog).not.toBeVisible();
      await expect(teachersTable.locator("tbody tr", { hasText: teacherEmail })).toBeVisible();

      await page.locator(`[data-label="delete-teacher-${createdUserId}"]`).click();
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(teachersTable.locator("tbody tr", { hasText: teacherEmail })).toHaveCount(0);
      createdUserId = null;

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      await deleteUserViaApi(request, headers, createdUserId);
      diag.dispose();
    }
  });

  test("3. Students lifecycle (/students): register, activate, Fees, Wallet, InfoStudent & GroupRegister, Checkouts pay & session pay, delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const studentEmail = `e2e.stud.${stamp}@niro.test`;
    const studentFirst = `Salma${stamp}`;
    let createdUserId = null;
    let createdStudentId = null;
    let headers = null;

    await loginViaUI(page, ACTORS.school1Admin);
    headers = await getAuthHeaders(page);

    try {
      await page.goto("/students");
      await waitForAllLoadingDone(page);

      const studentsTable = page.locator('[data-label="students-table"]');
      await expect(studentsTable).toBeVisible();

      // 1) Open Register Student dialog & test validation
      await page.locator('[data-label="student-register"]').click();
      const formDialog = page.locator('[data-label="student-form-dialog"]');
      await expect(formDialog).toBeVisible();

      await page.locator('[data-label="student-save"]').click();
      await expect(formDialog.locator('[role="alert"]').first()).toBeVisible();

      await page.locator('[data-label="student-lastname-input"]').fill("Khelifi");
      await page.locator('[data-label="student-firstname-input"]').fill(studentFirst);
      await page.locator('[data-label="student-birthplace-input"]').fill("Blida");
      await page.locator('[data-label="student-address-input"]').fill("Didouche Mourad");
      await page.locator('[data-label="student-birthdate-input"]').fill("2008-09-10");
      await page.locator('[data-label="student-gender-select"]').selectOption("female");

      await page.locator('[data-label="student-generate-email-btn"]').click();
      await expect(page.locator('[data-label="student-email-input"]')).toHaveValue(/@niro\.edu$/);
      await page.locator('[data-label="student-email-input"]').fill(studentEmail);

      await selectOptionViaSearch(page, "student-level");

      await page.locator('[data-label="student-phone-1"]').fill("0555334455");
      await page.locator('[data-label="student-add-phone-btn"]').click();
      await expect(page.locator('[data-label="student-phone-2"]')).toBeVisible();
      await page.locator('[data-label="student-phone-2"]').fill("0555667788");
      await page.locator('[data-label="student-remove-phone-2"]').click();
      await expect(page.locator('[data-label="student-phone-2"]')).toHaveCount(0);

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="student-save"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdJson = await createRes.json();
      createdStudentId = createdJson?.id || createdJson?.student?.id;
      createdUserId = createdJson?.user_id || createdJson?.user?.id;
      expect(createdStudentId).toBeTruthy();
      expect(createdUserId).toBeTruthy();
      await expect(formDialog).not.toBeVisible();

      // Search & verify Pending Activation badge in table and sidebar
      await page.locator("#students-table-search").fill(studentEmail);
      await waitForAllLoadingDone(page);
      const studentRow = studentsTable.locator("tbody tr", { hasText: studentEmail });
      await expect(studentRow).toBeVisible();
      await expect(
        studentRow.locator(`[data-label="student-status-badge-${createdUserId}"]`)
      ).toContainText(/Pending/i);
      await page.locator(`[data-label="student-select-${createdUserId}"]`).click();
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="selected-student-status-badge"]')).toContainText(
        /Pending/i
      );

      // 2) Activate student via sidebar Activate button
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="student-activate-btn"]'),
        urlPattern: new RegExp(`/api/students/${createdStudentId}/activate$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(page.locator('[data-label="selected-student-status-badge"]')).toContainText(
        /Activated/i
      );
      await expect(
        studentRow.locator(`[data-label="student-status-badge-${createdUserId}"]`)
      ).toContainText(/Activated/i);

      // 3) InfoStudent -> GroupRegister -> InfoStudent -> StudentInscriptionFee -> GroupRegister -> Enroll
      await page.locator('[data-label="student-register-group"]').click();
      const infoDialog = page.locator('[data-label="student-info-dialog"]');
      await expect(infoDialog).toBeVisible();

      const regTable = page.locator('[data-label="group-register-table"]');
      await expect(regTable).toBeVisible();

      // Click Cancel to visit InfoStudent ("groups") step
      await regTable.getByRole("button", { name: /^Cancel$/i }).click();
      await expect(infoDialog.getByText(/Student's Groups/i)).toBeVisible();

      // Visit Inscription Fees inside InfoStudent (test validation & Cancel)
      const infoFeesBtn = infoDialog.getByRole("button", { name: /Inscription Fees/i });
      if (await infoFeesBtn.isVisible()) {
        await infoFeesBtn.click();
        await expect(page.locator("#student-fee-amount")).toBeVisible();
        await page.locator("#student-fee-amount").fill("0");
        await infoDialog.getByRole("button", { name: /^Pay$/i }).click();
        await expect(infoDialog.locator('[role="alert"]').first()).toBeVisible();
        await infoDialog.getByRole("button", { name: /^Cancel$/i }).click();
        await expect(infoDialog.getByText(/Student's Groups/i)).toBeVisible();
      }

      // Go back to GroupRegister
      await infoDialog.getByRole("button", { name: /Register new group/i }).click();
      await expect(regTable).toBeVisible();

      const firstGroupCheckbox = regTable.locator('[data-label^="group-register-checkbox-"]').first();
      await expect(firstGroupCheckbox).toBeVisible();
      const cbLabel = await firstGroupCheckbox.getAttribute("data-label");
      const firstGroupId = cbLabel.replace("group-register-checkbox-", "");
      await firstGroupCheckbox.check();

      // Adjust discount stepper (+ then -)
      const regDiscountPlus = regTable.locator(
        `[data-label="group-register-discount-${firstGroupId}-plus"]`
      );
      if (await regDiscountPlus.isEnabled()) {
        await regDiscountPlus.click();
        await regTable
          .locator(`[data-label="group-register-discount-${firstGroupId}-minus"]`)
          .click();
      }

      const enrollResPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/students/${createdStudentId}/groups`) &&
          res.request().method() === "POST",
        { timeout: 25_000 }
      );
      await page.locator('[data-label="group-register-submit-btn"]').click();
      // Handle optional max-capacity confirmation
      const capacityAlert = page.locator('[data-label="niro-alert-dialog"]');
      if (await capacityAlert.isVisible({ timeout: 1500 }).catch(() => false)) {
        await capacityAlert.locator('[data-label="niro-alert-confirm"]').click();
      }
      const enrollRes = await enrollResPromise;
      expect(enrollRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(infoDialog).not.toBeVisible();

      // 4) Sidebar Inscription Fee dialog (Fees.jsx)
      await page.locator('[data-label="student-pay-inscription-fee"]').click();
      const feesDialog = page.locator('[data-label="student-fees-dialog"]');
      await expect(feesDialog).toBeVisible();

      await page.locator("#fee-amount").fill("0");
      await feesDialog.getByRole("button", { name: /^Pay$/i }).click();
      await expect(feesDialog.locator('[role="alert"]').first()).toBeVisible();

      await page.locator("#fee-amount").fill("1000");
      await page.locator("#fee-type").fill("inscription fee");
      await submitAndAwaitResponse(page, {
        button: feesDialog.getByRole("button", { name: /^Pay$/i }),
        urlPattern: /\/api\/inscription_fees\/pay$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      if (await feesDialog.isVisible().catch(() => false)) {
        await feesDialog.locator('[data-label="dialog-close"]').click().catch(() => {});
      }
      await expect(page.locator('[aria-label="Inscription fee is paid"]')).toBeVisible();

      // 5) Sidebar Wallet + / - (WalletReceipt)
      await page.locator('[data-label="student-wallet-deposit-btn"]').click();
      const walletDialog = page.locator('[data-label="student-wallet-dialog"]');
      await expect(walletDialog).toBeVisible();

      await page.locator("#wallet-amount").fill("0");
      await walletDialog.getByRole("button", { name: /^Deposit$/i }).click();
      await expect(walletDialog.locator('[role="alert"]').first()).toBeVisible();

      await page.locator("#wallet-amount").fill("500");
      await submitAndAwaitResponse(page, {
        button: walletDialog.getByRole("button", { name: /^Deposit$/i }),
        urlPattern: /\/api\/wallet\/add$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      if (await walletDialog.isVisible().catch(() => false)) {
        await walletDialog.locator('[data-label="dialog-close"]').click().catch(() => {});
      }

      await page.locator('[data-label="student-wallet-withdraw-btn"]').click();
      await expect(walletDialog).toBeVisible();
      await page.locator("#wallet-amount").fill("200");
      await submitAndAwaitResponse(page, {
        button: walletDialog.getByRole("button", { name: /^Withdraw$/i }),
        urlPattern: /\/api\/wallet\/add$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      if (await walletDialog.isVisible().catch(() => false)) {
        await walletDialog.locator('[data-label="dialog-close"]').click().catch(() => {});
      }

      // 6) Checkouts inline Wallet Bar (auto-checkout toggle & wallet deposit)
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="checkouts-auto-checkout-toggle"]'),
        urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
        method: "PUT",
        expectedStatus: 200,
      });

      await page.locator('[data-label="checkouts-wallet-deposit"]').click();
      const checkoutsDepositDialog = page.locator('[data-label="checkouts-wallet-deposit-dialog"]');
      await expect(checkoutsDepositDialog).toBeVisible();
      await checkoutsDepositDialog.getByRole("button", { name: /1,000|1000/ }).click();
      await checkoutsDepositDialog.getByRole("button", { name: /bank transfer/i }).click();
      await checkoutsDepositDialog
        .locator('[data-label="wallet-deposit-notes"]')
        .fill("E2E deposit note");
      // Uncheck auto-settle so unpaid checkout stays unpaid for step 7
      await checkoutsDepositDialog.locator('[data-label="wallet-deposit-auto-settle"]').uncheck();

      await submitAndAwaitResponse(page, {
        button: checkoutsDepositDialog.locator('[data-label="wallet-deposit-submit"]'),
        urlPattern: /\/api\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(checkoutsDepositDialog).not.toBeVisible();

      // 7) Checkouts table: settle unpaid checkout + session payment
      const unpaidCheckbox = page.locator('[data-label^="checkout-select-"]').first();
      await expect(unpaidCheckbox).toBeVisible();
      const unpaidCbLabel = await unpaidCheckbox.getAttribute("data-label");
      const checkoutId = unpaidCbLabel.replace("checkout-select-", "");
      await unpaidCheckbox.check();

      // Step discount + / -
      const discountPlus = page.locator(`[data-label="checkout-discount-${checkoutId}-plus"]`);
      if (await discountPlus.isEnabled()) {
        await discountPlus.click();
        await page.locator(`[data-label="checkout-discount-${checkoutId}-minus"]`).click();
      }
      await expect(page.locator(`[data-label="checkout-paid-${checkoutId}-input"]`)).toBeVisible();

      // Pay checkout -> CheckoutReceipt -> Print & Done
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="checkouts-pay-btn"]'),
        urlPattern: /\/api\/checkouts\/pay$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(page.locator('[data-label="checkouts-print-btn"]')).toBeVisible();
      await expect(page.locator('[data-label="checkouts-done-btn"]')).toBeVisible();
      await page.locator('[data-label="checkouts-done-btn"]').click();
      await waitForAllLoadingDone(page);

      // Paid row -> pay by sessions stepper
      const sessionCheckbox = page.locator('[data-label^="checkout-session-select-"]').first();
      await expect(sessionCheckbox).toBeVisible();
      const sessCbLabel = await sessionCheckbox.getAttribute("data-label");
      const sessGroupId = sessCbLabel.replace("checkout-session-select-", "");
      await sessionCheckbox.check();

      await page.locator(`[data-label="checkout-session-minus-${sessGroupId}"]`).click();
      await page.locator(`[data-label="checkout-session-plus-${sessGroupId}"]`).click();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="checkouts-pay-btn"]'),
        urlPattern: new RegExp(`/api/checkouts/pay_by_sessions/${createdStudentId}$`),
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(page.locator('[data-label="checkouts-done-btn"]')).toBeVisible();
      await page.locator('[data-label="checkouts-done-btn"]').click();
      await waitForAllLoadingDone(page);

      // 8) Delete student: Cancel preserves, Confirm deletes
      await page.locator(`[data-label="student-delete-${createdUserId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await alertDialog.locator('[data-label="niro-alert-cancel"]').click();
      await expect(alertDialog).not.toBeVisible();
      await expect(studentsTable.locator("tbody tr", { hasText: studentEmail })).toBeVisible();

      await page.locator(`[data-label="student-delete-${createdUserId}"]`).click();
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(studentsTable.locator("tbody tr", { hasText: studentEmail })).toHaveCount(0);
      createdUserId = null;

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      await deleteUserViaApi(request, headers, createdUserId);
      diag.dispose();
    }
  });

  test("4. Parents CRUD (/parents): validation, generate email, create, edit, view, delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const parentEmail = `e2e.parent.${stamp}@niro.test`;
    const parentFirst = `Rachid${stamp}`;
    const updatedFirst = `RachidEdit${stamp}`;
    let createdUserId = null;
    let headers = null;

    await loginViaUI(page, ACTORS.school1Admin);
    headers = await getAuthHeaders(page);

    try {
      await page.goto("/parents");
      await waitForAllLoadingDone(page);

      const parentsTable = page.locator('[data-label="parents-table"]');
      await expect(parentsTable).toBeVisible();

      await page.locator('[data-label="add-parent-btn"]').click();
      const dialog = page.locator('[data-label="parents-form-dialog"]');
      await expect(dialog).toBeVisible();

      // Empty validation
      await page.locator('[data-label="parent-form-submit-btn"]').click();
      await expect(dialog.locator('[role="alert"]').first()).toBeVisible();

      // Fill & generate email
      await page.locator('[data-label="parent-lastname-input"]').fill("Amrani");
      await page.locator('[data-label="parent-firstname-input"]').fill(parentFirst);
      await page.locator('[data-label="parent-birthdate-input"]').fill("1980-02-14");
      await page.locator('[data-label="parent-birthplace-input"]').fill("Oran");
      await page.locator('[data-label="parent-address-input"]').fill("El Biar Street 5");
      await page.locator('[data-label="parent-gender-select"]').selectOption("male");
      await page.locator('[data-label="parent-phone-input"]').fill("0555223344");

      await page.locator('[data-label="parent-generate-email-btn"]').click();
      await expect(page.locator('[data-label="parent-email-input"]')).toHaveValue(/@niro\.edu$/);
      await page.locator('[data-label="parent-email-input"]').fill(parentEmail);

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="parent-form-submit-btn"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdJson = await createRes.json();
      createdUserId = createdJson?.user_id || createdJson?.user?.id || createdJson?.id;
      expect(createdUserId).toBeTruthy();
      await expect(dialog).not.toBeVisible();

      await page.locator("#parents-search").fill(parentEmail);
      await waitForAllLoadingDone(page);
      await expect(parentsTable.locator("tbody tr", { hasText: parentEmail })).toBeVisible();

      // Edit Parent
      await page.locator(`[data-label="edit-parent-${createdUserId}"]`).click();
      await expect(dialog).toBeVisible();
      await expect(page.locator('[data-label="parent-email-input"]')).toBeDisabled();
      await page.locator('[data-label="parent-firstname-input"]').fill(updatedFirst);

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="parent-form-submit-btn"]'),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(dialog).not.toBeVisible();
      await expect(parentsTable.locator("tbody tr", { hasText: updatedFirst })).toBeVisible();

      // View Parent -> /users/:id
      await page.locator(`[data-label="view-parent-${createdUserId}"]`).click();
      await page.waitForURL(new RegExp(`/users/${createdUserId}$`), { timeout: 15_000 });
      await waitForAllLoadingDone(page);

      // Delete Parent (Cancel then Confirm)
      await page.goto("/parents");
      await waitForAllLoadingDone(page);
      await page.locator("#parents-search").fill(parentEmail);
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="delete-parent-${createdUserId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await alertDialog.locator('[data-label="niro-alert-cancel"]').click();
      await expect(parentsTable.locator("tbody tr", { hasText: parentEmail })).toBeVisible();

      await page.locator(`[data-label="delete-parent-${createdUserId}"]`).click();
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(parentsTable.locator("tbody tr", { hasText: parentEmail })).toHaveCount(0);
      createdUserId = null;

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      await deleteUserViaApi(request, headers, createdUserId);
      diag.dispose();
    }
  });

  test("5. Users & Staff RBAC (/users): validation, react-select permissions, create, edit, view, staff-permissions-dialog, delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const staffEmail = `e2e.user.${stamp}@niro.test`;
    const firstName = `Nabil${stamp}`;
    const updatedFirst = `NabilEdit${stamp}`;
    let createdUserId = null;
    let headers = null;

    await loginViaUI(page, ACTORS.school1Admin);
    headers = await getAuthHeaders(page);
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));

    try {
      await page.goto("/users");
      await waitForAllLoadingDone(page);

      const usersTable = page.locator('[data-label="users-table"]');
      const staffTable = page.locator('[data-label="school-staff-rbac-table"]');
      await expect(usersTable).toBeVisible();
      await expect(staffTable).toBeVisible();

      // Open Add User modal & test validation
      await page.locator('[data-label="add-user-btn"]').click();
      const userDialog = page.locator('[data-label="user-form-dialog"]');
      await expect(userDialog).toBeVisible();

      await page.locator('[data-label="user-form-submit-btn"]').click();
      await expect(userDialog.locator('[role="alert"]').first()).toBeVisible();

      // Select permissions in react-select (#user-permissions)
      const permSelect = page.locator("#user-permissions");
      await permSelect.click();
      await permSelect.fill("students");
      await page.keyboard.press("Enter");
      await permSelect.fill("parents");
      await page.keyboard.press("Enter");

      await page.locator('[data-label="user-lastname-input"]').fill("Mansour");
      await page.locator('[data-label="user-firstname-input"]').fill(firstName);
      await page.locator('[data-label="user-birthdate-input"]').fill("1992-08-18");
      await page.locator('[data-label="user-birthplace-input"]').fill("Constantine");
      await page.locator('[data-label="user-address-input"]').fill("Bab Ezzouar");
      await page.locator('[data-label="user-gender-select"]').selectOption("male");
      await page.locator('[data-label="user-phone-input"]').fill("0555887766");

      await page.locator('[data-label="user-generate-email-btn"]').click();
      await expect(page.locator('[data-label="user-email-input"]')).toHaveValue(/@niro\.edu$/);
      await page.locator('[data-label="user-email-input"]').fill(staffEmail);

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="user-form-submit-btn"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdJson = await createRes.json();
      createdUserId = createdJson?.user?.id || createdJson?.id;
      expect(createdUserId).toBeTruthy();
      await expect(userDialog).not.toBeVisible();

      // Search & Edit user
      await page.locator("#users-search").fill(staffEmail);
      await waitForAllLoadingDone(page);
      await expect(usersTable.locator("tbody tr", { hasText: staffEmail })).toBeVisible();

      await page.locator(`[data-label="edit-user-${createdUserId}"]`).click();
      await expect(userDialog).toBeVisible();
      await expect(page.locator('[data-label="user-email-input"]')).toBeDisabled();
      await page.locator('[data-label="user-firstname-input"]').fill(updatedFirst);
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="user-form-submit-btn"]'),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(userDialog).not.toBeVisible();
      await expect(usersTable.locator("tbody tr", { hasText: updatedFirst })).toBeVisible();

      // View user -> /users/:id
      await page.locator(`[data-label="view-user-${createdUserId}"]`).click();
      await page.waitForURL(new RegExp(`/users/${createdUserId}$`), { timeout: 15_000 });
      await waitForAllLoadingDone(page);

      // Return to /users & exercise Staff Permissions dialog
      await page.goto("/users");
      await waitForAllLoadingDone(page);
      await page.locator("#school-staff-rbac-search").fill(staffEmail);
      await expect(staffTable.locator("tbody tr", { hasText: staffEmail })).toBeVisible();

      await page.locator(`[data-label="edit-staff-perms-${createdUserId}"]`).click();
      const permDialog = page.locator('[data-label="staff-permissions-dialog"]');
      await expect(permDialog).toBeVisible();

      await page.locator('[data-label="select-all-perms-btn"]').click();
      await page.locator('[data-label="clear-all-perms-btn"]').click();
      await page.locator("#staff-perm-search").fill("teachers");
      await page.locator('[data-label="staff-perm-teachers"] input[type="checkbox"]').check();
      await page.locator("#staff-perm-search").fill("");

      const deptSelect = page.locator('[data-label="staff-department-select"]');
      const deptVal = await deptSelect.evaluate((el) => {
        const opts = Array.from(el.options).filter((o) => o.value);
        return opts[0]?.value || "";
      });
      if (deptVal) {
        await deptSelect.selectOption(deptVal);
      }
      await page.locator('[data-label="staff-role-select"]').selectOption("admin");

      // Cancel first
      await page.locator('[data-label="cancel-staff-permissions-btn"]').click();
      await expect(permDialog).not.toBeVisible();

      // Reopen and Save
      await page.locator(`[data-label="edit-staff-perms-${createdUserId}"]`).click();
      await expect(permDialog).toBeVisible();
      await page.locator('[data-label="staff-role-select"]').selectOption("employee");
      await page.locator('[data-label="staff-perm-students"] input[type="checkbox"]').check();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="save-staff-permissions-btn"]'),
        urlPattern: new RegExp(`/api/schools/${schoolId}/staff/${createdUserId}/permissions$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(permDialog).not.toBeVisible();

      // Delete created user
      await page.locator("#users-search").fill(staffEmail);
      await waitForAllLoadingDone(page);
      await page.locator(`[data-label="delete-user-${createdUserId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(usersTable.locator("tbody tr", { hasText: staffEmail })).toHaveCount(0);
      createdUserId = null;

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      await deleteUserViaApi(request, headers, createdUserId);
      diag.dispose();
    }
  });

  test("6. User Detail (/users/:id) mutations: avatar upload, print, wallet, inscription fee, general info edit, teacher payouts settle & void, receipts print", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const tempEmail = `e2e.detail.${stamp}@niro.test`;
    let tempUserId = null;
    let settledPayoutId = null;
    let settledPayoutVoided = false;
    let headers = null;

    await loginViaUI(page, ACTORS.school1Admin);
    headers = await getAuthHeaders(page);

    try {
      // Get first level id to create a temp student for isolated profile/avatar/wallet/fee mutations
      const levelsRes = await request.get(`${API_URL}/levels?perPage=5`, { headers });
      expect(levelsRes.status()).toBe(200);
      const levelsJson = await levelsRes.json();
      const firstLevelId = (levelsJson?.data || levelsJson)?.[0]?.id;
      expect(firstLevelId).toBeTruthy();

      const createStudentRes = await request.post(`${API_URL}/users`, {
        headers,
        data: {
          role: "student",
          email: tempEmail,
          firstname: `Detail${stamp}`,
          lastname: "Tester",
          birthdate: "2008-03-11",
          birthplace: "Algiers",
          address: "Hydra 9",
          gender: "female",
          phone_number: ["0555010203"],
          level_id: firstLevelId,
        },
      });
      expect([200, 201]).toContain(createStudentRes.status());
      const tempPayload = await createStudentRes.json();
      tempUserId = tempPayload?.user_id || tempPayload?.user?.id;
      expect(tempUserId).toBeTruthy();

      await page.goto(`/users/${tempUserId}`);
      await waitForAllLoadingDone(page);

      // 1) Upload avatar
      const avatarInput = page.locator('input[aria-label="Upload profile picture"]');
      await expect(avatarInput).toBeAttached();
      const uploadPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/picture/change/${tempUserId}`) && res.request().method() === "POST",
        { timeout: 25_000 }
      );
      await avatarInput.setInputFiles({
        name: "avatar.png",
        mimeType: "image/png",
        buffer: TINY_PNG_BUFFER,
      });
      expect((await uploadPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // 2) Print User Profile
      await dismissAllToastsUI(page);
      await page.locator('[data-label="Print user profile"]').click();
      await expect(
        page
          .locator('[data-label="niro-toast"][data-toast-type="success"]')
          .filter({ hasText: /Printing completed successfully/i })
          .first()
      ).toBeVisible({ timeout: 15_000 });
      await dismissAllToastsUI(page);

      // 3) Wallet Card Deposit
      await page.locator('[data-label="user-wallet-deposit-btn"]').click();
      const userWalletDialog = page.locator('[data-label="user-wallet-dialog"]');
      await expect(userWalletDialog).toBeVisible();
      await page.locator("#wallet-amount").fill("1500");
      await submitAndAwaitResponse(page, {
        button: userWalletDialog.getByRole("button", { name: /^Deposit$/i }),
        urlPattern: /\/api\/wallet\/add$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      if (await userWalletDialog.isVisible().catch(() => false)) {
        await userWalletDialog.locator('[data-label="dialog-close"]').click().catch(() => {});
      }

      // 4) Inscription Fee Card (unpaid student)
      await page.locator('[data-label="user-pay-inscription-fee-btn"]').click();
      const userFeesDialog = page.locator('[data-label="user-fees-dialog"]');
      await expect(userFeesDialog).toBeVisible();
      await page.locator("#fee-amount").fill("1000");
      await page.locator("#fee-type").fill("inscription fee");
      await submitAndAwaitResponse(page, {
        button: userFeesDialog.getByRole("button", { name: /^Pay$/i }),
        urlPattern: /\/api\/inscription_fees\/pay$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      if (await userFeesDialog.isVisible().catch(() => false)) {
        await userFeesDialog.locator('[data-label="dialog-close"]').click().catch(() => {});
      }

      // 5) General Information Form edit
      await page.locator("#user-edit-firstname").fill(`DetailEdited${stamp}`);
      await page.locator("#user-edit-address").fill("Updated Hydra 22");
      await page.locator("#user-edit-phone").fill("0555998811");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="user-edit-submit-btn"]'),
        urlPattern: new RegExp(`/api/users/${tempUserId}$`),
        method: "PUT",
        expectedStatus: 200,
      });

      // 6) Teacher /users/:id: CSV exports, payout select/settle/void, student row nav
      const teachersRes = await request.get(`${API_URL}/teachers?search=amine&perPage=5`, {
        headers,
      });
      expect(teachersRes.status()).toBe(200);
      const teacherRow = (await teachersRes.json())?.data?.[0];
      const teacher1UserId = teacherRow?.user_id || teacherRow?.user?.id;
      expect(teacher1UserId).toBeTruthy();

      await page.goto(`/users/${teacher1UserId}`);
      await waitForAllLoadingDone(page);

      // Monthly salary CSV download
      const salaryBtn = page.locator('[data-label="generate-monthly-salary-csv"]');
      if (await salaryBtn.isEnabled()) {
        const downloadPromise = page.waitForEvent("download", { timeout: 10_000 }).catch(() => null);
        await salaryBtn.click();
        await downloadPromise;
      }

      // Traced Teacher Payouts CSV export
      const exportPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET",
        { timeout: 25_000 }
      );
      await page.locator('[data-label="export-teacher-payouts-csv"]').click();
      expect((await exportPromise).status()).toBe(200);

      // Toggle payout select all & settle/void if unpaid items exist
      const selectAllPayouts = page.locator('[data-label="payout-select-all"]');
      if (await selectAllPayouts.isVisible()) {
        await selectAllPayouts.uncheck();
        await selectAllPayouts.check();
      }
      const openSettleBtn = page.locator('[data-label="open-settle-payout"]');
      if (await openSettleBtn.isEnabled()) {
        await openSettleBtn.click();
        const settleDialog = page.locator('[data-label="settle-payout-dialog"]');
        await expect(settleDialog).toBeVisible();
        await page.locator('[data-label="payout-payment-method"]').selectOption("bank_transfer");
        await page.locator('[data-label="payout-notes"]').fill(`E2E Teacher Payout ${stamp}`);

        const settleRes = await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="confirm-settle-payout"]'),
          urlPattern: /\/api\/payouts\/settle$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        const settleJson = await settleRes.json();
        settledPayoutId = settleJson?.payout?.id;
        const refCode = settleJson?.payout?.reference_code;
        expect(settledPayoutId).toBeTruthy();
        expect(refCode).toBeTruthy();
        await expect(settleDialog).not.toBeVisible();

        // Void settled payout immediately to restore clean DB state
        const voidBtn = page.locator(`[data-label="void-payout-${refCode}"]`);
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
        settledPayoutVoided = true;
      }

      // Click Group row -> click Student row -> navigates to /users/:studentUserId
      const teacherGroups = page.locator('[data-label="Groups"]');
      const firstGroupRow = teacherGroups.locator("tbody tr[data-row-key]").first();
      if ((await firstGroupRow.count()) > 0) {
        await firstGroupRow.click();
        const studentsList = page.locator('[data-label="Students"]');
        const firstStudentRow = studentsList.locator("tbody tr[data-row-key]").first();
        if ((await firstStudentRow.count()) > 0) {
          await firstStudentRow.click();
          await page.waitForURL(/\/users\/[^/]+$/, { timeout: 15_000 });
          await waitForAllLoadingDone(page);

          // Print receipt on /users/:id if receipts exist
          const printReceiptBtn = page.locator('[data-label="Print receipt"]').first();
          if (await printReceiptBtn.isVisible()) {
            await dismissAllToastsUI(page);
            await printReceiptBtn.click();
            await expect(
              page
                .locator('[data-label="niro-toast"][data-toast-type="success"]')
                .filter({ hasText: /Printing completed successfully/i })
                .first()
            ).toBeVisible({ timeout: 15_000 });
            await dismissAllToastsUI(page);
          }
        }
      }

      diag.assertClean();
    } finally {
      if (settledPayoutId && !settledPayoutVoided && headers) {
        await request
          .post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers })
          .catch(() => {});
      }
      await deleteUserViaApi(request, headers, tempUserId);
      diag.dispose();
    }
  });

  test("7. Self-views mutations: parent1 /students wallet, student1 /my-checkouts wallet, teacher1 /my-exams actions", async ({
    page,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);

    try {
      // -----------------------------------------------------------------------
      // A. Parent1 /students: auto-checkout toggle & wallet deposit
      // -----------------------------------------------------------------------
      await loginViaUI(page, ACTORS.parent1);
      await page.goto("/students");
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="open-wallet-deposit"]').first().click();
      const parentWalletDialog = page.locator('[data-label="wallet-deposit-dialog"]');
      await expect(parentWalletDialog).toBeVisible();

      const parentToggle = parentWalletDialog.locator('[data-label="wallet-auto-checkout-toggle"]');
      await submitAndAwaitResponse(page, {
        button: parentToggle,
        urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
        method: "PUT",
        expectedStatus: 200,
      });
      // Toggle back to preserve initial setting
      await submitAndAwaitResponse(page, {
        button: parentToggle,
        urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
        method: "PUT",
        expectedStatus: 200,
      });

      await parentWalletDialog.locator('[data-label="wallet-preset-1000"]').click();
      await parentWalletDialog.locator('[data-label="wallet-method-card"]').click();
      await parentWalletDialog.locator('[data-label="wallet-deposit-notes"]').fill("Parent E2E");
      await parentWalletDialog.locator('[data-label="wallet-deposit-auto-settle"]').uncheck();

      await submitAndAwaitResponse(page, {
        button: parentWalletDialog.locator('[data-label="wallet-deposit-submit"]'),
        urlPattern: /\/api\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await parentWalletDialog.locator('[data-label="dialog-close"]').click();
      await expect(parentWalletDialog).not.toBeVisible();

      // -----------------------------------------------------------------------
      // B. Student1 /my-checkouts: auto-checkout toggle & wallet deposit
      // -----------------------------------------------------------------------
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.student1);
      await page.goto("/my-checkouts");
      await waitForAllLoadingDone(page);

      const myAutoToggle = page.locator('[data-label="my-checkouts-auto-checkout-toggle"]');
      await expect(myAutoToggle).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: myAutoToggle,
        urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
        method: "PUT",
        expectedStatus: 200,
      });
      await submitAndAwaitResponse(page, {
        button: myAutoToggle,
        urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
        method: "PUT",
        expectedStatus: 200,
      });

      await page.locator('[data-label="my-checkouts-wallet-deposit"]').click();
      const studentDepositDialog = page.locator('[data-label="my-checkouts-wallet-deposit-dialog"]');
      await expect(studentDepositDialog).toBeVisible();
      await studentDepositDialog.getByRole("button", { name: /1,000|1000/ }).click();
      await studentDepositDialog.getByRole("button", { name: /ccp/i }).click();
      await studentDepositDialog
        .locator('[data-label="wallet-deposit-notes"]')
        .fill("Student E2E deposit");
      await studentDepositDialog.locator('[data-label="wallet-deposit-auto-settle"]').check();

      await submitAndAwaitResponse(page, {
        button: studentDepositDialog.locator('[data-label="wallet-deposit-submit"]'),
        urlPattern: /\/api\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(studentDepositDialog).not.toBeVisible();

      // -----------------------------------------------------------------------
      // C. Teacher1 /my-exams: Create Exam nav, open, close, take exam, details, delete cancel
      // -----------------------------------------------------------------------
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.teacher1);
      await page.goto("/my-exams");
      await waitForAllLoadingDone(page);

      // Verify Create Exam navigation
      await page.getByRole("button", { name: /Create exam/i }).first().click();
      await page.waitForURL(/\/exams\/create$/, { timeout: 15_000 });
      await waitForAllLoadingDone(page);

      await page.goto("/my-exams");
      await waitForAllLoadingDone(page);

      const openBtn = page.locator('[data-label="Open exam"]').first();
      const closeBtn = page.locator('[data-label="Close exam"]').first();

      if (await openBtn.isVisible()) {
        await submitAndAwaitResponse(page, {
          button: openBtn,
          urlPattern: /\/api\/exams\/[^/]+\/open$/,
          method: "PUT",
          expectedStatus: 200,
        });
      }

      // Take Exam button is visible when not closed
      const takeExamBtn = page.getByRole("button", { name: /Take exam/i }).first();
      await expect(takeExamBtn).toBeVisible();
      await takeExamBtn.click();
      await page.waitForURL(/\/exams\/[^/]+\/take$/, { timeout: 15_000 });
      await waitForAllLoadingDone(page);

      await page.goto("/my-exams");
      await waitForAllLoadingDone(page);

      // Exam details navigation
      await page.locator('[data-label="Exam details"]').first().click();
      await page.waitForURL(/\/exams\/[^/]+$/, { timeout: 15_000 });
      await waitForAllLoadingDone(page);

      await page.goto("/my-exams");
      await waitForAllLoadingDone(page);

      // Close exam -> Open exam
      if (await closeBtn.isVisible()) {
        await submitAndAwaitResponse(page, {
          button: closeBtn,
          urlPattern: /\/api\/exams\/[^/]+\/close$/,
          method: "DELETE",
          expectedStatus: 200,
        });
        await expect(page.locator('[data-label="Open exam"]').first()).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="Open exam"]').first(),
          urlPattern: /\/api\/exams\/[^/]+\/open$/,
          method: "PUT",
          expectedStatus: 200,
        });
      }

      // Delete exam confirmation dialog (cancel so seeded exam stays intact)
      await page.locator('[data-label="Delete exam"]').first().click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await alertDialog.locator('[data-label="niro-alert-cancel"]').click();
      await expect(alertDialog).not.toBeVisible();

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
