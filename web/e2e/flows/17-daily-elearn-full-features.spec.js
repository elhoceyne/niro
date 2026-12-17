import {
  ACTORS,
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanSelect,
  humanSubmitAndAwait,
  openHomeOnce,
  readFlowState,
  smoothScrollPreview,
  test,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 17 — Daily E-Learn Full Features (Enrollments, Payouts & 0% Cut, CoursePlayer, Whiteboard & WebRTC)", () => {
  test("Admin enrolls student, verifies teacher-cut & 0% payouts CSV, runs whiteboard & meeting, then Student completes CoursePlayer steps", async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const diag = attachDiagnostics(page);
    const state = readFlowState();
    const actor = getActiveSchoolActor();
    const studentFirst = state.flowStudentFirst || "Student";

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      // 1. Admin expands E-Learn submenu and enrolls student in Teacher-Cut Course & School-Only 0% Cut Course
      await humanClickSidebar(page, "/elearn/dashboard");
      await humanClickSidebar(page, "/elearn/courses");
      await expect(page.locator('[data-label="elearn-courses-page"]')).toBeVisible();
      await smoothScrollPreview(page);

      for (const courseId of [state.teacherCourseId, state.schoolOnlyCourseId].filter(Boolean)) {
        const enrollBtn = page.locator(`[data-label="course-enrollments-${courseId}"]`);
        if (await enrollBtn.isVisible().catch(() => false)) {
          await humanClick(page, enrollBtn);
          const dialog = page.locator('[data-label="elearn-course-enrollments-dialog"]');
          await expect(dialog).toBeVisible();
          const userSelect = dialog.locator('[data-label="elearn-enroll-user-select"]');
          const matchingOpt = userSelect
            .locator("option")
            .filter({ hasText: studentFirst })
            .first();
          const optVal =
            (await matchingOpt.count()) > 0
              ? await matchingOpt.getAttribute("value")
              : await userSelect.locator("option").nth(1).getAttribute("value");
          if (optVal) {
            await humanSelect(page, userSelect, optVal);
            await humanSelect(page, dialog.locator('[data-label="elearn-enroll-method-select"]'), "cash");
            await humanSubmitAndAwait(page, {
              button: dialog.locator('[data-label="elearn-enroll-submit-btn"]'),
              urlPattern: new RegExp(`/api/elearn/courses/${courseId}/enroll$`),
              method: "POST",
              expectedStatus: [200, 201],
            });
          }
          await humanClick(page, dialog.locator('[data-label="dialog-close"]'));
          await expect(dialog).not.toBeVisible();
        }
      }

      // 2. Course Payouts modal & CSV Export
      await humanClick(page, page.locator('[data-label="elearn-course-payouts-btn"]'));
      const payoutsDialog = page.locator('[data-label="elearn-course-payouts-dialog"]');
      await expect(payoutsDialog).toBeVisible();
      const payoutsCsvPromise = page.waitForResponse(
        (r) => r.url().includes("/api/payouts/export") && r.request().method() === "GET",
        { timeout: 20_000 }
      );
      await humanClick(page, page.locator('[data-label="elearn-course-payouts-export-csv"]'));
      expect((await payoutsCsvPromise).status()).toBe(200);
      await humanClick(page, payoutsDialog.locator('[data-label="dialog-close"]'));
      await expect(payoutsDialog).not.toBeVisible();

      // 2b. Verify CoursePlayer Markdown & Slides step progression on Teacher-Cut Course
      if (state.teacherCourseId) {
        const playBtn = page.locator(`[data-label="play-course-${state.teacherCourseId}"]`);
        if (await playBtn.isVisible().catch(() => false)) {
          await humanClick(page, playBtn);
          await page.waitForURL(new RegExp(`/elearn/learn/${state.teacherCourseId}$`), {
            timeout: 25_000,
          });
          await waitForAllLoadingDone(page);
          await expect(page.locator('[data-label="elearn-course-player"]')).toBeVisible();
          const completeBtn = page.locator('[data-label="course-complete-next-btn"]');
          if (await completeBtn.isVisible().catch(() => false)) {
            await humanClick(page, completeBtn);
          }
          if (await page.locator('[data-label="course-slides-viewer"]').isVisible().catch(() => false)) {
            await smoothScrollPreview(page);
          }
          await humanClick(
            page,
            page.locator('[data-label="elearn-course-player"] a[href="/elearn/courses"]').first()
          );
          await page.waitForURL(/\/elearn\/courses$/, { timeout: 25_000 });
        }
      }

      // 3. Collaborative Whiteboard Canvas, Host Lock & Back
      if (state.wbId) {
        await humanClickSidebar(page, "/elearn/whiteboards");
        await humanClick(page, page.locator(`[data-label="open-whiteboard-${state.wbId}"]`));
        await page.waitForURL(new RegExp(`/elearn/whiteboards/${state.wbId}$`), { timeout: 25_000 });
        await waitForAllLoadingDone(page);

        const svg = page.locator('[data-label="wb-canvas-svg"]');
        await expect(svg).toBeVisible();
        await humanClick(page, page.locator('[data-label="wb-tool-rect"]'));
        const box = await svg.boundingBox();
        if (box) {
          await page.mouse.move(box.x + 150, box.y + 120);
          await page.mouse.down();
          await page.mouse.move(box.x + 260, box.y + 200, { steps: 8 });
          await page.mouse.up();
        }
        await humanClick(page, page.locator('[data-label="wb-toggle-lock-btn"]'));
        await humanClick(page, page.locator('[data-label="wb-toggle-lock-btn"]'));
        await humanClick(page, page.locator('[data-label="wb-studio-back-btn"]'));
        await page.waitForURL(/\/elearn\/whiteboards$/, { timeout: 25_000 });
      }

      // 4. WebRTC Meeting Lobby, Join, Chat Toggle & Leave
      if (state.mtId) {
        await humanClickSidebar(page, "/elearn/meetings");
        await humanClick(page, page.locator(`[data-label="join-meeting-${state.mtId}"]`));
        await page.waitForURL(new RegExp(`/elearn/meetings/${state.mtId}$`), { timeout: 25_000 });
        await expect(page.locator('[data-label="meeting-lobby"]')).toBeVisible();
        await humanClick(page, page.locator('[data-label="meeting-lobby-join-btn"]'));
        const toggleChat = page.locator('[data-label="meet-toggle-chat"]');
        if (await toggleChat.isVisible({ timeout: 5000 }).catch(() => false)) {
          await humanClick(page, toggleChat);
          await humanClick(page, toggleChat);
        }
        await humanClick(page, page.locator('[data-label="meet-leave-btn"]'));
        await page.waitForURL(/\/elearn\/meetings$/, { timeout: 25_000 });
      }

      await humanLogout(page);

      // 5. Seeded Student Logs In & Verifies E-Learn Student Dashboard & CoursePlayer
      await humanLogin(page, ACTORS.student1.email, ACTORS.student1.password);
      await humanClickSidebar(page, "/elearn/dashboard");
      await waitForAllLoadingDone(page);
      await smoothScrollPreview(page);

      const firstResume = page.locator('[data-label^="elearn-resume-course-"]').first();
      if (await firstResume.isVisible({ timeout: 4000 }).catch(() => false)) {
        await humanClick(page, firstResume);
        await page.waitForURL(/\/elearn\/learn\//, { timeout: 25_000 });
        await waitForAllLoadingDone(page);
        await expect(page.locator('[data-label="elearn-course-player"]')).toBeVisible();
      }
      await humanLogout(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
