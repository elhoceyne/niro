import {
  ACTORS,
  API_URL,
  attachDiagnostics,
  expect,
  getBrowserApiHeaders,
  humanClick,
  humanClickSidebar,
  humanConfirmAlert,
  humanLogin,
  humanLogout,
  humanSelect,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  smoothScrollPreview,
  test,
} from "./helpers/humanHelpers.js";

test.describe("Flow 13 — Online QCM Exams Lifecycle (Admin Create/Open -> Student Take -> Grading -> Close/Delete)", () => {
  test("Admin creates & opens QCM exam, Student clicks Available Exams to take & submit it, then Admin reviews results, closes & deletes", async ({
    page,
    request,
  }) => {
    test.setTimeout(420_000);
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const examTitle = `Flow QCM Exam ${stamp}`;
    let createdExamId = null;
    let adminHeaders = null;

    try {
      await openHomeOnce(page);
      await humanLogin(page, ACTORS.school1Admin.email, ACTORS.school1Admin.password);
      adminHeaders = await getBrowserApiHeaders(page);

      // 1. Admin creates QCM Exam & opens it
      await humanClickSidebar(page, "/exams");
      await humanClick(page, page.locator('[data-label="create-exam-btn"]'));
      await expect(page.locator('[data-label="exam-form-page"]')).toBeVisible();

      await humanType(page, page.locator("#exam-title"), examTitle);
      await humanType(page, page.locator("#exam-date"), "2026-12-28T10:30");
      await humanType(page, page.locator("#exam-nb-question"), "1");
      await humanType(page, page.locator("#exam-duration"), "20");
      await humanType(
        page,
        page.locator("#question-0-content"),
        "Which data structure follows LIFO order?"
      );
      await humanType(page, page.locator("#question-0-nb-choice"), "2");
      await humanType(page, page.locator('[data-label="question-0-choice-0"]'), "Stack");
      await humanType(page, page.locator('[data-label="question-0-choice-1"]'), "Queue");
      await humanSelect(page, page.locator("#question-0-answer"), "1");

      const createRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="exam-form-save"]'),
        urlPattern: /\/api\/exams$/,
        method: "POST",
        expectedStatus: 200,
      });
      const json = await createRes.json();
      createdExamId = json?.id ?? json?.exam?.id;
      expect(createdExamId).toBeTruthy();

      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="exam-open-${createdExamId}"]`),
        urlPattern: `/api/exams/${createdExamId}/open`,
        method: "PUT",
        expectedStatus: 200,
        afterFillPause: 0,
      });
      await humanLogout(page);

      // 2. Student logs in -> /my-exams -> clicks Available Exams -> takes & submits exam
      await humanLogin(page, ACTORS.student1.email, ACTORS.student1.password);
      await humanClickSidebar(page, "/my-exams");
      await humanClick(page, page.locator('[data-label="student-open-exams-btn"]'));
      await page.waitForURL((u) => u.pathname === "/exams", { timeout: 25_000 });
      await smoothScrollPreview(page);

      await humanClick(page, page.locator(`[data-label="exam-take-${createdExamId}"]`));
      await expect(page.locator('[data-label="take-exam-page"]')).toBeVisible();
      await humanClick(page, page.locator('[data-label="take-exam-choice-0-1"]'));
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="take-exam-finish-btn"]'),
        urlPattern: `/api/exams/${createdExamId}/student-answers`,
        method: "POST",
        expectedStatus: 200,
      });
      await page.waitForURL(/\/exams$/, { timeout: 25_000 });

      // Check graded submission in /my-exams
      await humanClickSidebar(page, "/my-exams");
      await humanType(page, page.locator("#student-exams-search"), examTitle);
      await expect(page.locator("table tbody tr", { hasText: examTitle }).first()).toBeVisible();
      await humanLogout(page);

      // 3. Admin inspects exam details/results -> closes & deletes exam
      await humanLogin(page, ACTORS.school1Admin.email, ACTORS.school1Admin.password);
      await humanClickSidebar(page, "/exams");
      await humanClick(page, page.locator(`[data-label="exam-info-${createdExamId}"]`));
      await page.waitForURL(new RegExp(`/exams/${createdExamId}$`), { timeout: 25_000 });
      await smoothScrollPreview(page);

      await humanClickSidebar(page, "/exams");
      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="exam-close-${createdExamId}"]`),
        urlPattern: `/api/exams/${createdExamId}/close`,
        method: "DELETE",
        expectedStatus: 200,
        afterFillPause: 0,
      });
      await humanClick(page, page.locator(`[data-label="exam-delete-${createdExamId}"]`));
      await humanConfirmAlert(page, `/api/exams/${createdExamId}`, "DELETE", 200);
      createdExamId = null;

      await humanLogout(page);
      diag.assertClean();
    } finally {
      if (createdExamId && adminHeaders) {
        await request
          .delete(`${API_URL}/exams/${createdExamId}`, { headers: adminHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });
});
