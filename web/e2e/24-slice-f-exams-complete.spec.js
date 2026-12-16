import path from "node:path";
import { fileURLToPath } from "node:url";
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIO_FIXTURE_PATH = path.resolve(__dirname, "../src/assets/audio/warning.wav");

test.use({ video: "off" });

async function stubReverbWebSocket(page) {
  await page.routeWebSocket(/\/app\/your-reverb-app-key/, (ws) => {
    ws.send(
      JSON.stringify({
        event: "pusher:connection_established",
        data: JSON.stringify({ socket_id: "e2e.24", activity_timeout: 120 }),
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

async function getTenantHeaders(page) {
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

async function switchActor(page, actor) {
  await logoutViaUI(page);
  await loginViaUI(page, actor);
}

async function triggerVisibilityHidden(page) {
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

async function restoreVisibilityVisible(page) {
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

async function clickAndAssertToastAndResponse(
  page,
  { button, urlPattern, method, expectedStatus = 200, toastText }
) {
  const toast = page.locator('[data-label="niro-toast"]').filter({ hasText: toastText });
  const resPromise = page.waitForResponse(
    (res) => urlPattern.test(res.url()) && res.request().method() === method,
    { timeout: 25_000 }
  );
  await button.click();
  const res = await resPromise;
  expect(res.status()).toBe(expectedStatus);
  await expect(toast).toBeVisible({ timeout: 5_000 });
  await waitForAllLoadingDone(page);
  return res;
}

async function cleanupExamViaApi(request, examId, schoolId, deptId) {
  if (!examId) return;
  const loginRes = await request
    .post(`${API_URL}/login`, {
      headers: { Accept: "application/json" },
      data: { email: ACTORS.school1Admin.email, password: ACTORS.school1Admin.password },
    })
    .catch(() => null);
  const loginJson = loginRes && loginRes.ok() ? await loginRes.json().catch(() => null) : null;
  const token = loginJson?.token;
  if (!token) return;
  await request
    .delete(`${API_URL}/exams/${examId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(schoolId && schoolId !== "null" ? { "X-School-Id": schoolId } : {}),
        ...(deptId && deptId !== "null" ? { "X-Department-Id": deptId } : {}),
      },
    })
    .catch(() => {});
}

async function dismissQueuedErrorAlerts(page) {
  const errAlert = page.locator('[data-label="niro-alert-dialog"]');
  await expect(errAlert).toBeVisible({ timeout: 10_000 });
  for (let i = 0; i < 4; i += 1) {
    if (!(await errAlert.isVisible().catch(() => false))) break;
    await errAlert.locator('[data-label="niro-alert-confirm"]').click();
    await page.waitForTimeout(150);
  }
}

test.describe.serial("Slice F: Online Exams Complete Lifecycle (Create, Edit, Take, Grade)", () => {
  test.beforeEach(async ({ page }) => {
    await stubReverbWebSocket(page);
  });

  test("1. /exams: list view, 500 error Retry recovery, EmptyState CTA, and role access (teacher1 & student1)", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });
    let mode = "error";

    try {
      await loginViaUI(page, ACTORS.teacher1);

      await page.route(/\/api\/exams(\?.*)?$/, async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        if (mode === "error") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated exams outage" }),
          });
        }
        if (mode === "empty") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify([]),
          });
        }
        return route.continue();
      });

      // Error state -> Retry recovers
      const failedResPromise = page.waitForResponse(
        (res) => /\/api\/exams(\?.*)?$/.test(res.url()) && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto("/exams");
      expect((await failedResPromise).status()).toBe(500);
      await dismissQueuedErrorAlerts(page);
      await waitForAllLoadingDone(page);

      const retryBtn = page.getByRole("button", { name: /^Retry$/i });
      await expect(page.locator('[data-label="exams-page"] [role="alert"]')).toBeVisible();
      await expect(retryBtn).toBeVisible();

      mode = "empty";
      const emptyRecoveryPromise = page.waitForResponse(
        (res) =>
          /\/api\/exams(\?.*)?$/.test(res.url()) &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      await emptyRecoveryPromise;
      await waitForAllLoadingDone(page);

      // EmptyState CTA -> /exams/create
      await expect(page.getByText("No exams found")).toBeVisible();
      const emptyCta = page.locator('[data-label="exams-page"] [data-label="Create exam"]');
      await expect(emptyCta).toBeVisible();
      await emptyCta.click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/exams\/create$/);
      await expect(page.locator('[data-label="exam-form-page"]')).toBeVisible();

      // Live /exams list as teacher1
      mode = "pass";
      await page.unroute(/\/api\/exams(\?.*)?$/);
      await page.goto("/exams");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="exams-page"]')).toBeVisible();
      await expect(page.locator('[data-label="create-exam-btn"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      // Verify student1 does not see manager create button
      await switchActor(page, ACTORS.student1);
      await page.goto("/exams");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="exams-page"]')).toBeVisible();
      await expect(page.locator('[data-label="create-exam-btn"]')).toHaveCount(0);
      await assertNoVisualOverflow(page);

      diag.assertClean();
    } finally {
      await page.unroute(/\/api\/exams(\?.*)?$/).catch(() => {});
      diag.dispose();
    }
  });

  test("2. /exams/create: Zod validation, dynamic questions/choices, answer reset, audio validation & Return to Exams", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/exams/create");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="exam-form-page"]')).toBeVisible();

      // Return to Exams button navigates back to /exams
      await page.locator('[data-label="exam-form-back-btn"]').click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/exams$/);

      await page.locator('[data-label="create-exam-btn"]').click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/exams\/create$/);

      // Submit empty form -> triggers Zod validation errors & FormErrorBanner
      await page.locator('[data-label="exam-form-save"]').click();
      await expect(page.locator('[data-label="exam-form-page"] div[role="alert"]').first()).toBeVisible();
      await expect(page.locator('p[role="alert"]', { hasText: "Title is required" })).toBeVisible();
      await expect(page.locator('p[role="alert"]', { hasText: "Date is required" })).toBeVisible();
      await expect(page.locator('p[role="alert"]', { hasText: "At least 1 question is required" })).toBeVisible();
      await expect(page.locator("#exam-duration").locator("..").locator('p[role="alert"]')).toBeVisible();

      // Fill top-level exam metadata and generate 2 question cards
      await page.locator("#exam-title").fill("Validation Check Exam");
      await page.locator("#exam-date").fill("2026-12-30T09:00");
      await page.locator("#exam-nb-question").fill("2");
      await page.locator("#exam-duration").fill("45");

      await expect(page.locator("#question-0-content")).toBeVisible();
      await expect(page.locator("#question-1-content")).toBeVisible();

      // Adjust nb_choice and verify out-of-range answer resets
      await page.locator("#question-0-nb-choice").fill("4");
      await expect(page.locator('[data-label="question-0-choice-3"]')).toBeVisible();
      await page.locator("#question-0-answer").selectOption("4");
      await expect(page.locator("#question-0-answer")).toHaveValue("4");

      await page.locator("#question-0-nb-choice").fill("2");
      await expect(page.locator('[data-label="question-0-choice-3"]')).toHaveCount(0);
      await expect(page.locator('[data-label="question-0-choice-1"]')).toBeVisible();
      await expect(page.locator("#question-0-answer")).toHaveValue("");

      // Reject non-audio upload, accept valid audio file and render blob preview
      await page.locator('[data-label="question-0-audio-input"]').setInputFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("not-an-audio-file"),
      });
      await expect(page.getByText("Please upload a valid audio file")).toBeVisible();

      await page.locator('[data-label="question-0-audio-input"]').setInputFiles(AUDIO_FIXTURE_PATH);
      await expect(page.getByText("Please upload a valid audio file")).toHaveCount(0);
      const audioPreview = page.locator("audio").first();
      await expect(audioPreview).toBeVisible();
      await expect(audioPreview).toHaveAttribute("src", /^blob:/);

      // Submit with incomplete question fields -> triggers question/choice/answer errors
      await page.locator('[data-label="exam-form-save"]').click();
      await expect(page.locator('p[role="alert"]', { hasText: "Question text is required" }).first()).toBeVisible();
      await expect(page.locator('p[role="alert"]', { hasText: "Correct answer is required" }).first()).toBeVisible();
      await expect(page.locator('p[role="alert"]', { hasText: "Choice text is required" }).first()).toBeVisible();

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("3. Complete E2E Exam Lifecycle across all 6 routes: Create -> Open -> Take -> Grade -> Student History -> Close -> Delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const examTitle = `Slice F Quantum Exam ${stamp}`;
    const secondExamTitle = `Slice F Optics Quiz ${stamp}`;
    let createdExamId = null;
    let secondExamId = null;
    let schoolId = null;
    let deptId = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      const tenantHeaders = await getTenantHeaders(page);
      schoolId = tenantHeaders["X-School-Id"] || null;
      deptId = tenantHeaders["X-Department-Id"] || null;

      // -----------------------------------------------------------------------
      // Route 1 & 2: /exams -> /exams/create (create 3-question exam with audio)
      // -----------------------------------------------------------------------
      await page.goto("/exams");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="exams-page"]')).toBeVisible();

      await page.locator('[data-label="create-exam-btn"]').click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/exams\/create$/);
      await expect(page.locator('[data-label="exam-form-page"]')).toBeVisible();

      await page.locator("#exam-title").fill(examTitle);
      await page.locator("#exam-date").fill("2026-12-29T10:30");
      await page.locator("#exam-nb-question").fill("3");
      await page.locator("#exam-duration").fill("25");

      // Question 0 (with audio, 3 choices, correct = 1)
      await page.locator("#question-0-content").fill("What is the SI unit of energy?");
      await page.locator('[data-label="question-0-audio-input"]').setInputFiles(AUDIO_FIXTURE_PATH);
      await expect(page.locator("audio").first()).toHaveAttribute("src", /^blob:/);
      await page.locator("#question-0-nb-choice").fill("3");
      await page.locator('[data-label="question-0-choice-0"]').fill("Joule");
      await page.locator('[data-label="question-0-choice-1"]').fill("Pascal");
      await page.locator('[data-label="question-0-choice-2"]').fill("Kelvin");
      await page.locator("#question-0-answer").selectOption("1");

      // Question 1 (3 choices, correct = 2)
      await page.locator("#question-1-content").fill("Which particle carries a negative charge?");
      await page.locator("#question-1-nb-choice").fill("3");
      await page.locator('[data-label="question-1-choice-0"]').fill("Proton");
      await page.locator('[data-label="question-1-choice-1"]').fill("Electron");
      await page.locator('[data-label="question-1-choice-2"]').fill("Neutron");
      await page.locator("#question-1-answer").selectOption("2");

      // Question 2 (2 choices, correct = 1 — will be left unanswered by student1)
      await page.locator("#question-2-content").fill("Does light travel faster in vacuum than in glass?");
      await page.locator("#question-2-nb-choice").fill("2");
      await page.locator('[data-label="question-2-choice-0"]').fill("Yes");
      await page.locator('[data-label="question-2-choice-1"]').fill("No");
      await page.locator("#question-2-answer").selectOption("1");

      const createRes = await clickAndAssertToastAndResponse(page, {
        button: page.locator('[data-label="exam-form-save"]'),
        urlPattern: /\/api\/exams$/,
        method: "POST",
        expectedStatus: 200,
        toastText: "Exam created successfully",
      });
      const createJson = await createRes.json();
      createdExamId = createJson?.id ?? createJson?.exam?.id;
      expect(createdExamId).toBeTruthy();

      await expect(page).toHaveURL(/\/exams$/);

      const examCard = page.locator(`[data-label="exam-card-${createdExamId}"]`);
      await expect(examCard).toBeVisible();
      await expect(examCard).toContainText(examTitle);
      await expect(examCard).toContainText("Pending");
      await expect(examCard).toContainText("25 min");
      await expect(examCard).toContainText("3");
      // Total count badge in header
      await expect(page.locator('[data-label="exams-page"] span.font-mono-num').first()).toBeVisible();

      // -----------------------------------------------------------------------
      // Verify closed/pending exam cannot be taken by student1 before opening
      // -----------------------------------------------------------------------
      await switchActor(page, ACTORS.student1);
      await page.goto("/exams");
      await waitForAllLoadingDone(page);
      await expect(page.locator(`[data-label="exam-card-${createdExamId}"]`)).toBeVisible();
      await expect(page.locator(`[data-label="exam-take-${createdExamId}"]`)).toHaveCount(0);

      await page.goto(`/exams/${createdExamId}/take`);
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="take-exam-page"]')).toBeVisible();
      await expect(page.getByText("Exam is not currently open")).toBeVisible();
      await page.locator('[data-label="take-exam-page"] [data-label="Return to exams"]').click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/exams$/);

      // -----------------------------------------------------------------------
      // Admin opens exam and checks /exams/:exam_id detail page
      // -----------------------------------------------------------------------
      await switchActor(page, ACTORS.school1Admin);
      await page.goto("/exams");
      await waitForAllLoadingDone(page);

      const listRefreshPromise = page.waitForResponse(
        (res) => /\/api\/exams(\?.*)?$/.test(res.url()) && res.request().method() === "GET" && res.status() === 200,
        { timeout: 20_000 }
      );
      await clickAndAssertToastAndResponse(page, {
        button: page.locator(`[data-label="exam-open-${createdExamId}"]`),
        urlPattern: new RegExp(`/api/exams/${createdExamId}/open$`),
        method: "PUT",
        expectedStatus: 200,
        toastText: "Exam opened successfully",
      });
      await listRefreshPromise;
      await waitForAllLoadingDone(page);

      // Also create & open 2nd quick exam while school1Admin is logged in (for StudentExams sorting + auto-submit test)
      const secondCreated = await page.evaluate(
        async ({ apiUrl, headers, title }) => {
          const createResp = await fetch(`${apiUrl}/exams`, {
            method: "POST",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({
              title,
              duration: 15,
              nb_question: 1,
              date: "2026-12-20",
              exam_format: "qcm",
              questions: [
                {
                  nb_choice: 2,
                  content: "What is the speed of light symbol?",
                  answer: "1",
                  choices: [{ content: "c" }, { content: "g" }],
                },
              ],
            }),
          });
          if (!createResp.ok) return { ok: false, status: createResp.status };
          const json = await createResp.json();
          const id = json?.id ?? json?.exam?.id;
          const openResp = await fetch(`${apiUrl}/exams/${id}/open`, {
            method: "PUT",
            headers,
          });
          return { ok: openResp.ok, id };
        },
        { apiUrl: API_URL, headers: await getTenantHeaders(page), title: secondExamTitle }
      );
      expect(secondCreated.ok).toBeTruthy();
      secondExamId = secondCreated.id;
      expect(secondExamId).toBeTruthy();

      await expect(examCard).toContainText("Opened");
      await expect(page.locator(`[data-label="exam-close-${createdExamId}"]`)).toBeVisible();
      await expect(page.locator(`[data-label="exam-open-${createdExamId}"]`)).toHaveCount(0);

      // Route 3: /exams/:exam_id
      await page.locator(`[data-label="exam-info-${createdExamId}"]`).click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(new RegExp(`/exams/${createdExamId}$`));
      const detailPage = page.locator('[data-label="exam-detail-page"]');
      await expect(detailPage).toBeVisible();
      await expect(detailPage).toContainText(examTitle);
      await expect(detailPage).toContainText("Opened");
      await expect(detailPage).toContainText("3 questions");
      await expect(detailPage).toContainText("0 submissions");
      await expect(detailPage.locator("audio")).toHaveCount(1);
      await expect(detailPage).toContainText("Answer: Option 1");
      await expect(detailPage).toContainText("Answer: Option 2");

      // Header Return to Exams button
      await page.locator('[data-label="exam-detail-back-btn"]').click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/exams$/);

      // -----------------------------------------------------------------------
      // Route 4: /exams/:exam_id/take as student1 (full interactive exam flow)
      // -----------------------------------------------------------------------
      await switchActor(page, ACTORS.student1);
      await page.goto("/exams");
      await waitForAllLoadingDone(page);

      const takeBtn = page.locator(`[data-label="exam-take-${createdExamId}"]`);
      await expect(takeBtn).toBeVisible();
      await takeBtn.click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(new RegExp(`/exams/${createdExamId}/take$`));
      await expect(page.locator('[data-label="take-exam-page"]')).toBeVisible();

      // Countdown timer, stepper buttons, and progress counter
      await expect(page.locator('[aria-label="Remaining time"]')).toBeVisible();
      await expect(page.locator('[data-label="take-exam-stepper-0"]')).toBeVisible();
      await expect(page.locator('[data-label="take-exam-stepper-1"]')).toBeVisible();
      await expect(page.locator('[data-label="take-exam-stepper-2"]')).toBeVisible();
      await expect(page.getByText("0 / 3 answered")).toBeVisible();
      await assertNoVisualOverflow(page);

      // Leave confirmation dialog: Stay button keeps user on /exams/:exam_id/take
      await page.locator('[data-label="take-exam-back-btn"]').click();
      const leaveDialog = page.locator('[role="dialog"]').filter({ hasText: "Leave exam?" });
      await expect(leaveDialog).toBeVisible();
      await page.locator('[data-label="take-exam-leave-stay"]').click();
      await expect(leaveDialog).not.toBeVisible();
      await expect(page).toHaveURL(new RegExp(`/exams/${createdExamId}/take$`));

      // Question 0: verify audio player & select correct choice 1
      await expect(page.locator('[data-label="take-exam-page"] audio')).toBeVisible();
      await page.locator('[data-label="take-exam-choice-0-1"]').click();
      await expect(page.locator('[data-label="take-exam-choice-0-1"] input[type="radio"]')).toBeChecked();
      await expect(page.locator('[data-label="take-exam-page"]').getByText("Answered", { exact: true }).first()).toBeVisible();
      await expect(page.locator('[data-label="take-exam-stepper-0"]')).toHaveAttribute("aria-label", "Question 1, answered");
      await expect(page.getByText("1 / 3 answered")).toBeVisible();

      // Next -> Question 1, select choice 1 (incorrect since answer is 2)
      await page.locator('[data-label="take-exam-next-btn"]').click();
      await expect(page.getByText("Question 2 of 3")).toBeVisible();
      await page.locator('[data-label="take-exam-choice-1-1"]').click();
      await expect(page.getByText("2 / 3 answered")).toBeVisible();

      // Previous -> Question 0, then stepper jump -> Question 2
      await page.locator('[data-label="take-exam-prev-btn"]').click();
      await expect(page.getByText("Question 1 of 3")).toBeVisible();
      await page.locator('[data-label="take-exam-stepper-2"]').click();
      await expect(page.getByText("Question 3 of 3")).toBeVisible();

      // Toggle view-all mode: all 3 question headings visible, Next/Prev hidden, Finish visible
      await page.locator('[data-label="take-exam-view-toggle-btn"]').click();
      await expect(page.getByText("Question 1 of 3")).toBeVisible();
      await expect(page.getByText("Question 2 of 3")).toBeVisible();
      await expect(page.getByText("Question 3 of 3")).toBeVisible();
      await expect(page.locator('[data-label="take-exam-next-btn"]')).toHaveCount(0);
      await expect(page.locator('[data-label="take-exam-prev-btn"]')).toHaveCount(0);
      await expect(page.locator('[data-label="take-exam-finish-btn"]')).toBeVisible();

      // Stepper works in view-all mode, then toggle back to single-question view
      await page.locator('[data-label="take-exam-stepper-0"]').click();
      await page.locator('[data-label="take-exam-view-toggle-btn"]').click();
      await expect(page.locator('[data-label="take-exam-next-btn"]')).toBeVisible();

      // Simulate visibilitychange -> hidden triggers Tab Switch Warning Dialog
      await triggerVisibilityHidden(page);
      const tabDialog = page.locator('[role="dialog"]').filter({ hasText: "Tab switching not allowed" });
      await expect(tabDialog).toBeVisible();
      await expect(tabDialog).toContainText("4");
      await page.locator('[data-label="take-exam-tab-continue"]').click();
      await expect(tabDialog).not.toBeVisible();
      await restoreVisibilityVisible(page);

      // Jump to last question, click Finish with 1 unanswered -> Confirm Finish Dialog
      await page.locator('[data-label="take-exam-stepper-2"]').click();
      await page.locator('[data-label="take-exam-finish-btn"]').click();
      const finishDialog = page.locator('[role="dialog"]').filter({ hasText: "Submit exam?" });
      await expect(finishDialog).toBeVisible();
      await expect(finishDialog).toContainText("1 unanswered question");

      // Keep answering -> stays on exam
      await page.locator('[data-label="take-exam-finish-cancel"]').click();
      await expect(finishDialog).not.toBeVisible();
      await expect(page).toHaveURL(new RegExp(`/exams/${createdExamId}/take$`));

      // Re-open Finish Dialog -> Submit -> navigates to /exams with toast
      await page.locator('[data-label="take-exam-finish-btn"]').click();
      await expect(finishDialog).toBeVisible();
      await clickAndAssertToastAndResponse(page, {
        button: page.locator('[data-label="take-exam-finish-confirm"]'),
        urlPattern: new RegExp(`/api/exams/${createdExamId}/student-answers$`),
        method: "POST",
        expectedStatus: 200,
        toastText: "Exam Finished",
      });
      await expect(page).toHaveURL(/\/exams$/);

      // -----------------------------------------------------------------------
      // Test warning exhaustion auto-submit on the 2nd exam!
      // -----------------------------------------------------------------------
      await page.goto(`/exams/${secondExamId}/take`);
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="take-exam-page"]')).toBeVisible();
      await page.locator('[data-label="take-exam-choice-0-1"]').click();

      for (let w = 1; w <= 4; w += 1) {
        await triggerVisibilityHidden(page);
        await expect(tabDialog).toBeVisible();
        await page.locator('[data-label="take-exam-tab-continue"]').click();
        await expect(tabDialog).not.toBeVisible();
        await restoreVisibilityVisible(page);
      }

      // 5th hidden event exhausts warnings and auto-submits!
      const autoSubmitPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/exams/${secondExamId}/student-answers`) &&
          res.request().method() === "POST",
        { timeout: 25_000 }
      );
      await triggerVisibilityHidden(page);
      const autoSubmitRes = await autoSubmitPromise;
      expect(autoSubmitRes.status()).toBe(200);
      await restoreVisibilityVisible(page);
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/exams$/);

      // -----------------------------------------------------------------------
      // Route 3 (with submission): /exams/:exam_id search, sort, dialog close modes, row click
      // -----------------------------------------------------------------------
      await switchActor(page, ACTORS.school1Admin);
      const examDetailResPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/exams/${createdExamId}`) &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await page.goto(`/exams/${createdExamId}`);
      const examDetailJson = await (await examDetailResPromise).json();
      await waitForAllLoadingDone(page);

      const submittedStudent = examDetailJson?.students?.[0];
      expect(submittedStudent?.id).toBeTruthy();
      const studentId = submittedStudent.id;
      const studentUserId = submittedStudent.user_id || submittedStudent.user?.id;
      const studentFirstName = submittedStudent.user?.firstname || "Lina";

      await expect(detailPage).toContainText("1 submission");
      const studentRow = page.locator(`tr[data-row-key="${studentId}"]`);
      await expect(studentRow).toBeVisible();
      await expect(studentRow).toContainText("33.3%");

      // Search & clear-search on #exam-students-search
      const studentsSearch = page.locator("#exam-students-search");
      await studentsSearch.fill("zzznomatch");
      await expect(page.getByText("No matching students")).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await expect(studentRow).toBeVisible();

      await studentsSearch.fill(studentFirstName);
      await expect(studentRow).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();

      // Column header sort buttons (Name, Email, Level, Score)
      for (const colLabel of ["Name", "Email", "Level", "Score"]) {
        const sortBtn = detailPage.locator("thead button", { hasText: colLabel });
        await sortBtn.click();
        await expect(sortBtn.locator("i.fa-arrow-up-short-wide")).toBeVisible();
        await sortBtn.click();
        await expect(sortBtn.locator("i.fa-arrow-down-wide-short")).toBeVisible();
      }

      // Open StudentAnswers modal via Info IconButton -> test 3 close methods
      const viewAnswersBtn = page.locator(`[data-label="exam-student-answers-${studentId}"]`);
      await expect(viewAnswersBtn).toBeVisible();

      // 1) Close via [data-label="dialog-close"]
      await viewAnswersBtn.click();
      const answersDialog = page.locator('[role="dialog"]').filter({ hasText: "Student answers" });
      await expect(answersDialog).toBeVisible();
      await expect(answersDialog).toContainText("Correct");
      await expect(answersDialog).toContainText("Incorrect");
      await expect(answersDialog).toContainText("Unanswered");
      await answersDialog.locator('[data-label="dialog-close"]').click();
      await expect(answersDialog).not.toBeVisible();

      // 2) Close via Escape key
      await viewAnswersBtn.click();
      await expect(answersDialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(answersDialog).not.toBeVisible();

      // 3) Close via backdrop click
      await viewAnswersBtn.click();
      await expect(answersDialog).toBeVisible();
      await page.mouse.click(5, 5);
      await expect(answersDialog).not.toBeVisible();

      // Click student row -> navigates to /students/:student_id/exams
      await studentRow.click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(new RegExp(`/students/${studentId}/exams$`));

      // -----------------------------------------------------------------------
      // Route 5: /students/:student_id/exams
      // -----------------------------------------------------------------------
      const studentExamsPage = page.locator('[data-label="student-exams-page"]');
      await expect(studentExamsPage).toBeVisible();
      await expect(studentExamsPage).toContainText("Student");
      await expect(studentExamsPage).toContainText(ACTORS.student1.email);
      await expect(studentExamsPage.locator("svg").last()).toBeVisible();
      await assertNoVisualOverflow(page);

      const examRow1 = page.locator(`tr[data-row-key="${createdExamId}"]`);
      const examRow2 = page.locator(`tr[data-row-key="${secondExamId}"]`);
      await expect(examRow1).toBeVisible();
      await expect(examRow1).toContainText("33.3%");
      await expect(examRow2).toBeVisible();
      await expect(examRow2).toContainText("100%");

      // Refresh button reloads GET /api/exams/student/:student_id
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="student-exams-refresh-btn"]'),
        urlPattern: new RegExp(`/api/exams/student/${studentId}$`),
        method: "GET",
        expectedStatus: 200,
      });

      // Search & clear-search on #student-exams-search
      await page.locator("#student-exams-search").fill(secondExamTitle);
      await expect(examRow2).toBeVisible();
      await expect(examRow1).toHaveCount(0);
      await page.locator('[data-label="clear-search"]').click();
      await expect(examRow1).toBeVisible();
      await expect(examRow2).toBeVisible();

      // Sortable columns (Exam, Date, Questions, Score)
      const scoreSortBtn = studentExamsPage.locator("thead button", { hasText: "Score" });
      await scoreSortBtn.click(); // asc -> 33.3% first
      await expect(studentExamsPage.locator("tbody tr").first()).toContainText("33.3%");
      await scoreSortBtn.click(); // desc -> 100% first
      await expect(studentExamsPage.locator("tbody tr").first()).toContainText("100%");

      for (const colLabel of ["Exam", "Date", "Questions"]) {
        const btn = studentExamsPage.locator("thead button", { hasText: colLabel });
        await btn.click();
        await expect(btn.locator("i.fa-arrow-up-short-wide")).toBeVisible();
      }

      // View Answers IconButton & Row Click open Dialog -> close via dialog-close
      await page.locator(`[data-label="student-exam-answers-${createdExamId}"]`).click();
      await expect(answersDialog).toBeVisible();
      await expect(answersDialog).toContainText(examTitle);
      await answersDialog.locator('[data-label="dialog-close"]').click();
      await expect(answersDialog).not.toBeVisible();

      await examRow2.click();
      await expect(answersDialog).toBeVisible();
      await expect(answersDialog).toContainText(secondExamTitle);
      await answersDialog.locator('[data-label="dialog-close"]').click();
      await expect(answersDialog).not.toBeVisible();

      // View Profile button -> navigates to /users/:user_id
      if (studentUserId) {
        await page.locator('[data-label="student-profile-btn"]').click();
        await waitForAllLoadingDone(page);
        await expect(page).toHaveURL(new RegExp(`/users/${studentUserId}$`));
      }

      // -----------------------------------------------------------------------
      // Route 6: /students/:student_id/exams/:exam_id (Standalone StudentAnswers)
      // -----------------------------------------------------------------------
      await page.goto(`/students/${studentId}/exams/${createdExamId}`);
      await waitForAllLoadingDone(page);

      const answersPage = page.locator('[data-label="student-answers-page"]');
      await expect(answersPage).toBeVisible();
      await expect(answersPage).toContainText("Question 1");
      await expect(answersPage).toContainText("Question 2");
      await expect(answersPage).toContainText("Question 3");
      await expect(answersPage).toContainText("Correct");
      await expect(answersPage).toContainText("Incorrect");
      await expect(answersPage).toContainText("Unanswered");
      await expect(answersPage).toContainText("Answer: Option 1");
      await expect(answersPage).toContainText("Answer: No answer");
      await assertNoVisualOverflow(page);

      // Return to Student Exams button
      await page.locator('[data-label="student-answers-back-btn"]').click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(new RegExp(`/students/${studentId}/exams$`));

      // -----------------------------------------------------------------------
      // Route 1: Close & Delete lifecycle on /exams
      // -----------------------------------------------------------------------
      await page.goto("/exams");
      await waitForAllLoadingDone(page);

      // Close exam -> updates badge to Closed
      await clickAndAssertToastAndResponse(page, {
        button: page.locator(`[data-label="exam-close-${createdExamId}"]`),
        urlPattern: new RegExp(`/api/exams/${createdExamId}/close$`),
        method: "DELETE",
        expectedStatus: 200,
        toastText: "Exam closed successfully",
      });
      await expect(examCard).toContainText("Closed");
      await expect(page.locator(`[data-label="exam-open-${createdExamId}"]`)).toBeVisible();

      // Verify student1 no longer sees exam-take button after closing
      await switchActor(page, ACTORS.student1);
      await page.goto("/exams");
      await waitForAllLoadingDone(page);
      await expect(page.locator(`[data-label="exam-take-${createdExamId}"]`)).toHaveCount(0);

      // Switch back to school1Admin -> Cancel delete keeps card -> Confirm delete removes card
      await switchActor(page, ACTORS.school1Admin);
      await page.goto("/exams");
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="exam-delete-${createdExamId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await expect(alertDialog).toContainText("Are you sure?");
      await alertDialog.locator('[data-label="niro-alert-cancel"]').click();
      await expect(alertDialog).not.toBeVisible();
      await expect(examCard).toBeVisible();

      await page.locator(`[data-label="exam-delete-${createdExamId}"]`).click();
      await expect(alertDialog).toBeVisible();
      await clickAndAssertToastAndResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/exams/${createdExamId}$`),
        method: "DELETE",
        expectedStatus: 200,
        toastText: "Exam deleted successfully",
      });
      await expect(examCard).toHaveCount(0);
      createdExamId = null;

      // Clean up second exam via UI delete as well
      await page.locator(`[data-label="exam-delete-${secondExamId}"]`).click();
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/exams/${secondExamId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(page.locator(`[data-label="exam-card-${secondExamId}"]`)).toHaveCount(0);
      secondExamId = null;

      diag.assertClean();
    } finally {
      await cleanupExamViaApi(request, createdExamId, schoolId, deptId);
      await cleanupExamViaApi(request, secondExamId, schoolId, deptId);
      diag.dispose();
    }
  });

  test("4. Error/Retry & EmptyState resilience on /exams/:exam_id and /students/:student_id/exams/:exam_id", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });
    const fakeExamId = "00000000-0000-0000-0000-000000000001";
    const fakeStudentId = "00000000-0000-0000-0000-000000000002";
    let failExamDetail = true;
    let failStudentAnswers = true;

    try {
      await loginViaUI(page, ACTORS.school1Admin);

      // /exams/:exam_id 500 -> Retry recovers
      await page.route(`**/api/exams/${fakeExamId}`, async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        if (failExamDetail) {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated exam detail failure" }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: fakeExamId,
            title: "Recovered Exam",
            status: "closed",
            nb_question: 0,
            questions: [],
            students: [],
          }),
        });
      });

      const failedDetailPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/exams/${fakeExamId}`) && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto(`/exams/${fakeExamId}`);
      expect((await failedDetailPromise).status()).toBe(500);
      await dismissQueuedErrorAlerts(page);
      await waitForAllLoadingDone(page);

      const detailRetryBtn = page.locator('[data-label="exam-detail-page"]').getByRole("button", { name: /^Retry$/i });
      await expect(detailRetryBtn).toBeVisible();

      failExamDetail = false;
      const recoveredDetailPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/exams/${fakeExamId}`) &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await detailRetryBtn.click();
      await recoveredDetailPromise;
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="exam-detail-page"]')).toContainText("Recovered Exam");
      await expect(page.getByText("No questions in this exam")).toBeVisible();

      // /students/:student_id/exams/:exam_id 500 -> Retry recovers -> EmptyState when no answers
      await page.route(`**/api/exams/student/${fakeStudentId}`, async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        if (failStudentAnswers) {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated student answers failure" }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: fakeStudentId,
            user_id: "00000000-0000-0000-0000-000000000003",
            user: { firstname: "Mock", lastname: "Student", email: "mock@niro.test" },
            exams: [{ id: fakeExamId, title: "Recovered Exam", answers: [] }],
          }),
        });
      });

      const failedAnswersPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/exams/student/${fakeStudentId}`) && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto(`/students/${fakeStudentId}/exams/${fakeExamId}`);
      expect((await failedAnswersPromise).status()).toBe(500);
      await dismissQueuedErrorAlerts(page);
      await waitForAllLoadingDone(page);

      const answersRetryBtn = page.locator('[data-label="student-answers-page"]').getByRole("button", { name: /^Retry$/i });
      await expect(answersRetryBtn).toBeVisible();

      failStudentAnswers = false;
      const recoveredAnswersPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/exams/student/${fakeStudentId}`) &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await answersRetryBtn.click();
      await recoveredAnswersPromise;
      await waitForAllLoadingDone(page);

      await expect(page.getByText("No answers recorded")).toBeVisible();
      await assertNoVisualOverflow(page);

      diag.assertClean();
    } finally {
      await page.unroute(`**/api/exams/${fakeExamId}`).catch(() => {});
      await page.unroute(`**/api/exams/student/${fakeStudentId}`).catch(() => {});
      diag.dispose();
    }
  });

  test("5. /exams/:exam_id/take: Confirm leave button navigates back to /exams", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    let examId = null;
    let schoolId = null;
    let deptId = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      const headers = await getTenantHeaders(page);
      schoolId = headers["X-School-Id"] || null;
      deptId = headers["X-Department-Id"] || null;

      const created = await page.evaluate(
        async ({ apiUrl, reqHeaders, title }) => {
          const createResp = await fetch(`${apiUrl}/exams`, {
            method: "POST",
            headers: { ...reqHeaders, "Content-Type": "application/json" },
            body: JSON.stringify({
              title,
              duration: 10,
              nb_question: 1,
              date: "2026-12-31",
              exam_format: "qcm",
              questions: [
                {
                  nb_choice: 2,
                  content: "Leave confirm check question",
                  answer: "1",
                  choices: [{ content: "A" }, { content: "B" }],
                },
              ],
            }),
          });
          const json = await createResp.json();
          const id = json?.id ?? json?.exam?.id;
          const openResp = await fetch(`${apiUrl}/exams/${id}/open`, {
            method: "PUT",
            headers: reqHeaders,
          });
          return { ok: createResp.ok && openResp.ok, id };
        },
        { apiUrl: API_URL, reqHeaders: headers, title: `Slice F Leave Confirm ${stamp}` }
      );
      expect(created.ok).toBeTruthy();
      examId = created.id;

      await switchActor(page, ACTORS.student1);
      await page.goto(`/exams/${examId}/take`);
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="take-exam-page"]')).toBeVisible();

      await page.locator('[data-label="take-exam-back-btn"]').click();
      const leaveDialog = page.locator('[role="dialog"]').filter({ hasText: "Leave exam?" });
      await expect(leaveDialog).toBeVisible();
      await page.locator('[data-label="take-exam-leave-confirm"]').click();
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/exams$/);

      diag.assertClean();
    } finally {
      await cleanupExamViaApi(request, examId, schoolId, deptId);
      diag.dispose();
    }
  });
});
