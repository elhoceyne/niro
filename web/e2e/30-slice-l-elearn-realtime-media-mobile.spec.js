import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { chromium } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  BASE_URL,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  expect,
  loginViaUI,
  setLocaleAndTheme,
  submitAndAwaitResponse,
  test,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

// Valid 1x1 transparent PNG
const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function resolveChromiumExecutable() {
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH && fs.existsSync(process.env.PLAYWRIGHT_EXECUTABLE_PATH)) {
    return process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  }
  const candidates = [
    path.join(
      os.homedir(),
      "Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
    ),
    path.join(
      os.homedir(),
      "Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
    ),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  return candidates.find((p) => fs.existsSync(p));
}

async function getApiContextHeaders(page) {
  return page.evaluate(() => {
    const token = window.localStorage.getItem("token");
    const schoolId = window.localStorage.getItem("active_school_id");
    const deptId = window.localStorage.getItem("active_department_id");
    return {
      Authorization: `Bearer ${token}`,
      ...(schoolId ? { "X-School-Id": schoolId } : {}),
      ...(deptId ? { "X-Department-Id": deptId } : {}),
      Accept: "application/json",
    };
  });
}

function createTempMediaFiles(stamp) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `niro-slice-l-${stamp}-`));
  const pngPath = path.join(tmpDir, `sample-${stamp}.png`);
  const mp4Path = path.join(tmpDir, `sample-${stamp}.mp4`);
  fs.writeFileSync(pngPath, Buffer.from(TINY_PNG_BASE64, "base64"));
  execSync(
    `ffmpeg -y -f lavfi -i color=c=blue:s=160x120:d=12 -f lavfi -i anullsrc=r=44100:cl=mono -t 12 -c:v libx264 -preset ultrafast -crf 35 -pix_fmt yuv420p -c:a aac "${mp4Path}"`,
    { stdio: "ignore" }
  );
  return { tmpDir, pngPath, mp4Path };
}

async function drawOnSvg(page, svgLocator, offsetX1, offsetY1, offsetX2, offsetY2) {
  const box = await svgLocator.boundingBox();
  expect(box).toBeTruthy();
  const x1 = box.x + offsetX1;
  const y1 = box.y + offsetY1;
  const x2 = box.x + offsetX2;
  const y2 = box.y + offsetY2;
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 6 });
  await page.mouse.up();
}

test.describe.serial("Slice L: E-Learn Portal, 2-Browser Whiteboard/WebRTC, Media 206 Streaming & Mobile Audit", () => {
  test("1. E-Learn Dashboard navigation, KPIs, quick cards & Plan Gate Banner (read-only)", async ({ page }) => {
    const diag = attachDiagnostics(page);

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/elearn/dashboard");
      await waitForAllLoadingDone(page);

      const dashPage = page.locator('[data-label="elearn-dashboard-page"]');
      await expect(dashPage).toBeVisible();

      const planGate = page.locator('[data-label="elearn-plan-gate-banner"]');
      if (await planGate.isVisible().catch(() => false)) {
        await expect(page.locator('[data-label="elearn-upgrade-link"]')).toBeVisible();
      } else {
        // KPI strip
        await expect(dashPage.getByText(/Courses|Published/i).first()).toBeVisible();
        await expect(dashPage.getByText(/Enrollments/i).first()).toBeVisible();
        await expect(dashPage.getByText(/Active Whiteboards/i).first()).toBeVisible();
        await expect(dashPage.getByText(/Live Rooms/i).first()).toBeVisible();
        await expect(dashPage.getByText(/Course Revenue|Avg Completion/i).first()).toBeVisible();

        // Refresh button -> GET /api/elearn/overview
        const refreshRes = page.waitForResponse(
          (res) => res.url().includes("/api/elearn/overview") && res.request().method() === "GET"
        );
        await page.locator('[data-label="elearn-dashboard-refresh-btn"]').click();
        expect((await refreshRes).status()).toBe(200);
        await waitForAllLoadingDone(page);

        // Quick action navigation buttons
        await page.locator('[data-label="elearn-quick-whiteboards"]').click();
        await page.waitForURL(/\/elearn\/whiteboards$/);
        await waitForAllLoadingDone(page);
        await expect(page.locator('[data-label="elearn-whiteboards-page"]')).toBeVisible();

        await page.goto("/elearn/dashboard");
        await waitForAllLoadingDone(page);
        await page.locator('[data-label="elearn-quick-meetings"]').click();
        await page.waitForURL(/\/elearn\/meetings$/);
        await waitForAllLoadingDone(page);
        await expect(page.locator('[data-label="elearn-meetings-page"]')).toBeVisible();

        await page.goto("/elearn/dashboard");
        await waitForAllLoadingDone(page);
        await page.locator('[data-label="elearn-quick-courses"]').click();
        await page.waitForURL(/\/elearn\/courses$/);
        await waitForAllLoadingDone(page);
        await expect(page.locator('[data-label="elearn-courses-page"]')).toBeVisible();

        // Dashboard featured cards navigation
        await page.goto("/elearn/dashboard");
        await waitForAllLoadingDone(page);

        const openWbBtn = page.locator('[data-label^="elearn-dash-open-wb-"]').first();
        if (await openWbBtn.isVisible().catch(() => false)) {
          await openWbBtn.click();
          await page.waitForURL(/\/elearn\/whiteboards\/[^/]+$/);
          await waitForAllLoadingDone(page);
          await expect(page.locator('[data-label="whiteboard-studio"]')).toBeVisible();
          await page.goto("/elearn/dashboard");
          await waitForAllLoadingDone(page);
        }

        const joinMtBtn = page.locator('[data-label^="elearn-dash-join-mt-"]').first();
        if (await joinMtBtn.isVisible().catch(() => false)) {
          await joinMtBtn.click();
          await page.waitForURL(/\/elearn\/meetings\/[^/]+$/);
          await waitForAllLoadingDone(page);
          await expect(page.locator('[data-label="meeting-lobby"]')).toBeVisible();
          await page.goto("/elearn/dashboard");
          await waitForAllLoadingDone(page);
        }

        const editCourseBtn = page.locator('[data-label^="elearn-dash-edit-course-"]').first();
        if (await editCourseBtn.isVisible().catch(() => false)) {
          await editCourseBtn.click();
          await page.waitForURL(/\/elearn\/courses\/[^/]+\/edit$/);
          await waitForAllLoadingDone(page);
          await expect(page.locator('[data-label="course-builder-page"]')).toBeVisible();
          await page.goto("/elearn/dashboard");
          await waitForAllLoadingDone(page);
        }

        const viewCourseBtn = page.locator('[data-label^="elearn-dash-view-course-"]').first();
        if (await viewCourseBtn.isVisible().catch(() => false)) {
          await viewCourseBtn.click();
          await page.waitForURL(/\/elearn\/courses$/);
          await waitForAllLoadingDone(page);
          await expect(page.locator('[data-label="elearn-courses-page"]')).toBeVisible();
        }
      }

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("1b. Plan Gate Banner renders on non-E-Learn school plan (school2Admin)", async ({ page }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [403] });

    try {
      await loginViaUI(page, ACTORS.school2Admin);
      await page.goto("/elearn/dashboard");
      await waitForAllLoadingDone(page);

      const dashPage = page.locator('[data-label="elearn-dashboard-page"]');
      await expect(dashPage).toBeVisible();
      const gateBanner = page.locator('[data-label="elearn-plan-gate-banner"]');
      if (await gateBanner.isVisible().catch(() => false)) {
        await expect(page.locator('[data-label="elearn-upgrade-link"]')).toHaveAttribute("href", "/saas/schools");
      }
      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("2. Courses CRUD, CourseBuilder (all tabs & 4 step types), Media Upload + HTTP 206 Streaming, Payouts & CoursePlayer", async ({
    browser,
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    test.setTimeout(150_000);

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const courseTitle = `E2E Slice L Course ${stamp}`;
    const updatedTitle = `E2E Slice L Course Updated ${stamp}`;
    const { tmpDir, pngPath, mp4Path } = createTempMediaFiles(stamp);

    let createdCourseId = null;
    let settledPayoutId = null;
    let apiHeaders = null;
    let studentCtx = null;
    let studentDiag = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      apiHeaders = await getApiContextHeaders(page);

      // ── /elearn/courses: filters, search, empty-title validation & create ──
      await page.goto("/elearn/courses");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="elearn-courses-page"]')).toBeVisible();

      const searchInput = page.locator('[data-label="elearn-courses-page"] input[type="text"]').first();
      await searchInput.fill("Algorithms");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      const levelFilter = page.locator('[data-label="elearn-courses-level-filter"]');
      const levelOptCount = await levelFilter.locator("option").count();
      if (levelOptCount > 1) {
        const secondVal = await levelFilter.locator("option").nth(1).getAttribute("value");
        if (secondVal) {
          await levelFilter.selectOption(secondVal);
          await waitForAllLoadingDone(page);
          await levelFilter.selectOption("");
          await waitForAllLoadingDone(page);
        }
      }

      const statusFilter = page.locator('[data-label="elearn-courses-status-filter"]');
      await statusFilter.selectOption("published");
      await waitForAllLoadingDone(page);
      await statusFilter.selectOption("");
      await waitForAllLoadingDone(page);

      // Open Create Course Dialog & test empty title validation
      await page.locator('[data-label="elearn-create-course-btn"]').click();
      const createDialog = page.locator('[data-label="elearn-course-create-dialog"]');
      await expect(createDialog).toBeVisible();

      await page.locator('[data-label="elearn-course-create-submit"]').click();
      await expect(createDialog).toBeVisible();
      await expect(page.getByText(/Course title is required/i)).toBeVisible();

      await page.locator('[data-label="elearn-course-title-input"]').fill(courseTitle);
      const createInputs = createDialog.locator("form input");
      await createInputs.nth(1).fill("High School STEM Candidates");
      await createInputs.nth(2).fill("1200");
      await createInputs.nth(3).fill("1000");

      const createSelects = createDialog.locator("form select");
      const teacherOptVal = await createSelects.nth(0).locator("option").nth(1).getAttribute("value");
      if (teacherOptVal) {
        await createSelects.nth(0).selectOption(teacherOptVal);
      }
      await createSelects.nth(1).selectOption("percentage");
      await createInputs.nth(4).fill("30");

      const levelOptVal = await createSelects.nth(2).locator("option").nth(1).getAttribute("value");
      if (levelOptVal) {
        await createSelects.nth(2).selectOption(levelOptVal);
      }

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="elearn-course-create-submit"]'),
        urlPattern: /\/api\/elearn\/courses$/,
        method: "POST",
        expectedStatus: 201,
      });
      const createJson = await createRes.json();
      createdCourseId = createJson?.course?.id ?? createJson?.id;
      expect(createdCourseId).toBeTruthy();

      // Redirects to /elearn/courses/:courseId/edit
      await page.waitForURL(new RegExp(`/elearn/courses/${createdCourseId}/edit$`));
      await waitForAllLoadingDone(page);

      // ── /elearn/courses/:courseId/edit (CourseBuilder) ──
      const builder = page.locator('[data-label="course-builder-page"]');
      await expect(builder).toBeVisible();
      await expect(builder.locator('a[href="/elearn/courses"]')).toBeVisible();
      await expect(builder.locator(`a[href="/elearn/learn/${createdCourseId}"]`)).toBeVisible();

      // Tab 1: Details & Levels
      await page.locator('[data-label="course-builder-tab-details"]').click();
      const detailsForm = builder.locator("form").first();
      await detailsForm.locator('input[type="text"]').nth(0).fill(updatedTitle);
      await detailsForm.locator('input[type="text"]').nth(1).fill("BAC & Olympiad STEM Students");
      await detailsForm.locator("textarea").fill("Full comprehensive E2E test course description.");

      const levelCheckboxes = detailsForm.locator('input[type="checkbox"]');
      if ((await levelCheckboxes.count()) > 1) {
        await levelCheckboxes.first().check();
      }
      const statusSelect = detailsForm.locator("select").nth(0);
      await statusSelect.selectOption("published");
      const deliverySelect = detailsForm.locator("select").nth(1);
      await deliverySelect.selectOption("hybrid");
      await detailsForm.locator('input[type="file"]').setInputFiles(pngPath);

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="course-builder-save-btn"]'),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}$`),
        method: "POST",
        expectedStatus: 200,
      });

      // Tab 2: Pricing & Teacher Cuts
      await page.locator('[data-label="course-builder-tab-pricing"]').click();
      const pricingInputs = builder.locator('input[type="number"]');
      await pricingInputs.nth(0).fill("1500");
      await pricingInputs.nth(2).fill("20");
      await expect(builder.getByText(/1,200|1200/).first()).toBeVisible();
      await pricingInputs.nth(1).fill("1000");

      await builder.getByRole("button", { name: /Add Teacher/i }).click();
      const removeTeacherBtns = builder.locator('button[aria-label="Remove teacher"]');
      if ((await removeTeacherBtns.count()) > 1) {
        await removeTeacherBtns.last().click();
      }

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="course-builder-save-btn"]'),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}$`),
        method: "PUT",
        expectedStatus: 200,
      });

      // Tab 3: Curriculum Steps
      await page.locator('[data-label="course-builder-tab-curriculum"]').click();

      // Add and delete a temporary section
      const sectionTitleInput = builder.locator('input[placeholder*="section title" i]');
      await sectionTitleInput.fill(`Temp Section ${stamp}`);
      await submitAndAwaitResponse(page, {
        button: builder.getByRole("button", { name: /^Add$/i }),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}/sections$`),
        method: "POST",
        expectedStatus: 201,
      });

      await builder.locator('button[aria-label="Delete section"]').first().click();
      const delSecAlert = page.locator('[data-label="niro-alert-dialog"]');
      await expect(delSecAlert).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: delSecAlert.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: /\/api\/elearn\/sections\/[^/]+$/,
        method: "DELETE",
        expectedStatus: 200,
      });

      // Add real section
      await sectionTitleInput.fill("Module 1: Core Concepts");
      await submitAndAwaitResponse(page, {
        button: builder.getByRole("button", { name: /^Add$/i }),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}/sections$`),
        method: "POST",
        expectedStatus: 201,
      });

      // Step 1: Markdown + toolbar + image upload + preview
      await builder.getByRole("button", { name: "New Step", exact: true }).click();
      await builder.locator('input[placeholder*="Lesson 1" i]').fill("Step 1: Markdown Guide");
      await page.locator('[data-label="step-content-type-select"]').selectOption("markdown");

      for (const toolLabel of ["H2", "Bold", "Table", "Quote", "Code"]) {
        await builder.getByRole("button", { name: toolLabel, exact: true }).click();
      }

      const mdUploadRes = page.waitForResponse(
        (res) => res.url().includes("/api/elearn/media/upload") && res.request().method() === "POST"
      );
      await builder.locator('input[type="file"][accept="image/*"]').setInputFiles(pngPath);
      expect((await mdUploadRes).status()).toBe(201);

      await expect(page.locator('[data-label="lesson-markdown-editor"]')).toHaveValue(/Section Heading/);
      await expect(page.locator('[data-label="lesson-markdown-preview"] img')).toBeVisible();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="save-course-step-btn"]'),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}/lessons$`),
        method: "POST",
        expectedStatus: 201,
      });

      // Step 2: Slides deck
      await builder.getByRole("button", { name: /New Step/i }).click();
      await builder.locator('input[placeholder*="Lesson 1" i]').fill("Step 2: Visual Slides");
      await page.locator('[data-label="step-content-type-select"]').selectOption("slides");
      await builder.getByRole("button", { name: /Add Slide/i }).click();
      await expect(builder.getByText(/Slides Deck \(2\)/)).toBeVisible();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="save-course-step-btn"]'),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}/lessons$`),
        method: "POST",
        expectedStatus: 201,
      });

      // Step 3: Real Video Upload (HTTP 206 streaming)
      await builder.getByRole("button", { name: /New Step/i }).click();
      await builder.locator('input[placeholder*="Lesson 1" i]').fill("Step 3: 206 Streaming Video");
      await page.locator('[data-label="step-content-type-select"]').selectOption("video");
      await builder.locator('input[type="file"][accept*="video"]').setInputFiles(mp4Path);

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="save-course-step-btn"]'),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}/lessons$`),
        method: "POST",
        expectedStatus: 201,
      });

      // Step 4: External Stream URL -> edit -> delete
      await builder.getByRole("button", { name: /New Step/i }).click();
      await builder.locator('input[placeholder*="Lesson 1" i]').fill("Step 4: External Stream");
      await page.locator('[data-label="step-content-type-select"]').selectOption("stream");
      await builder.locator('input[type="url"]').fill("https://example.com/lesson-stream.mp4");

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="save-course-step-btn"]'),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}/lessons$`),
        method: "POST",
        expectedStatus: 201,
      });

      // Select & update Step 4, then delete it
      await builder.locator('input[placeholder*="Lesson 1" i]').fill("Step 4: Stream Edited");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="save-course-step-btn"]'),
        urlPattern: /\/api\/elearn\/lessons\/[^/]+$/,
        method: "POST",
        expectedStatus: 200,
      });

      await builder.locator('button[aria-label="Delete step"]').last().click();
      const delStepAlert = page.locator('[data-label="niro-alert-dialog"]');
      await expect(delStepAlert).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: delStepAlert.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: /\/api\/elearn\/lessons\/[^/]+$/,
        method: "DELETE",
        expectedStatus: 200,
      });

      // ── Back to /elearn/courses: Staff Enroll + Course Payouts + Settle + Export CSV ──
      await page.goto("/elearn/courses");
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="course-enrollments-${createdCourseId}"]`).click();
      const enrollDialog = page.locator('[data-label="elearn-course-enrollments-dialog"]');
      await expect(enrollDialog).toBeVisible();

      const studentOpt = enrollDialog
        .locator('[data-label="elearn-enroll-user-select"] option', { hasText: /lina\.student|Lina/i })
        .first();
      const studentUserId = await studentOpt.getAttribute("value");
      expect(studentUserId).toBeTruthy();

      await enrollDialog.locator('[data-label="elearn-enroll-user-select"]').selectOption(studentUserId);
      await enrollDialog.locator('[data-label="elearn-enroll-method-select"]').selectOption("cash");
      await submitAndAwaitResponse(page, {
        button: enrollDialog.locator('[data-label="elearn-enroll-submit-btn"]'),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}/enroll$`),
        method: "POST",
        expectedStatus: 201,
      });
      await expect(enrollDialog).toContainText(/Lina|lina/i);
      await enrollDialog.locator('[data-label="dialog-close"]').click();
      await expect(enrollDialog).not.toBeVisible();

      // Open Payouts Dialog -> Export CSV -> Settle Pay Now -> Close
      await page.locator('[data-label="elearn-course-payouts-btn"]').click();
      const payoutsDialog = page.locator('[data-label="elearn-course-payouts-dialog"]');
      await expect(payoutsDialog).toBeVisible();

      const exportResPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET"
      );
      await payoutsDialog.locator('[data-label="elearn-course-payouts-export-csv"]').click();
      expect((await exportResPromise).status()).toBe(200);

      const payNowBtn = payoutsDialog.getByRole("button", { name: /Settle payout|Pay Now/i }).first();
      if (await payNowBtn.isVisible().catch(() => false)) {
        const settleRes = await submitAndAwaitResponse(page, {
          button: payNowBtn,
          urlPattern: /\/api\/payouts\/settle$/,
          method: "POST",
          expectedStatus: 201,
        });
        const settleJson = await settleRes.json();
        settledPayoutId = settleJson?.payout?.id ?? null;
      }
      await payoutsDialog.locator('[data-label="dialog-close"]').click();
      await expect(payoutsDialog).not.toBeVisible();

      // ── Student Context: Continue Learning on Dashboard & CoursePlayer (/elearn/learn/:courseId) ──
      studentCtx = await browser.newContext({ baseURL: BASE_URL, viewport: { width: 1440, height: 900 } });
      const studentPage = await studentCtx.newPage();
      studentDiag = attachDiagnostics(studentPage);

      await loginViaUI(studentPage, ACTORS.student1);
      await studentPage.goto("/elearn/dashboard");
      await waitForAllLoadingDone(studentPage);

      const resumeBtn = studentPage.locator(`[data-label="elearn-resume-course-${createdCourseId}"]`);
      await expect(resumeBtn).toBeVisible();
      await resumeBtn.click();

      await studentPage.waitForURL(new RegExp(`/elearn/learn/${createdCourseId}$`));
      await waitForAllLoadingDone(studentPage);

      const player = studentPage.locator('[data-label="elearn-course-player"]');
      await expect(player).toBeVisible();
      await expect(player.locator('a[href="/elearn/courses"]')).toBeVisible();
      await expect(studentPage.locator('[data-label="course-player-sidebar"]')).toBeVisible();

      // Step 1: Markdown viewer + image + Complete & Next Step
      await expect(studentPage.locator('[data-label="course-markdown-viewer"]')).toBeVisible();
      await expect(studentPage.locator('[data-label="course-markdown-viewer"] img')).toBeVisible();
      await submitAndAwaitResponse(studentPage, {
        button: studentPage.locator('[data-label="course-complete-next-btn"]'),
        urlPattern: /\/api\/elearn\/lessons\/[^/]+\/progress$/,
        method: "POST",
        expectedStatus: 200,
      });

      // Step 2: Slides viewer (Previous / Next Slide) + Complete & Next Step
      const slidesViewer = studentPage.locator('[data-label="course-slides-viewer"]');
      await expect(slidesViewer).toBeVisible();
      await expect(slidesViewer.getByText("Slide 1 / 2")).toBeVisible();
      await submitAndAwaitResponse(studentPage, {
        button: slidesViewer.getByRole("button", { name: /^(Next|Next Slide)$/i }),
        urlPattern: /\/api\/elearn\/lessons\/[^/]+\/progress$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(slidesViewer.getByText("Slide 2 / 2")).toBeVisible();
      await slidesViewer.getByRole("button", { name: /Previous/i }).click();
      await expect(slidesViewer.getByText("Slide 1 / 2")).toBeVisible();

      await submitAndAwaitResponse(studentPage, {
        button: studentPage.locator('[data-label="course-complete-next-btn"]'),
        urlPattern: /\/api\/elearn\/lessons\/[^/]+\/progress$/,
        method: "POST",
        expectedStatus: 200,
      });

      // Step 3: Video player + HTTP 206 Byte-Range streaming + 5s progress heartbeat + reload resume
      const videoEl = studentPage.locator('[data-label="course-video-player"]');
      await expect(videoEl).toBeVisible();
      const videoSrc = await videoEl.getAttribute("src");
      expect(videoSrc).toContain("/elearn/lessons/");
      expect(videoSrc).toContain("/stream");
      expect(videoSrc).toContain("token=");

      // Verify actual HTTP 206 Range request
      const rangeRes = await request.get(videoSrc, { headers: { Range: "bytes=0-" } });
      expect(rangeRes.status()).toBe(206);
      expect(rangeRes.headers()["accept-ranges"]).toBe("bytes");
      expect(rangeRes.headers()["content-range"]).toMatch(/^bytes 0-\d+\/\d+$/);

      // Seek past 2s and trigger playback timeupdate heartbeat (POST /elearn/lessons/:id/progress)
      const progressPromise = studentPage.waitForResponse(
        (res) => res.url().includes("/progress") && res.request().method() === "POST",
        { timeout: 15_000 }
      );
      await studentPage.evaluate(async () => {
        const v = document.querySelector('[data-label="course-video-player"]');
        if (!v) return;
        v.muted = true;
        if (v.readyState < 1) {
          await new Promise((resolve) => v.addEventListener("loadedmetadata", resolve, { once: true }));
        }
        v.currentTime = 4;
        await v.play().catch(() => {});
      });
      const progRes = await progressPromise;
      expect(progRes.status()).toBe(200);

      // Reload & verify Resumed at MM:SS banner
      await studentPage.reload({ waitUntil: "domcontentloaded" });
      await waitForAllLoadingDone(studentPage);
      await expect(studentPage.locator('[data-label="course-video-player"]')).toBeVisible();
      await expect(studentPage.getByText(/Resumed at 00:0[3-9]/i)).toBeVisible({ timeout: 15_000 });

      // Sidebar lesson switching + toggle
      await studentPage.locator('[data-label="course-player-sidebar"]').getByText("Step 1: Markdown Guide").click();
      await expect(studentPage.locator('[data-label="course-markdown-viewer"]')).toBeVisible();
      await studentPage.locator('[data-label="course-player-sidebar-toggle"]').click();
      await expect(studentPage.locator('[data-label="course-player-sidebar"]')).not.toBeVisible();

      studentDiag.assertClean();
      await studentCtx.close();
      studentCtx = null;

      // ── Delete created course cleanly via UI ──
      await page.goto("/elearn/courses");
      await waitForAllLoadingDone(page);
      await page.locator(`[data-label="delete-course-${createdCourseId}"]`).click();
      const delCourseAlert = page.locator('[data-label="niro-alert-dialog"]');
      await expect(delCourseAlert).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: delCourseAlert.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/elearn/courses/${createdCourseId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(page.locator(`[data-label="course-card-${createdCourseId}"]`)).not.toBeVisible();
      createdCourseId = null;

      diag.assertClean();
    } finally {
      if (studentDiag) studentDiag.dispose();
      if (studentCtx) await studentCtx.close().catch(() => {});
      if (settledPayoutId && apiHeaders) {
        await request.post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers: apiHeaders }).catch(() => {});
      }
      if (createdCourseId && apiHeaders) {
        await request.delete(`${API_URL}/elearn/courses/${createdCourseId}`, { headers: apiHeaders }).catch(() => {});
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
      diag.dispose();
    }
  });

  test("3. 2-Browser Real-Time Whiteboard Sync, All Tools, Cursor Tracking, Host Lock & CRUD", async ({
    browser,
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    test.setTimeout(120_000);

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const wbTitle = `E2E Sync Board ${stamp}`;
    const wbEditedTitle = `E2E Sync Board Edited ${stamp}`;
    const { tmpDir, pngPath } = createTempMediaFiles(stamp);

    let createdWbId = null;
    let apiHeaders = null;
    let studentCtx = null;
    let studentDiag = null;

    try {
      await loginViaUI(page, ACTORS.teacher1);
      apiHeaders = await getApiContextHeaders(page);

      await page.goto("/elearn/whiteboards");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="elearn-whiteboards-page"]')).toBeVisible();

      // Search & Filters
      const wbSearch = page
        .locator('[data-label="elearn-whiteboards-page"]')
        .getByPlaceholder(/Search whiteboards/i);
      await wbSearch.fill("Math");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="elearn-wb-access-filter"]').selectOption("independent_open");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="elearn-wb-access-filter"]').selectOption("");
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="elearn-wb-delivery-filter"]').selectOption("online");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="elearn-wb-delivery-filter"]').selectOption("");
      await waitForAllLoadingDone(page);

      // Create Dialog + SessionAccessFields variants
      await page.locator('[data-label="elearn-create-wb-btn"]').click();
      const wbDialog = page.locator('[data-label="elearn-wb-dialog"]');
      await expect(wbDialog).toBeVisible();

      await page.locator('[data-label="elearn-access-mode-select"]').selectOption("private_invited");
      await expect(page.locator('[data-label="elearn-invite-user-search"]')).toBeVisible();
      await page.locator('[data-label="elearn-invite-user-search"]').fill("lina");
      await page.locator('[data-label="elearn-invite-emails-input"]').fill("guest.wb@niro.test");
      await page.locator('[data-label="elearn-access-mode-select"]').selectOption("group");
      await page.locator('[data-label="elearn-access-mode-select"]').selectOption("multi_group");
      await page.locator('[data-label="elearn-access-mode-select"]').selectOption("independent_open");
      await page.locator('[data-label="elearn-delivery-mode-select"]').selectOption("online");
      await page.locator('[data-label="elearn-max-participants-input"]').fill("25");

      await page.locator('[data-label="elearn-wb-title-input"]').fill(wbTitle);
      const wbCreateRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="elearn-wb-submit-btn"]'),
        urlPattern: /\/api\/elearn\/whiteboards$/,
        method: "POST",
        expectedStatus: 201,
      });
      const wbJson = await wbCreateRes.json();
      createdWbId = wbJson?.whiteboard?.id ?? wbJson?.id;
      const joinCode = wbJson?.whiteboard?.join_code;
      expect(createdWbId).toBeTruthy();
      expect(joinCode).toBeTruthy();

      await page.waitForURL(new RegExp(`/elearn/whiteboards/${createdWbId}$`));
      await waitForAllLoadingDone(page);

      const studio = page.locator('[data-label="whiteboard-studio"]');
      await expect(studio).toBeVisible();
      const svg = page.locator('[data-label="wb-canvas-svg"]');
      await expect(svg).toBeVisible();
      await expect(page.locator('[data-label="wb-studio-back-btn"]')).toBeVisible();
      await expect(page.locator('[data-label="wb-toggle-lock-btn"]')).toBeVisible();

      // Join Code Copy & SVG Export
      await studio.locator("header button", { hasText: joinCode }).click();
      const downloadPromise = page.waitForEvent("download");
      await studio.locator("header button", { hasText: "SVG" }).click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toContain(".svg");

      // ── Open Student Browser Context 2 and join via Join Code ──
      studentCtx = await browser.newContext({ baseURL: BASE_URL, viewport: { width: 1440, height: 900 } });
      const studentPage = await studentCtx.newPage();
      studentDiag = attachDiagnostics(studentPage);

      await loginViaUI(studentPage, ACTORS.student1);
      await studentPage.goto("/elearn/whiteboards");
      await waitForAllLoadingDone(studentPage);
      await studentPage.locator('[data-label="elearn-wb-join-code-input"]').fill(joinCode);
      await submitAndAwaitResponse(studentPage, {
        button: studentPage.locator('[data-label="elearn-wb-join-submit"]'),
        urlPattern: new RegExp(`/api/elearn/whiteboards/join/${joinCode}$`),
        method: "POST",
        expectedStatus: 200,
      });
      await studentPage.waitForURL(new RegExp(`/elearn/whiteboards/${createdWbId}$`));
      await waitForAllLoadingDone(studentPage);
      await expect(studentPage.locator('[data-label="whiteboard-studio"]')).toBeVisible();

      const studentSvgGroup = studentPage.locator('[data-label="wb-canvas-svg"] > g');
      const initialStudentElements = await studentSvgGroup.locator("> g").count();

      // ── Context 1 (Host): Test all tools & bottom dock ──
      await page.locator('[data-label="wb-tool-pen"]').click();
      await drawOnSvg(page, svg, 160, 140, 240, 200);

      await page.locator('[data-label="wb-tool-highlighter"]').click();
      await drawOnSvg(page, svg, 260, 140, 340, 180);

      await page.locator('button[aria-label*="#dc2626"]').click();
      await studio.getByRole("button", { name: /^Fill$/i }).click();
      await studio.locator('input[type="range"]').fill("5");

      await page.locator('[data-label="wb-tool-rect"]').click();
      await drawOnSvg(page, svg, 380, 140, 460, 210);

      await page.locator('[data-label="wb-tool-ellipse"]').click();
      await drawOnSvg(page, svg, 500, 140, 580, 210);

      await page.locator('[data-label="wb-tool-diamond"]').click();
      await drawOnSvg(page, svg, 160, 260, 240, 330);

      await page.locator('[data-label="wb-tool-arrow"]').click();
      await drawOnSvg(page, svg, 280, 270, 360, 320);

      await page.locator('[data-label="wb-tool-line"]').click();
      await drawOnSvg(page, svg, 400, 270, 480, 320);

      // Sticky & Text with inline editor + Done button
      await page.locator('[data-label="wb-tool-sticky"]').click();
      await drawOnSvg(page, svg, 520, 260, 522, 262);
      await studio.locator("textarea").fill("Synced Sticky Note");
      await studio.getByRole("button", { name: /^Done$/i }).click();

      await page.locator('[data-label="wb-tool-text"]').click();
      await drawOnSvg(page, svg, 200, 380, 202, 382);
      await studio.locator("textarea").fill("Synced Canvas Label");
      await studio.getByRole("button", { name: /^Done$/i }).click();

      // Select & Move
      await page.locator('[data-label="wb-tool-select"]').click();
      await drawOnSvg(page, svg, 420, 175, 450, 195);

      // Image upload on whiteboard
      const wbImgRes = page.waitForResponse(
        (res) => res.url().includes(`/api/elearn/whiteboards/${createdWbId}/assets`) && res.request().method() === "POST"
      );
      await studio.locator('label[aria-label*="Image" i] input[type="file"]').setInputFiles(pngPath);
      expect((await wbImgRes).status()).toBe(201);

      // Undo & Redo & Zoom Controls & Eraser & Hand
      await page.locator('button[aria-label="Undo"]').click();
      await page.locator('button[aria-label="Redo"]').click();
      await page.locator('button[aria-label="Zoom in"]').click();
      await expect(studio.getByText("115%")).toBeVisible();
      await page.locator('button[aria-label="Zoom out"]').click();
      await studio.getByRole("button", { name: "100%" }).click();
      await page.locator('[data-label="wb-tool-hand"]').click();
      await page.locator('[data-label="wb-tool-eraser"]').click();
      await drawOnSvg(page, svg, 440, 295, 442, 297);

      // ── Verify real-time sync + remote cursor on Context 2 ──
      await expect
        .poll(async () => studentSvgGroup.locator("> g").count(), { timeout: 15_000 })
        .toBeGreaterThan(initialStudentElements + 4);

      const box = await svg.boundingBox();
      await page.mouse.move(box.x + 320, box.y + 240);
      await expect
        .poll(async () => studentSvgGroup.locator("polygon").count(), { timeout: 12_000 })
        .toBeGreaterThan(0);

      // ── Host Toggle Lock -> Student sees Read Only & cannot draw -> Unlock ──
      while (await page.locator('[data-label="niro-toast-close"]').first().isVisible().catch(() => false)) {
        await page.locator('[data-label="niro-toast-close"]').first().click();
      }
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="wb-toggle-lock-btn"]'),
        urlPattern: new RegExp(`/api/elearn/whiteboards/${createdWbId}$`),
        method: "PUT",
        expectedStatus: 200,
      });

      await expect(studentPage.getByText("Read Only")).toBeVisible({ timeout: 10_000 });
      await expect(studentPage.locator('[data-label="wb-tool-pen"]')).not.toBeVisible();

      while (await page.locator('[data-label="niro-toast-close"]').first().isVisible().catch(() => false)) {
        await page.locator('[data-label="niro-toast-close"]').first().click();
      }
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="wb-toggle-lock-btn"]'),
        urlPattern: new RegExp(`/api/elearn/whiteboards/${createdWbId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(studentPage.locator('[data-label="wb-tool-pen"]')).toBeVisible({ timeout: 10_000 });

      // Host Clear Board -> Confirm -> Syncs empty board to Student
      await page.locator('button[aria-label="Clear board"]').click();
      const clearAlert = page.locator('[data-label="niro-alert-dialog"]');
      await expect(clearAlert).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: clearAlert.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/elearn/whiteboards/${createdWbId}/elements/sync$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect
        .poll(
          async () => studentSvgGroup.locator("> g:not(:has(polygon))").count(),
          { timeout: 12_000 }
        )
        .toBe(0);

      studentDiag.assertClean();
      await studentCtx.close();
      studentCtx = null;

      // ── Back to /elearn/whiteboards: Copy code, Edit, Open, Delete ──
      await page.locator('[data-label="wb-studio-back-btn"]').click();
      await page.waitForURL(/\/elearn\/whiteboards$/);
      await waitForAllLoadingDone(page);

      const wbCard = page.locator(`[data-label="whiteboard-card-${createdWbId}"]`);
      await expect(wbCard).toBeVisible();
      await wbCard.getByRole("button", { name: joinCode }).click();

      await page.locator(`[data-label="edit-whiteboard-${createdWbId}"]`).click();
      await expect(page.locator('[data-label="elearn-wb-dialog"]')).toBeVisible();
      await page.locator('[data-label="elearn-wb-title-input"]').fill(wbEditedTitle);
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="elearn-wb-submit-btn"]'),
        urlPattern: new RegExp(`/api/elearn/whiteboards/${createdWbId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(wbCard).toContainText(wbEditedTitle);

      await page.locator(`[data-label="open-whiteboard-${createdWbId}"]`).click();
      await page.waitForURL(new RegExp(`/elearn/whiteboards/${createdWbId}$`));
      await page.locator('[data-label="wb-studio-back-btn"]').click();
      await page.waitForURL(/\/elearn\/whiteboards$/);
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="delete-whiteboard-${createdWbId}"]`).click();
      const delWbAlert = page.locator('[data-label="niro-alert-dialog"]');
      await expect(delWbAlert).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: delWbAlert.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/elearn/whiteboards/${createdWbId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(wbCard).not.toBeVisible();
      createdWbId = null;

      diag.assertClean();
    } finally {
      if (studentDiag) studentDiag.dispose();
      if (studentCtx) await studentCtx.close().catch(() => {});
      if (createdWbId && apiHeaders) {
        await request.delete(`${API_URL}/elearn/whiteboards/${createdWbId}`, { headers: apiHeaders }).catch(() => {});
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
      diag.dispose();
    }
  });

  test("4. 2-Browser WebRTC MeetingRoom, Signaling, Chat, Linked Whiteboard, Host Moderation & CRUD", async ({
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    test.setTimeout(150_000);

    const stamp = Date.now().toString().slice(-6);
    const mtTitle = `E2E WebRTC Room ${stamp}`;
    const mtEditedTitle = `E2E WebRTC Room Edited ${stamp}`;
    const chatMsg = `Hello Peer ${stamp}`;

    const executablePath = resolveChromiumExecutable();
    const webrtcBrowser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        "--auto-select-desktop-capture-source=Entire screen",
      ],
    });

    let hostCtx = null;
    let studentCtx = null;
    let hostDiag = null;
    let studentDiag = null;
    let createdMtId = null;
    let linkedWbId = null;
    let apiHeaders = null;

    try {
      hostCtx = await webrtcBrowser.newContext({
        baseURL: BASE_URL,
        viewport: { width: 1440, height: 900 },
        permissions: ["camera", "microphone"],
      });
      studentCtx = await webrtcBrowser.newContext({
        baseURL: BASE_URL,
        viewport: { width: 1440, height: 900 },
        permissions: ["camera", "microphone"],
      });

      const hostPage = await hostCtx.newPage();
      const studentPage = await studentCtx.newPage();
      hostDiag = attachDiagnostics(hostPage);
      studentDiag = attachDiagnostics(studentPage);

      await loginViaUI(hostPage, ACTORS.teacher1);
      apiHeaders = await getApiContextHeaders(hostPage);

      // ── /elearn/meetings: search, access filter, create dialog ──
      await hostPage.goto("/elearn/meetings");
      await waitForAllLoadingDone(hostPage);
      await expect(hostPage.locator('[data-label="elearn-meetings-page"]')).toBeVisible();

      const mtSearch = hostPage
        .locator('[data-label="elearn-meetings-page"]')
        .getByPlaceholder(/Search meetings/i);
      await mtSearch.fill("Office");
      await waitForAllLoadingDone(hostPage);
      await hostPage.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(hostPage);

      await hostPage.locator('[data-label="elearn-mt-access-filter"]').selectOption("independent_open");
      await waitForAllLoadingDone(hostPage);
      await hostPage.locator('[data-label="elearn-mt-access-filter"]').selectOption("");
      await waitForAllLoadingDone(hostPage);

      await hostPage.locator('[data-label="elearn-create-mt-btn"]').click();
      await expect(hostPage.locator('[data-label="elearn-mt-dialog"]')).toBeVisible();
      await hostPage.locator('[data-label="elearn-mt-title-input"]').fill(mtTitle);
      await hostPage.locator('[data-label="elearn-mt-room-mode-select"]').selectOption("broadcast");
      await hostPage.locator('[data-label="elearn-mt-room-mode-select"]').selectOption("interactive");
      await expect(hostPage.locator('[data-label="elearn-mt-auto-wb-checkbox"]')).toBeChecked();

      const mtCreateRes = await submitAndAwaitResponse(hostPage, {
        button: hostPage.locator('[data-label="elearn-mt-submit-btn"]'),
        urlPattern: /\/api\/elearn\/meetings$/,
        method: "POST",
        expectedStatus: 201,
      });
      const mtJson = await mtCreateRes.json();
      createdMtId = mtJson?.meeting?.id ?? mtJson?.id;
      linkedWbId = mtJson?.meeting?.whiteboard_id ?? null;
      const mtCode = mtJson?.meeting?.join_code;
      expect(createdMtId).toBeTruthy();
      expect(linkedWbId).toBeTruthy();
      expect(mtCode).toBeTruthy();

      // Lobby checks & Back to Meetings -> edit card -> rejoin
      await hostPage.waitForURL(new RegExp(`/elearn/meetings/${createdMtId}$`));
      await waitForAllLoadingDone(hostPage);

      const hostLobby = hostPage.locator('[data-label="meeting-lobby"]');
      await expect(hostLobby).toBeVisible();
      await expect(hostLobby.locator("video")).toBeVisible();
      await hostLobby.locator('button[aria-label="Mute microphone"]').click();
      await hostLobby.locator('button[aria-label="Unmute microphone"]').click();
      await hostLobby.locator('button[aria-label="Turn off camera"]').click();
      await hostLobby.locator('button[aria-label="Turn on camera"]').click();
      await hostLobby.getByRole("button", { name: /Back to Meetings/i }).click();
      await hostPage.waitForURL(/\/elearn\/meetings$/);
      await waitForAllLoadingDone(hostPage);

      const mtCard = hostPage.locator(`[data-label="meeting-card-${createdMtId}"]`);
      await expect(mtCard).toBeVisible();
      await mtCard.getByRole("button", { name: mtCode }).click();

      await hostPage.locator(`[data-label="edit-meeting-${createdMtId}"]`).click();
      await hostPage.locator('[data-label="elearn-mt-title-input"]').fill(mtEditedTitle);
      await submitAndAwaitResponse(hostPage, {
        button: hostPage.locator('[data-label="elearn-mt-submit-btn"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(mtCard).toContainText(mtEditedTitle);

      await hostPage.locator(`[data-label="join-meeting-${createdMtId}"]`).click();
      await hostPage.waitForURL(new RegExp(`/elearn/meetings/${createdMtId}$`));
      await waitForAllLoadingDone(hostPage);

      // Host joins room
      await submitAndAwaitResponse(hostPage, {
        button: hostPage.locator('[data-label="meeting-lobby-join-btn"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}/join$`),
        method: "POST",
        expectedStatus: 200,
      });
      const hostActive = hostPage.locator('[data-label="meeting-room-active"]');
      await expect(hostActive).toBeVisible();
      await expect
        .poll(async () => hostPage.evaluate(() => Boolean(document.querySelector("video")?.srcObject)), {
          timeout: 10_000,
        })
        .toBe(true);

      // Student joins same room via Join Code
      await loginViaUI(studentPage, ACTORS.student1);
      await studentPage.goto("/elearn/meetings");
      await waitForAllLoadingDone(studentPage);
      await studentPage.locator('[data-label="elearn-mt-join-code-input"]').fill(mtCode);
      await submitAndAwaitResponse(studentPage, {
        button: studentPage.locator('[data-label="elearn-mt-join-submit"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/join/${mtCode}$`),
        method: "POST",
        expectedStatus: 200,
      });
      await studentPage.waitForURL(new RegExp(`/elearn/meetings/${createdMtId}$`));
      await waitForAllLoadingDone(studentPage);

      await submitAndAwaitResponse(studentPage, {
        button: studentPage.locator('[data-label="meeting-lobby-join-btn"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}/join$`),
        method: "POST",
        expectedStatus: 200,
      });
      const studentActive = studentPage.locator('[data-label="meeting-room-active"]');
      await expect(studentActive).toBeVisible();

      // Verify both peers appear in People drawer & remote tiles
      await expect(hostActive.getByText(/Lina/i).first()).toBeVisible({ timeout: 15_000 });
      await expect(studentActive.getByText(/Amine/i).first()).toBeVisible({ timeout: 15_000 });

      await hostPage.locator('[data-label="meet-toggle-people"]').click();
      await expect(hostActive.locator("aside")).toContainText(/Lina/i);
      await hostPage.locator('[data-label="meet-toggle-people"]').click();

      // Host toggles Mic, Cam, Raise Hand, Screen Share (start + stop)
      await hostPage.locator('[data-label="meet-toggle-mic"]').click();
      await hostPage.locator('[data-label="meet-toggle-mic"]').click();
      await hostPage.locator('[data-label="meet-toggle-cam"]').click();
      await hostPage.locator('[data-label="meet-toggle-cam"]').click();
      await hostPage.locator('[data-label="meet-toggle-hand"]').click();
      await hostPage.locator('[data-label="meet-toggle-hand"]').click();

      await hostPage.locator('[data-label="meet-toggle-screen"]').click();
      await hostPage.waitForTimeout(300);
      await hostPage.locator('[data-label="meet-toggle-screen"]').click();

      // In-Call Chat send & receive on peer
      await hostPage.locator('[data-label="meet-toggle-chat"]').click();
      await hostActive.locator('aside form input[type="text"]').fill(chatMsg);
      const chatSignalPromise = hostPage.waitForResponse(
        (res) => res.url().includes(`/api/elearn/meetings/${createdMtId}/signals`) && res.request().method() === "POST"
      );
      await hostActive.locator('button[aria-label="Send message"]').click();
      expect((await chatSignalPromise).status()).toBe(201);

      await studentPage.locator('[data-label="meet-toggle-chat"]').click();
      await expect(studentActive.locator("aside")).toContainText(chatMsg, { timeout: 12_000 });
      await studentPage.locator('[data-label="meet-toggle-chat"]').click();
      await hostPage.locator('[data-label="meet-toggle-chat"]').click();

      // Integrated Linked Whiteboard toggle & 2-browser sync
      await hostPage.locator('[data-label="meet-toggle-wb"]').click();
      await studentPage.locator('[data-label="meet-toggle-wb"]').click();
      await expect(hostActive.locator('[data-label="whiteboard-studio"]')).toBeVisible();
      await expect(studentActive.locator('[data-label="whiteboard-studio"]')).toBeVisible();

      const hostEmbSvg = hostActive.locator('[data-label="wb-canvas-svg"]');
      const studentEmbSvgGroup = studentActive.locator('[data-label="wb-canvas-svg"] > g');
      const beforeWbCount = await studentEmbSvgGroup.locator("> g").count();

      await hostActive.locator('[data-label="wb-tool-rect"]').click();
      await drawOnSvg(hostPage, hostEmbSvg, 120, 120, 200, 180);
      await expect
        .poll(async () => studentEmbSvgGroup.locator("> g").count(), { timeout: 12_000 })
        .toBeGreaterThan(beforeWbCount);

      await hostPage.locator('[data-label="meet-toggle-wb"]').click();
      await studentPage.locator('[data-label="meet-toggle-wb"]').click();

      // Host Moderation: Mute All, Lock/Unlock, Per-Tile Mute & Kick
      await submitAndAwaitResponse(hostPage, {
        button: hostPage.locator('[data-label="meet-mute-all-btn"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}/host-action$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(studentPage.locator('[data-label="meet-toggle-mic"]')).toHaveAttribute(
        "aria-label",
        /Unmute microphone/i,
        { timeout: 10_000 }
      );

      await submitAndAwaitResponse(hostPage, {
        button: hostPage.locator('[data-label="meet-toggle-lock-btn"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}/host-action$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(hostPage.locator('[data-label="meet-toggle-lock-btn"]')).toContainText(/Unlock/i);
      await submitAndAwaitResponse(hostPage, {
        button: hostPage.locator('[data-label="meet-toggle-lock-btn"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}/host-action$`),
        method: "POST",
        expectedStatus: 200,
      });

      await submitAndAwaitResponse(hostPage, {
        button: hostActive.locator('button[aria-label="Mute participant"]').first(),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}/host-action$`),
        method: "POST",
        expectedStatus: 200,
      });

      await submitAndAwaitResponse(hostPage, {
        button: hostActive.locator('button[aria-label="Remove"]').first(),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}/host-action$`),
        method: "POST",
        expectedStatus: 200,
      });
      await studentPage.waitForURL(/\/elearn\/meetings$/, { timeout: 15_000 });

      // Host leaves cleanly -> POST /leave -> /elearn/meetings
      await submitAndAwaitResponse(hostPage, {
        button: hostPage.locator('[data-label="meet-leave-btn"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}/leave$`),
        method: "POST",
        expectedStatus: 200,
      });
      await hostPage.waitForURL(/\/elearn\/meetings$/);
      await waitForAllLoadingDone(hostPage);

      // Delete meeting via UI
      await hostPage.locator(`[data-label="delete-meeting-${createdMtId}"]`).click();
      const delMtAlert = hostPage.locator('[data-label="niro-alert-dialog"]');
      await expect(delMtAlert).toBeVisible();
      await submitAndAwaitResponse(hostPage, {
        button: delMtAlert.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/elearn/meetings/${createdMtId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      createdMtId = null;

      hostDiag.assertClean();
      studentDiag.assertClean();
    } finally {
      if (hostDiag) hostDiag.dispose();
      if (studentDiag) studentDiag.dispose();
      if (createdMtId && apiHeaders) {
        await request.delete(`${API_URL}/elearn/meetings/${createdMtId}`, { headers: apiHeaders }).catch(() => {});
      }
      if (linkedWbId && apiHeaders) {
        await request.delete(`${API_URL}/elearn/whiteboards/${linkedWbId}`, { headers: apiHeaders }).catch(() => {});
      }
      if (hostCtx) await hostCtx.close().catch(() => {});
      if (studentCtx) await studentCtx.close().catch(() => {});
      await webrtcBrowser.close().catch(() => {});
    }
  });

  test("5. Mobile (390x844) & RTL Responsive Audit across Public, Core ERP & E-Learn Studios", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const diag = attachDiagnostics(page);

    try {
      await page.setViewportSize({ width: 390, height: 844 });

      // 1. Guest Landing "/" + Mobile Drawer open/close
      await page.goto("/");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const landingMenuBtn = page.locator('button[aria-label="Open navigation menu"]');
      await expect(landingMenuBtn).toBeVisible();
      await landingMenuBtn.click();
      await expect(page.locator('[role="dialog"]')).toBeVisible();
      await page.locator('[role="dialog"] [data-label="dialog-close"]').click();
      await expect(page.locator('[role="dialog"]')).not.toBeVisible();

      // 2. Public School Portal "/s/niro-complex" + Mobile Menu Toggle
      await page.goto("/s/niro-complex");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const tenantMenuBtn = page.locator('[data-label="tenant-mobile-menu-toggle"]');
      if (await tenantMenuBtn.isVisible().catch(() => false)) {
        await tenantMenuBtn.click();
        await expect(page.locator('[data-label="tenant-mobile-nav-home"]')).toBeVisible();
        await tenantMenuBtn.click();
      }

      // 3. Login page "/login"
      await page.goto("/login");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // 4. Authenticated Staff Mobile Sweep
      await loginViaUI(page, ACTORS.school1Admin);

      // /dashboard + Mobile Sidebar Drawer open/close
      await page.goto("/dashboard");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const openSidebarBtn = page.locator('button[aria-label="Open sidebar"]');
      await expect(openSidebarBtn).toBeVisible();
      await openSidebarBtn.click();
      const closeSidebarBtn = page.locator('aside button[aria-label="Close"]');
      await expect(closeSidebarBtn).toBeVisible();
      await closeSidebarBtn.click();

      // /principal-desk
      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // /elearn/dashboard
      await page.goto("/elearn/dashboard");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // /elearn/courses + filter bar + dialog fit
      await page.goto("/elearn/courses");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      if (await page.locator('[data-label="elearn-create-course-btn"]').isVisible().catch(() => false)) {
        await page.locator('[data-label="elearn-create-course-btn"]').click();
        await expect(page.locator('[data-label="elearn-course-create-dialog"]')).toBeVisible();
        await assertNoVisualOverflow(page);
        await page.locator('[data-label="elearn-course-create-dialog"] [data-label="dialog-close"]').click();
      }

      // Discover seeded whiteboard, meeting & course IDs from overview API
      const apiHeaders = await getApiContextHeaders(page);
      const overviewRes = await request.get(`${API_URL}/elearn/overview`, { headers: apiHeaders }).catch(() => null);
      const overviewData = overviewRes?.ok() ? await overviewRes.json().catch(() => null) : null;

      const wbId = overviewData?.whiteboards?.[0]?.id;
      const mtId = overviewData?.meetings?.[0]?.id;
      const courseId = overviewData?.recent_courses?.[0]?.id;

      // /elearn/whiteboards/:id on 390x844 (LTR + RTL Arabic)
      if (wbId) {
        await page.goto(`/elearn/whiteboards/${wbId}`);
        await waitForAllLoadingDone(page);
        await expect(page.locator('[data-label="whiteboard-studio"]')).toBeVisible();
        await assertNoVisualOverflow(page);

        const dockBoxes = await page.evaluate(() => {
          const studio = document.querySelector('[data-label="whiteboard-studio"]');
          const dock = studio?.querySelector('div.bottom-3');
          const rail = studio?.querySelector('div.start-3');
          const dr = dock?.getBoundingClientRect();
          const rr = rail?.getBoundingClientRect();
          return {
            dockFits: !dr || (dr.left >= -1 && dr.right <= window.innerWidth + 1 && dr.bottom <= window.innerHeight + 1),
            railFits: !rr || (rr.left >= -1 && rr.right <= window.innerWidth + 1),
          };
        });
        expect(dockBoxes.dockFits).toBe(true);
        expect(dockBoxes.railFits).toBe(true);

        // RTL Arabic check on WhiteboardStudio
        await setLocaleAndTheme(page, { lang: "ar", theme: "light" });
        await assertNoVisualOverflow(page);
        await setLocaleAndTheme(page, { lang: "en", theme: "light" });
      }

      // /elearn/meetings/:id on 390x844
      if (mtId) {
        await page.goto(`/elearn/meetings/${mtId}`);
        await waitForAllLoadingDone(page);
        await expect(page.locator('[data-label="meeting-lobby"]')).toBeVisible();
        await assertNoVisualOverflow(page);

        if (!IS_PROD_SAFE) {
          await submitAndAwaitResponse(page, {
            button: page.locator('[data-label="meeting-lobby-join-btn"]'),
            urlPattern: new RegExp(`/api/elearn/meetings/${mtId}/join$`),
            method: "POST",
            expectedStatus: 200,
          });
          await expect(page.locator('[data-label="meeting-room-active"]')).toBeVisible();
          await assertNoVisualOverflow(page);

          // Open chat drawer on 390px
          await page.locator('[data-label="meet-toggle-chat"]').click();
          await assertNoVisualOverflow(page);
          await page.locator('[data-label="meet-toggle-chat"]').click();

          // Open embedded whiteboard on 390px
          const wbToggle = page.locator('[data-label="meet-toggle-wb"]');
          if (await wbToggle.isVisible().catch(() => false)) {
            await wbToggle.click();
            await expect(page.locator('[data-label="meeting-room-active"] [data-label="whiteboard-studio"]')).toBeVisible();
            await assertNoVisualOverflow(page);
            await wbToggle.click();
          }

          await submitAndAwaitResponse(page, {
            button: page.locator('[data-label="meet-leave-btn"]'),
            urlPattern: new RegExp(`/api/elearn/meetings/${mtId}/leave$`),
            method: "POST",
            expectedStatus: 200,
          });
          await page.waitForURL(/\/elearn\/meetings$/);
        }
      }

      // /elearn/learn/:courseId on 390x844
      if (courseId) {
        await page.goto(`/elearn/learn/${courseId}`);
        await waitForAllLoadingDone(page);
        await expect(page.locator('[data-label="elearn-course-player"]')).toBeVisible();
        await assertNoVisualOverflow(page);

        await page.locator('[data-label="course-player-sidebar-toggle"]').click();
        await expect(page.locator('[data-label="course-player-sidebar"]')).toBeVisible();
        await assertNoVisualOverflow(page);
        await page.locator('[data-label="course-player-sidebar-toggle"]').click();
      }

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
