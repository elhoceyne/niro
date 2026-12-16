import { test, expect } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  setLocaleAndTheme,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

test.describe.serial("Spec 18: Remaining Frontend Mutation Gaps & Secondary Modules", () => {
  test("Online Exams full browser lifecycle: create -> open -> student takes QCM exam -> results -> close -> delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Skip exam creation/submission/deletion mutations in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const examTitle = `E2E Physics QCM ${stamp}`;
    let createdExamId = null;
    let adminHeaders = {};

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      const token = await page.evaluate(() => window.localStorage.getItem("token"));
      const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
      const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
      adminHeaders = {
        Authorization: `Bearer ${token}`,
        "X-School-Id": schoolId,
        ...(deptId ? { "X-Department-Id": deptId } : {}),
        Accept: "application/json",
      };

      // 1. Create Exam via ExamForm
      await page.goto("/exams");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="exams-page"]')).toBeVisible();
      await page.locator('[data-label="create-exam-btn"]').click();
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="exam-form-page"]')).toBeVisible();
      await page.locator("#exam-title").fill(examTitle);
      await page.locator("#exam-date").fill("2026-12-28T10:30");
      await page.locator("#exam-nb-question").fill("1");
      await page.locator("#exam-duration").fill("20");

      await page.locator("#question-0-content").fill("What is the SI unit of electric charge?");
      await page.locator("#question-0-nb-choice").fill("2");
      await page.locator('[data-label="question-0-choice-0"]').fill("Coulomb");
      await page.locator('[data-label="question-0-choice-1"]').fill("Tesla");
      await page.locator("#question-0-answer").selectOption("1");

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="exam-form-save"]'),
        urlPattern: /\/api\/exams$/,
        method: "POST",
        expectedStatus: 200,
      });
      const createJson = await createRes.json();
      createdExamId = createJson?.id ?? createJson?.exam?.id;
      expect(createdExamId).toBeTruthy();

      await waitForAllLoadingDone(page);
      await expect(page.locator(`[data-label="exam-card-${createdExamId}"]`)).toBeVisible();

      // 2. Open the exam so students can take it
      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="exam-open-${createdExamId}"]`),
        urlPattern: new RegExp(`/api/exams/${createdExamId}/open$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await waitForAllLoadingDone(page);

      // 3. Switch to student1 and submit QCM answers via TakeExam UI
      await page.evaluate(() => window.localStorage.clear());
      await loginViaUI(page, ACTORS.student1);
      await page.goto("/exams");
      await waitForAllLoadingDone(page);

      await expect(page.locator(`[data-label="exam-take-${createdExamId}"]`)).toBeVisible();
      await page.locator(`[data-label="exam-take-${createdExamId}"]`).click();
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="take-exam-page"]')).toBeVisible();
      await page.locator('[data-label="take-exam-choice-0-1"]').click();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="take-exam-finish-btn"]'),
        urlPattern: new RegExp(`/api/exams/${createdExamId}/student-answers$`),
        method: "POST",
        expectedStatus: 200,
      });
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/exams$/);

      // 4. Switch back to school1Admin -> inspect Exam details -> close -> delete via alert confirm
      await page.evaluate(() => window.localStorage.clear());
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto(`/exams/${createdExamId}`);
      await waitForAllLoadingDone(page);
      await expect(page.locator("main")).toContainText(examTitle);
      await assertNoVisualOverflow(page);

      await page.goto("/exams");
      await waitForAllLoadingDone(page);

      await submitAndAwaitResponse(page, {
        button: page.locator(`[data-label="exam-close-${createdExamId}"]`),
        urlPattern: new RegExp(`/api/exams/${createdExamId}/close$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="exam-delete-${createdExamId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/exams/${createdExamId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      await expect(page.locator(`[data-label="exam-card-${createdExamId}"]`)).not.toBeVisible();
      createdExamId = null;

      diag.assertClean();
    } finally {
      if (createdExamId && adminHeaders.Authorization) {
        await request
          .delete(`${API_URL}/exams/${createdExamId}`, { headers: adminHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });

  test("Parent Portal live wallet top-up & child school allocation via UI (parent1)", async ({
    page,
  }) => {
    test.skip(IS_PROD_SAFE, "Skip parent wallet deposit/allocation mutations in prod-safe mode");

    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.parent1);
      await page.goto("/parent-portal");
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="parent-portal-page"]')).toBeVisible();
      const globalWalletCard = page.locator('[data-label="parent-global-wallet"]');
      await expect(globalWalletCard).toBeVisible();

      // 1. Global Top-Up (+100 DZD)
      await page.locator('[data-label="parent-global-topup-btn"]').click();
      const topupDialog = page.locator('[data-label="parent-global-topup-dialog"]');
      await expect(topupDialog).toBeVisible();
      await topupDialog.locator('[data-label="parent-global-topup-amount"]').fill("100");
      await submitAndAwaitResponse(page, {
        button: topupDialog.locator('[data-label="parent-global-topup-confirm"]'),
        urlPattern: /\/api\/parent\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(topupDialog).not.toBeVisible();
      await waitForAllLoadingDone(page);

      // 2. Allocate 100 DZD from Global Wallet to first school wallet
      const allocateBtn = page.locator('button[data-label^="parent-allocate-"]').first();
      await expect(allocateBtn).toBeVisible();
      await allocateBtn.click();

      const allocateDialog = page.locator('[data-label="parent-allocate-dialog"]');
      await expect(allocateDialog).toBeVisible();
      await allocateDialog.locator('[data-label="parent-allocate-amount"]').fill("100");
      await submitAndAwaitResponse(page, {
        button: allocateDialog.locator('[data-label="parent-allocate-confirm"]'),
        urlPattern: /\/api\/parent\/wallet\/allocate$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(allocateDialog).not.toBeVisible();
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Secondary modules (/saas/pages, /saas/ai-agent, /news, /profile, /settings, /principal-desk) & FR/AR/EN switchers", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.school1Admin);

      for (const route of [
        "/saas/pages",
        "/saas/ai-agent",
        "/news",
        "/profile",
        "/settings",
        "/principal-desk",
      ]) {
        await page.goto(route);
        await waitForAllLoadingDone(page);
        await expect(page.locator("main")).toBeVisible();
        await assertNoVisualOverflow(page);
      }

      // Verify FR / AR (RTL) / EN (LTR) switching cleanly with zero overflow
      await setLocaleAndTheme(page, { lang: "fr", theme: "light" });
      await expect(page.evaluate(() => document.documentElement.dir)).resolves.toBe("ltr");
      await assertNoVisualOverflow(page);

      await setLocaleAndTheme(page, { lang: "ar", theme: "light" });
      await expect(page.evaluate(() => document.documentElement.dir)).resolves.toBe("rtl");
      await assertNoVisualOverflow(page);

      await setLocaleAndTheme(page, { lang: "en", theme: "light" });
      await expect(page.evaluate(() => document.documentElement.dir)).resolves.toBe("ltr");
      await assertNoVisualOverflow(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
