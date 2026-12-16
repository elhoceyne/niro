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

test.describe("Feature 3G: E-Learn Portal, Online Exams & Cross-School Portals", () => {
  test("E-Learn whiteboards, meetings, courses builder/player/payouts & online exams page (school1Admin)", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const wbTitle = `E2E Miro Board ${stamp}`;
    const mtTitle = `E2E WebRTC Room ${stamp}`;
    const courseTitle = `E2E Physics Course ${stamp}`;

    let createdWbId = null;
    let createdMtId = null;
    let createdCourseId = null;

    await loginViaUI(page, ACTORS.school1Admin);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    const apiHeaders = {
      Authorization: `Bearer ${token}`,
      "X-School-Id": schoolId,
      ...(deptId ? { "X-Department-Id": deptId } : {}),
      Accept: "application/json",
    };

    try {
      // 1. E-Learn Dashboard
      await page.goto("/elearn/dashboard");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="elearn-dashboard-page"]')).toBeVisible();
      await expect(page.locator('[data-label="elearn-quick-whiteboards"]')).toBeVisible();
      await expect(page.locator('[data-label="elearn-quick-meetings"]')).toBeVisible();
      await expect(page.locator('[data-label="elearn-quick-courses"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      // 2. Whiteboards: Create -> Open Studio -> Toggle Lock -> Back -> Delete
      await page.goto("/elearn/whiteboards");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="elearn-whiteboards-page"]')).toBeVisible();

      await page.locator('[data-label="elearn-create-wb-btn"]').click();
      const wbDialog = page.locator('[data-label="elearn-wb-dialog"]');
      await expect(wbDialog).toBeVisible();
      await page.locator('[data-label="elearn-wb-title-input"]').fill(wbTitle);

      const wbCreateRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="elearn-wb-submit-btn"]'),
        urlPattern: /\/api\/elearn\/whiteboards$/,
        method: "POST",
        expectedStatus: 201,
      });
      const wbJson = await wbCreateRes.json();
      createdWbId = wbJson?.id ?? wbJson?.whiteboard?.id ?? wbJson?.data?.id;
      expect(createdWbId).toBeTruthy();

      // Creating a whiteboard navigates directly into the live studio
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="whiteboard-studio"]')).toBeVisible();
      await expect(page.locator('[data-label="wb-canvas-svg"]')).toBeVisible();

      await page.locator('[data-label="wb-toggle-lock-btn"]').click();
      await page.locator('[data-label="wb-studio-back-btn"]').click();
      await waitForAllLoadingDone(page);
      await expect(page.locator(`[data-label="whiteboard-card-${createdWbId}"]`)).toBeVisible();

      await page.locator(`[data-label="delete-whiteboard-${createdWbId}"]`).click();
      const alertDialogWb = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialogWb).toBeVisible();
      const wbDeleteRes = submitAndAwaitResponse(page, {
        button: alertDialogWb.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/elearn/whiteboards/${createdWbId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await wbDeleteRes;
      await expect(page.locator(`[data-label="whiteboard-card-${createdWbId}"]`)).not.toBeVisible();
      createdWbId = null;

      // 3. WebRTC Meetings: Create -> Auto-Enter Lobby -> Back -> Card -> Delete
      await page.goto("/elearn/meetings");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="elearn-meetings-page"]')).toBeVisible();

      await page.locator('[data-label="elearn-create-mt-btn"]').click();
      const mtDialog = page.locator('[data-label="elearn-mt-dialog"]');
      await expect(mtDialog).toBeVisible();
      await page.locator('[data-label="elearn-mt-title-input"]').fill(mtTitle);

      const mtCreateRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="elearn-mt-submit-btn"]'),
        urlPattern: /\/api\/elearn\/meetings$/,
        method: "POST",
        expectedStatus: 201,
      });
      const mtJson = await mtCreateRes.json();
      createdMtId = mtJson?.id ?? mtJson?.meeting?.id ?? mtJson?.data?.id;
      expect(createdMtId).toBeTruthy();

      // Creating a meeting navigates directly to the meeting lobby
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="meeting-lobby"]')).toBeVisible();
      await expect(page.locator('[data-label="meeting-lobby-join-btn"]')).toBeVisible();

      await page.goto("/elearn/meetings");
      await waitForAllLoadingDone(page);
      await expect(page.locator(`[data-label="meeting-card-${createdMtId}"]`)).toBeVisible();
      await page.locator(`[data-label="delete-meeting-${createdMtId}"]`).click();
      const alertDialogMt = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialogMt).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialogMt.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(page.locator(`[data-label="meeting-card-${createdMtId}"]`)).not.toBeVisible();
      createdMtId = null;

      // 4. Courses: Create -> Builder -> Player -> Teacher Payouts Dialog -> Delete
      await page.goto("/elearn/courses");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="elearn-courses-page"]')).toBeVisible();

      await page.locator('[data-label="elearn-create-course-btn"]').click();
      const courseDialog = page.locator('[data-label="elearn-course-create-dialog"]');
      await expect(courseDialog).toBeVisible();
      await page.locator('[data-label="elearn-course-title-input"]').fill(courseTitle);

      const courseCreateRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="elearn-course-create-submit"]'),
        urlPattern: /\/api\/elearn\/courses$/,
        method: "POST",
        expectedStatus: 201,
      });
      const courseJson = await courseCreateRes.json();
      createdCourseId = courseJson?.id ?? courseJson?.course?.id ?? courseJson?.data?.id;
      expect(createdCourseId).toBeTruthy();

      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="course-builder-page"]')).toBeVisible();
      await expect(page.locator('[data-label="course-builder-save-btn"]')).toBeVisible();

      await page.goto("/elearn/courses");
      await waitForAllLoadingDone(page);
      await expect(page.locator(`[data-label="course-card-${createdCourseId}"]`)).toBeVisible();

      await page.locator(`[data-label="play-course-${createdCourseId}"]`).click();
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="elearn-course-player"]')).toBeVisible();

      await page.goto("/elearn/courses");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="elearn-course-payouts-btn"]').click();
      const payoutsDialog = page.locator('[data-label="elearn-course-payouts-dialog"]');
      await expect(payoutsDialog).toBeVisible();
      await expect(payoutsDialog.locator('[data-label="elearn-course-payouts-export-csv"]')).toBeVisible();
      await payoutsDialog.locator("button[aria-label]").first().click();
      await expect(payoutsDialog).not.toBeVisible();

      await page.locator(`[data-label="delete-course-${createdCourseId}"]`).click();
      const alertDialogCourse = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialogCourse).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialogCourse.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(page.locator(`[data-label="course-card-${createdCourseId}"]`)).not.toBeVisible();
      createdCourseId = null;

      // 5. Online Exams list page
      await page.goto("/exams");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="exams-page"]')).toBeVisible();
      await expect(page.locator('[data-label="create-exam-btn"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      diag.assertClean();
    } finally {
      if (createdCourseId) {
        await request.delete(`${API_URL}/elearn/courses/${createdCourseId}`, { headers: apiHeaders }).catch(() => {});
      }
      if (createdMtId) {
        await request.delete(`${API_URL}/elearn/meetings/${createdMtId}`, { headers: apiHeaders }).catch(() => {});
      }
      if (createdWbId) {
        await request.delete(`${API_URL}/elearn/whiteboards/${createdWbId}`, { headers: apiHeaders }).catch(() => {});
      }
      diag.dispose();
    }
  });

  test("Cross-school portals: /parent-portal (parent1) and /my-portal (student1)", async ({ page }) => {
    const diag = attachDiagnostics(page);

    try {
      // 1. Parent Portal
      await loginViaUI(page, ACTORS.parent1);
      await page.goto("/parent-portal");
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="parent-portal-page"]')).toBeVisible();
      await expect(page.locator('[data-label="parent-global-wallet"]')).toBeVisible();
      await expect(page.locator('[data-label^="parent-child-"]').first()).toBeVisible();
      await assertNoVisualOverflow(page);

      await page.locator('[data-label="parent-global-topup-btn"]').click();
      const topupDialog = page.locator('[data-label="parent-global-topup-dialog"]');
      await expect(topupDialog).toBeVisible();
      await expect(topupDialog.locator('[data-label="parent-global-topup-amount"]')).toBeVisible();
      await expect(topupDialog.locator('[data-label="parent-global-topup-confirm"]')).toBeVisible();
      await topupDialog.locator("button[aria-label]").first().click();
      await expect(topupDialog).not.toBeVisible();

      // 2. Student Cross-School Portal
      await page.evaluate(() => window.localStorage.clear());
      await loginViaUI(page, ACTORS.student1);
      await page.goto("/my-portal");
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="my-portal-page"]')).toBeVisible();
      await expect(page.locator('[data-label="my-portal-tab-groups"]')).toBeVisible();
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
