import { expect, test } from "@playwright/test";
import {
  ACTORS,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  setLocaleAndTheme,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

test.describe("06 - Student and Parent portals", () => {
  test("Student 1 (Niro Complex): dashboard, portals, settings validation, EN/AR + Light/Dark, and RBAC guard", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.student1);
      await expect(page).toHaveURL(/\/dashboard/);

      // Dashboard should render ProgramCalendar + user profile overview without stuck loaders
      await expect(page.locator(".fc")).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(/Lina Bouzid/i).first()).toBeVisible();
      await assertNoVisualOverflow(page);

      // Mobile 390px responsiveness check on Dashboard
      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);
      await page.setViewportSize({ width: 1440, height: 900 });

      // Visit student portals
      for (const path of ["/my-checkouts", "/my-exams", "/my-receipts", "/news", "/inbox", "/profile"]) {
        await page.goto(path);
        await waitForAllLoadingDone(page);
        await assertNoVisualOverflow(page);
      }

      // Check EN LTR Light & AR RTL Dark on /my-checkouts
      await page.goto("/my-checkouts");
      await waitForAllLoadingDone(page);
      await page.evaluate(() => window.localStorage.setItem("lang", "en"));
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);

      await page.evaluate(() => window.localStorage.setItem("lang", "ar"));
      await setLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);

      // Restore EN Light before form checks
      await page.evaluate(() => window.localStorage.setItem("lang", "en"));
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });

      // Visit /settings and verify password validation (non-destructive)
      await page.goto("/settings");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await page.locator("#old_password").fill("demo1234");
      await page.locator("#password").fill("newpass123");
      await page.locator("#password_confirmation").fill("mismatch456");

      const passwordSubmit = page.locator("form").nth(1).locator('button[type="submit"]');
      await passwordSubmit.click();
      await expect(
        page.locator("p[role='alert']").filter({ hasText: "Passwords do not match" })
      ).toBeVisible();

      // Negative RBAC guard: visiting /saas/schools must not crash or leak other tenants
      await page.goto("/saas/schools");
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/Atlas STEM/i)).toHaveCount(0);
      await assertNoVisualOverflow(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Student 2 (Atlas STEM): login via UI verifies Atlas school scoping (Maya Hamidi)", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.student2);
      await expect(page).toHaveURL(/\/dashboard/);

      await expect(page.getByText(/Atlas STEM Academy/i).first()).toBeVisible();
      await expect(page.getByText(/Maya Hamidi/i).first()).toBeVisible();
      await assertNoVisualOverflow(page);

      await page.goto("/my-checkouts");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Parent 1 (Niro Complex): children oversight, profile, inbox, and AR RTL Dark layout", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.parent1);
      await expect(page).toHaveURL(/\/dashboard/);
      await expect(page.getByText(/Mourad Bouzid/i).first()).toBeVisible();

      // Expand My Students accordion on dashboard/user section if present
      const expandBtn = page.getByRole("button", { name: /expand students/i });
      if (await expandBtn.isVisible().catch(() => false)) {
        await expandBtn.click();
        await waitForAllLoadingDone(page);
      }

      // Check children oversight (Lina / Yanis)
      await expect(page.getByText(/Lina|Yanis/i).first()).toBeVisible();
      await assertNoVisualOverflow(page);

      for (const path of ["/my-checkouts", "/profile", "/inbox"]) {
        await page.goto(path);
        await waitForAllLoadingDone(page);
        await assertNoVisualOverflow(page);
      }

      // AR RTL Dark check on /profile (desktop + mobile 390px)
      await page.goto("/profile");
      await waitForAllLoadingDone(page);
      await page.evaluate(() => window.localStorage.setItem("lang", "ar"));
      await setLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);

      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);
      await page.setViewportSize({ width: 1440, height: 900 });

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
