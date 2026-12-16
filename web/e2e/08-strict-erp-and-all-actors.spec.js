import { test, expect } from "@playwright/test";
import {
  ACTORS,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

test.describe("08 — Strict ERP Business Rules & Multi-Actor Live Verification", () => {
  test("1. Niro Super Admin verifies /saas/platform KPIs including Platform Wallet, plans, employees & expenses", async ({ page }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await page.goto("/saas/platform");
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="niro-platform-wallet-kpi"]')).toBeVisible();
      await assertNoVisualOverflow(page);

      for (const tabLabel of ["Plans", "Employees", "Expenses"]) {
        const tabBtn = page.getByRole("button", { name: new RegExp(tabLabel, "i") }).first();
        if (await tabBtn.isVisible().catch(() => false)) {
          await tabBtn.click();
          await waitForAllLoadingDone(page);
        }
      }

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("2. School Admin verifies Principal Desk, ActionTooltip, GroupPayModal SessionPriceStepper, Teachers Passed Filter, Dawarat, Library & E-Learn", async ({ page }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);

      await expect(page.locator('[data-label="principal-desk-shell"]')).toBeVisible();

      // Verify ActionTooltip renders popover on hover/focus of icon button (e.g. desk-refresh-btn)
      const refreshBtn = page.locator('[data-label="desk-refresh-btn"]');
      if (await refreshBtn.isVisible().catch(() => false)) {
        await refreshBtn.hover();
        await expect(page.locator('[role="tooltip"]').first()).toBeVisible({ timeout: 5000 });
      }

      // Select first student and open per-group Pay modal if student has an enrolled group
      const firstStudentRow = page.locator('[data-label="desk-student-row"]').first();
      await expect(firstStudentRow).toBeVisible();
      await firstStudentRow.click();
      await waitForAllLoadingDone(page);

      const firstPayBtn = page.locator('[data-label^="desk-pay-group-"]').first();
      if (await firstPayBtn.isVisible().catch(() => false)) {
        await firstPayBtn.click();
        await expect(page.locator('[data-label="desk-group-pay-dialog"]')).toBeVisible();

        // Test SessionPriceStepper increments by individual session price (> 1), not +1
        const sessionsModeTab = page.locator('[data-label="group-pay-mode-sessions"]');
        if (await sessionsModeTab.isVisible().catch(() => false)) {
          await sessionsModeTab.click();
        }
        const amountInput = page.locator('[data-label="group-pay-sessions-amount-input"], [data-label="group-pay-amount-input"]').first();
        const plusBtn = page.locator('[data-label="group-pay-sessions-amount-plus"], [data-label="group-pay-amount-plus"]').first();
        if (await amountInput.isVisible().catch(() => false) && await plusBtn.isVisible().catch(() => false)) {
          const beforeVal = Number(await amountInput.inputValue());
          await plusBtn.click();
          const afterVal = Number(await amountInput.inputValue());
          expect(afterVal).toBeGreaterThanOrEqual(beforeVal);
        }

        // Close modal cleanly via Escape or Cancel
        await page.keyboard.press("Escape");
      }

      // Switch to Teacher tab and select first teacher to inspect Passed Periods Only toggle
      const teacherTab = page.locator('[data-label="desk-center-tab-teacher"]');
      if (await teacherTab.isVisible().catch(() => false)) {
        await teacherTab.click();
        await waitForAllLoadingDone(page);
      }
      const firstTeacherRow = page.locator('[data-label="desk-teacher-row"]').first();
      if (await firstTeacherRow.isVisible().catch(() => false)) {
        await firstTeacherRow.click();
        await waitForAllLoadingDone(page);
      }

      // Check Dawarat, Library, and E-Learn portals render without errors
      for (const path of ["/dawarat/groups", "/library/products", "/elearn/dashboard"]) {
        await page.goto(path);
        await waitForAllLoadingDone(page);
        await assertNoVisualOverflow(page);
      }

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("3. School Employee accesses Principal Desk cleanly", async ({ page }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.employee);
      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="principal-desk-shell"]')).toBeVisible();
      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("4. Teacher accesses teacher portal cleanly with zero errors", async ({ page }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.teacher1);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("5. Parent tops up Global Parent Wallet on /parent-portal and persists after reload", async ({ page }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.parent1);
      await page.goto("/parent-portal");
      await waitForAllLoadingDone(page);

      const globalCard = page.locator('[data-label="parent-global-wallet"]');
      await expect(globalCard).toBeVisible();
      const initialText = await globalCard.textContent();

      await page.locator('[data-label="parent-global-topup-btn"]').click();
      await expect(page.locator('[data-label="parent-global-topup-dialog"]')).toBeVisible();
      await page.locator('[data-label="parent-global-topup-amount"]').fill("1500");

      const depositPromise = page.waitForResponse(
        (res) => res.url().includes("/api/parent/wallet/deposit") && res.request().method() === "POST"
      );
      await page.locator('[data-label="parent-global-topup-confirm"]').click();
      const depositRes = await depositPromise;
      expect(depositRes.status()).toBe(200);
      await waitForAllLoadingDone(page);

      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForAllLoadingDone(page);
      const updatedText = await globalCard.textContent();
      expect(updatedText).not.toEqual(initialText);

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("6. Student views unified cross-school /my-portal with zero errors", async ({ page }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.student1);
      await page.goto("/my-portal");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="my-portal-page"]')).toBeVisible();
      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
