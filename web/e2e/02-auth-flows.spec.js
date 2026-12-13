import { expect, test } from "@playwright/test";
import {
  ACTORS,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  logoutViaUI,
  setLocaleAndTheme,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

test.describe("02 - Authentication flows", () => {
  test("login validates empty submit and handles 401 wrong password cleanly", async ({ page }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [401] });
    try {
      await page.goto("/login");
      await waitForAllLoadingDone(page);

      const submitBtn = page.locator('form button[type="submit"]');
      await submitBtn.click();

      await expect(page.locator("p[role='alert']").filter({ hasText: "Email is required" })).toBeVisible();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Password is required" })).toBeVisible();
      await expect(page.locator('[role="alert"]').first()).toBeVisible();

      const emailInput = page.locator("#login-email");
      const passwordInput = page.locator("#login-password");
      await emailInput.fill(ACTORS.student1.email);
      await passwordInput.fill("wrong-password-123");
      await expect(emailInput).toHaveValue(ACTORS.student1.email);
      await expect(passwordInput).toHaveValue("wrong-password-123");

      await submitAndAwaitResponse(page, {
        button: submitBtn,
        urlPattern: "/api/login",
        method: "POST",
        expectedStatus: 401,
      });

      await expect(page.locator('[role="alert"]').first()).toBeVisible();
      await expect(submitBtn).toBeEnabled();
      await expect(submitBtn).not.toHaveAttribute("aria-busy", "true");

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("register validates step 1 & step 2 across EN LTR Light and AR RTL Dark", async ({ page }) => {
    const diag = attachDiagnostics(page);
    try {
      await page.goto("/register");
      await waitForAllLoadingDone(page);

      // EN LTR Light desktop + mobile check
      await page.evaluate(() => window.localStorage.setItem("lang", "en"));
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);

      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);
      await page.setViewportSize({ width: 1440, height: 900 });

      // Step 1 empty validation
      const continueBtn = page.getByRole("button", { name: /continue to credentials/i });
      await continueBtn.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Select your academic level" })).toBeVisible();
      await expect(page.locator("p[role='alert']").filter({ hasText: "First name is required" })).toBeVisible();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Last name is required" })).toBeVisible();
      await expect(page.locator("#reg-firstname")).toBeVisible();

      // Switch to AR RTL Dark and verify layout + no overflow
      await page.evaluate(() => window.localStorage.setItem("lang", "ar"));
      await setLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);
      await page.setViewportSize({ width: 1440, height: 900 });

      // Switch back to EN Light for deterministic form fill assertions
      await page.evaluate(() => window.localStorage.setItem("lang", "en"));
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });

      // Select academic level from SelectOption dropdown
      const levelDropdownBtn = page.getByRole("button", { name: /select level/i });
      await expect(levelDropdownBtn).toBeVisible();
      await levelDropdownBtn.click();
      const firstLevelOption = page.locator("div.overflow-y-auto button[type='button']").first();
      await expect(firstLevelOption).toBeVisible({ timeout: 10_000 });
      await firstLevelOption.click();

      await page.locator("#reg-firstname").fill("Test");
      await page.locator("#reg-lastname").fill("Student");
      await page.locator("#reg-phone").fill("0550123456");
      await page.locator("#reg-gender").selectOption("male");
      await page.locator("#reg-birthdate").fill("2006-05-15");
      await page.locator("#reg-birthplace").fill("Algiers");
      await page.locator("#reg-address").fill("Hydra, Algiers");

      await expect(page.locator("#reg-firstname")).toHaveValue("Test");
      await expect(page.locator("#reg-phone")).toHaveValue("0550123456");

      await page.getByRole("button", { name: /continue to credentials/i }).click();

      // Now on Step 2
      await expect(page.locator("#reg-email")).toBeVisible();
      await expect(page.locator("#reg-password")).toBeVisible();
      await expect(page.locator("#reg-password-confirm")).toBeVisible();

      // Step 2 empty submit validation
      const registerBtn = page.locator('form button[type="submit"]');
      await registerBtn.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Email is required" })).toBeVisible();

      if (!IS_PROD_SAFE) {
        await page.locator("#reg-email").fill("e2e.mismatch@niro.test");
        await page.locator("#reg-password").fill("secret123");
        await page.locator("#reg-password-confirm").fill("different123");
        await registerBtn.click();
        await expect(
          page.locator("p[role='alert']").filter({ hasText: "Passwords do not match" })
        ).toBeVisible();
      }

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("forgot, reset, verify, and resend auth routes render in EN/AR & Light/Dark with client validation", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      const routes = [
        { path: "/forgot.password", hasCodeInput: false, errorText: "Email is required" },
        { path: "/reset.password", hasCodeInput: true, errorText: "Verification code is required" },
        { path: "/email.verify", hasCodeInput: true, errorText: "Email is required" },
        { path: "/email.resent.code", hasCodeInput: false, errorText: "Email is required" },
      ];

      for (const route of routes) {
        await page.goto(route.path);
        await waitForAllLoadingDone(page);

        // EN LTR Light check
        await page.evaluate(() => window.localStorage.setItem("lang", "en"));
        await setLocaleAndTheme(page, { lang: "en", theme: "light" });
        await assertNoVisualOverflow(page);

        // Client validation on empty submit
        await page.locator('form button[type="submit"]').click();
        await expect(page.locator("p[role='alert']").filter({ hasText: route.errorText })).toBeVisible();

        // AR RTL Dark check (desktop + mobile 390px)
        await page.evaluate(() => window.localStorage.setItem("lang", "ar"));
        await setLocaleAndTheme(page, { lang: "ar", theme: "dark" });
        await assertNoVisualOverflow(page);

        if (route.hasCodeInput) {
          const codeWrapper = page.locator('[dir="ltr"]').filter({
            has: page.locator('input[data-slot="otp-digit"]'),
          });
          await expect(codeWrapper.first()).toBeVisible();
          const digits = codeWrapper.first().locator('input[data-slot="otp-digit"]');
          await expect(digits).toHaveCount(6);
          await digits.nth(0).fill("4");
          await expect(digits.nth(1)).toBeFocused();
        }

        await page.setViewportSize({ width: 390, height: 844 });
        await assertNoVisualOverflow(page);
        await page.setViewportSize({ width: 1440, height: 900 });
      }

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("full UI login redirects to /dashboard and logout clears session so /profile redirects to /login", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.parent1);
      await expect(page).toHaveURL(/\/dashboard/);

      await logoutViaUI(page);
      await expect(page).toHaveURL(/\/login/);

      const token = await page.evaluate(() => window.localStorage.getItem("token"));
      expect(token).toBeNull();

      // Navigating to /profile when logged out must redirect cleanly to /login without 401 modal
      await page.goto("/profile");
      await page.waitForURL((url) => url.pathname === "/login", { timeout: 15_000 });
      await waitForAllLoadingDone(page);
      await expect(page.locator("#login-email")).toBeVisible();

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
