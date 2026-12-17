import {
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanSelect,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  smoothScrollPreview,
  test,
  updateFlowState,
} from "./helpers/humanHelpers.js";

test.describe("Flow 07 — E-Learn Setup (Teacher-Cut Course, School-Only 0% Cut Course, Curriculum Steps, Whiteboards & Meetings)", () => {
  test("Setup Teacher-Cut course & School-Only 0% cut course with Markdown + Slides curriculum, Whiteboard & WebRTC Meeting", async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const diag = attachDiagnostics(page);
    const actor = getActiveSchoolActor();
    const stamp = Date.now().toString().slice(-6);

    const teacherCourseTitle = `Teacher Cut Course ${stamp}`;
    const schoolOnlyCourseTitle = `School-Only Course ${stamp}`;
    const wbTitle = `Flow Board ${stamp}`;
    const mtTitle = `Flow Room ${stamp}`;

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      await humanClickSidebar(page, "/elearn/dashboard");
      await expect(page.locator('[data-label="elearn-dashboard-page"]')).toBeVisible();

      // 1. Course #1: Teacher Cut Course (30% teacher cut + discount price + published + Markdown & Slides)
      await humanClick(page, page.locator('[data-label="elearn-quick-courses"]'));
      await page.waitForURL(/\/elearn\/courses$/, { timeout: 25_000 });
      await smoothScrollPreview(page);

      await humanClick(page, page.locator('[data-label="elearn-create-course-btn"]'));
      const createDialog = page.locator('[data-label="elearn-course-create-dialog"]');
      await expect(createDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="elearn-course-title-input"]'), teacherCourseTitle);
      const cInputs = createDialog.locator("form input");
      await humanType(page, cInputs.nth(1), "High School STEM Candidates");
      await humanType(page, cInputs.nth(2), "2000");
      await humanType(page, cInputs.nth(3), "1600");

      const cSelects = createDialog.locator("form select");
      const firstTeacherOpt = await cSelects.nth(0).locator("option").nth(1).getAttribute("value");
      if (firstTeacherOpt) {
        await humanSelect(page, cSelects.nth(0), firstTeacherOpt);
      }
      await humanSelect(page, cSelects.nth(1), "percentage");
      await humanType(page, cInputs.nth(4), "30");

      const c1Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="elearn-course-create-submit"]'),
        urlPattern: /\/api\/elearn\/courses$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const c1Json = await c1Res.json();
      const teacherCourseId = c1Json?.course?.id ?? c1Json?.id;
      expect(teacherCourseId).toBeTruthy();

      await page.waitForURL(new RegExp(`/elearn/courses/${teacherCourseId}/edit$`), {
        timeout: 25_000,
      });
      const builder = page.locator('[data-label="course-builder-page"]');
      await smoothScrollPreview(page);

      // Publish course in Details tab (JSON PUT when no cover file is uploaded)
      await humanClick(page, page.locator('[data-label="course-builder-tab-details"]'));
      const detailsForm = builder.locator("form").first();
      await humanSelect(page, detailsForm.locator("select").nth(0), "published");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="course-builder-save-btn"]'),
        urlPattern: `/api/elearn/courses/${teacherCourseId}`,
        method: "PUT",
        expectedStatus: 200,
      });

      // Add Section + Markdown Step + Slides Step
      await humanClick(page, page.locator('[data-label="course-builder-tab-curriculum"]'));
      await humanType(page, builder.locator('input[placeholder*="section title" i]'), "Module 1: Foundations");
      await humanSubmitAndAwait(page, {
        button: builder.getByRole("button", { name: /^Add$/i }),
        urlPattern: `/api/elearn/courses/${teacherCourseId}/sections`,
        method: "POST",
        expectedStatus: 201,
      });

      await humanClick(page, builder.getByRole("button", { name: "New Step", exact: true }));
      await humanType(page, builder.locator('input[placeholder*="Lesson 1" i]'), "Step 1: Reading Notes");
      await humanSelect(page, page.locator('[data-label="step-content-type-select"]'), "markdown");
      await humanClick(page, builder.getByRole("button", { name: "H2", exact: true }));
      await humanType(
        page,
        page.locator('[data-label="lesson-markdown-editor"]'),
        "\n\nWelcome to Module 1 study notes."
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="save-course-step-btn"]'),
        urlPattern: `/api/elearn/courses/${teacherCourseId}/lessons`,
        method: "POST",
        expectedStatus: 201,
      });

      await humanClick(page, builder.getByRole("button", { name: /New Step/i }));
      await humanType(page, builder.locator('input[placeholder*="Lesson 1" i]'), "Step 2: Slide Deck");
      await humanSelect(page, page.locator('[data-label="step-content-type-select"]'), "slides");
      await humanClick(page, builder.getByRole("button", { name: /Add Slide/i }));
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="save-course-step-btn"]'),
        urlPattern: `/api/elearn/courses/${teacherCourseId}/lessons`,
        method: "POST",
        expectedStatus: 201,
      });

      // Return to Courses list via UI back link
      await humanClick(page, builder.locator('a[href="/elearn/courses"]').first());
      await smoothScrollPreview(page);

      // 2. Course #2: School-Only Course (NO teacher / 0% cut -> 100% revenue to school)
      await humanClick(page, page.locator('[data-label="elearn-create-course-btn"]'));
      await expect(createDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="elearn-course-title-input"]'), schoolOnlyCourseTitle);
      await humanType(page, cInputs.nth(1), "All Students (School-Owned Content)");
      await humanType(page, cInputs.nth(2), "1000");
      await humanSelect(page, cSelects.nth(0), "");
      await humanType(page, cInputs.nth(4), "0");

      const c2Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="elearn-course-create-submit"]'),
        urlPattern: /\/api\/elearn\/courses$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const c2Json = await c2Res.json();
      const schoolOnlyCourseId = c2Json?.course?.id ?? c2Json?.id;
      await page.waitForURL(new RegExp(`/elearn/courses/${schoolOnlyCourseId}/edit$`), {
        timeout: 25_000,
      });

      await humanClick(page, page.locator('[data-label="course-builder-tab-details"]'));
      await humanSelect(page, builder.locator("form").first().locator("select").nth(0), "published");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="course-builder-save-btn"]'),
        urlPattern: `/api/elearn/courses/${schoolOnlyCourseId}`,
        method: "PUT",
        expectedStatus: 200,
      });

      // Return to Courses via UI link so Sidebar shows
      await humanClick(page, builder.locator('a[href="/elearn/courses"]').first());

      // 3. Setup Collaborative Whiteboard (/elearn/whiteboards)
      await humanClickSidebar(page, "/elearn/whiteboards");
      await humanClick(page, page.locator('[data-label="elearn-create-wb-btn"]'));
      await humanType(page, page.locator('[data-label="elearn-wb-title-input"]'), wbTitle);
      const wbRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="elearn-wb-submit-btn"]'),
        urlPattern: /\/api\/elearn\/whiteboards$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const wbJson = await wbRes.json();
      const wbId = wbJson?.id ?? wbJson?.whiteboard?.id ?? wbJson?.data?.id;
      await expect(page.locator('[data-label="whiteboard-studio"]')).toBeVisible();
      await humanClick(page, page.locator('[data-label="wb-studio-back-btn"]'));

      // 4. Setup WebRTC Meeting (/elearn/meetings)
      await humanClickSidebar(page, "/elearn/meetings");
      await humanClick(page, page.locator('[data-label="elearn-create-mt-btn"]'));
      await humanType(page, page.locator('[data-label="elearn-mt-title-input"]'), mtTitle);
      const mtRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="elearn-mt-submit-btn"]'),
        urlPattern: /\/api\/elearn\/meetings$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const mtJson = await mtRes.json();
      const mtId = mtJson?.id ?? mtJson?.meeting?.id ?? mtJson?.data?.id;
      await expect(page.locator('[data-label="meeting-lobby"]')).toBeVisible();
      await humanClick(page, page.getByRole("button", { name: /Back to Meetings/i }));

      updateFlowState({
        teacherCourseId,
        teacherCourseTitle,
        schoolOnlyCourseId,
        schoolOnlyCourseTitle,
        wbId,
        wbTitle,
        mtId,
        mtTitle,
      });

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
