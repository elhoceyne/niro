import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import {
  ACTORS,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  setLocaleAndTheme,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_DIR = path.resolve(__dirname, "../../backend");

function fetchUserVerificationCode(email) {
  const safeEmail = String(email).replace(/[^a-zA-Z0-9@._+-]/g, "");
  const php = `echo App\\Models\\User::where('email', '${safeEmail}')->value('code');`;
  const out = execFileSync("php", ["artisan", "tinker", `--execute=${php}`], {
    cwd: BACKEND_DIR,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const lines = out
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.at(-1) || "";
}

function deleteSyntheticUsersByEmails(emails) {
  if (IS_PROD_SAFE || !Array.isArray(emails) || emails.length === 0) return;
  const sanitized = emails
    .map((e) => String(e || "").replace(/[^a-zA-Z0-9@._+-]/g, ""))
    .filter(Boolean);
  if (sanitized.length === 0) return;

  const emailList = sanitized.map((e) => `'${e}'`).join(",");
  const php = [
    `$users = App\\Models\\User::withTrashed()->whereIn('email', [${emailList}])->get();`,
    `foreach ($users as $u) {`,
    `  $u->phone_numbers()->delete();`,
    `  $u->activities()->delete();`,
    `  $u->tokens()->delete();`,
    `  $u->schools()->detach();`,
    `  if ($u->profile_picture) { $u->profile_picture()->delete(); }`,
    `  App\\Models\\Student::where('user_id', $u->id)->delete();`,
    `  App\\Models\\Supervisor::where('user_id', $u->id)->delete();`,
    `  $u->forceDelete();`,
    `}`,
  ].join(" ");

  execFileSync("php", ["artisan", "tinker", `--execute=${php}`], {
    cwd: BACKEND_DIR,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function pasteIntoOtp(locator, text) {
  await locator.evaluate((el, value) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", value);
    const ev = new ClipboardEvent("paste", {
      bubbles: true,
      cancelable: true,
      clipboardData: dt,
    });
    el.dispatchEvent(ev);
  }, text);
}

async function submitNavigatingForm(page, { button, urlPattern, expectedStatus = 200 }) {
  const matcher =
    typeof urlPattern === "string"
      ? (res) => res.url().includes(urlPattern) && res.request().method() === "POST"
      : (res) => urlPattern.test(res.url()) && res.request().method() === "POST";
  const resPromise = page.waitForResponse(matcher, { timeout: 25_000 });
  await button.click();
  const res = await resPromise;
  expect(res.status()).toBe(expectedStatus);
  return res;
}

test.describe.serial("20 - Slice B: Authentication, Password Reset & Email Verification Lifecycle", () => {
  test("Login (/login and /login/:annex): chrome, locale/RTL, theme, :annex tabs, validation, error states, Google button, and token guard", async ({
    page,
    context,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [401, 403, 422] });
    try {
      await page.goto("/login");
      await waitForAllLoadingDone(page);
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);

      // 1. AuthLayout header controls: Home link, Translate dropdown (EN/FR/AR), ThemeSwitcher
      const homeLink = page.locator('[data-label="auth-home-link"]');
      await expect(homeLink).toBeVisible();
      await expect(homeLink).toHaveAttribute("href", "/");

      // ThemeSwitcher toggles light <-> dark
      const darkBtn = page.locator('button[aria-label="Dark"]');
      await expect(darkBtn).toBeVisible();
      await darkBtn.click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

      const lightBtn = page.locator('button[aria-label="Light"]');
      await expect(lightBtn).toBeVisible();
      await lightBtn.click();
      await expect(page.locator("html")).not.toHaveClass(/dark/);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

      // Translate language dropdown toggles EN -> FR -> AR (RTL) -> EN
      const langBtn = page.locator('button[aria-label="Language"]');
      await langBtn.click();
      const langMenu = page.locator('[role="menu"]');
      await expect(langMenu).toBeVisible();
      await langMenu.getByRole("menuitemradio", { name: /Français/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "fr");
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

      await page.locator('button[aria-label="Langue"]').click();
      await page.locator('[role="menu"]').getByRole("menuitemradio", { name: /العربية/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "ar");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await assertNoVisualOverflow(page);

      await page.locator('button[aria-label="اللغة"]').click();
      await page.locator('[role="menu"]').getByRole("menuitemradio", { name: /English/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

      // Mobile viewport: mobile NiroLogo link is visible in header without overflow
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.locator('header a[href="/"]').nth(1)).toBeVisible();
      await assertNoVisualOverflow(page);
      await page.setViewportSize({ width: 1440, height: 900 });

      // 2. Sidebar, bottom links, FooterSmallDark, and non-annex links
      await expect(page.locator('aside a[href="/contact"]')).toBeVisible();
      await expect(page.locator('[data-label="auth-footer-plans"]')).toHaveAttribute("href", "/#niro-plans");
      await expect(page.locator('[data-label="auth-footer-about"]')).toHaveAttribute("href", "/about");
      await expect(page.locator('[data-label="auth-footer-enroll"]')).toHaveAttribute("href", "/#niro-contact");

      const footer = page.locator("footer");
      await expect(footer.locator('a[href="/"]')).toHaveCount(2);
      await expect(footer.locator('a[href="/about"]')).toBeVisible();
      await expect(footer.locator('a[href="/#niro-plans"]')).toBeVisible();
      await expect(footer.locator('a[href="/#niro-proof"]')).toBeVisible();
      await expect(footer.locator('a[href="/contact"]')).toBeVisible();

      await expect(page.locator('[data-label="login-request-school"]')).toHaveAttribute("href", "/#niro-contact");
      await expect(page.locator('[data-label="login-portal-register"]')).toHaveAttribute("href", "/register");

      // Navigate via Home link -> '/' and return
      await homeLink.click();
      await expect(page).toHaveURL(/\/$/);
      await waitForAllLoadingDone(page);

      // 3. :annex param (/login/academy)
      await page.goto("/login/academy");
      await waitForAllLoadingDone(page);
      await expect(page.locator("aside")).toContainText("School Portal — Academy");
      const loginTab = page.locator('[data-label="auth-tab-login"]');
      const registerTab = page.locator('[data-label="auth-tab-register"]');
      await expect(loginTab).toHaveAttribute("aria-current", "page");
      await expect(loginTab).toHaveAttribute("href", "/login/academy");
      await expect(registerTab).toHaveAttribute("href", "/register/academy");
      await expect(page.locator('[data-label="login-request-school"]')).toHaveCount(0);
      await expect(page.locator('[data-label="login-portal-register"]')).toHaveCount(0);

      await registerTab.click();
      await expect(page).toHaveURL(/\/register\/academy$/);
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="auth-tab-login"]').click();
      await expect(page).toHaveURL(/\/login\/academy$/);
      await waitForAllLoadingDone(page);

      // 4. Form inputs, Show/Hide password, client Zod validation & error clearing
      await page.goto("/login");
      await waitForAllLoadingDone(page);

      const emailInput = page.locator("#login-email");
      const passwordInput = page.locator("#login-password");
      const togglePasswordBtn = page.locator('[data-label="login-toggle-password"]');
      const submitBtn = page.locator('[data-label="login-submit"]');

      await submitBtn.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Email is required" })).toBeVisible();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Password is required" })).toBeVisible();

      // Typing clears field error
      await emailInput.fill("invalid-email");
      await expect(page.locator("p[role='alert']").filter({ hasText: "Email is required" })).toHaveCount(0);
      await passwordInput.fill("demo1234");
      await submitBtn.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Enter a valid email address" })).toBeVisible();

      // Password visibility toggle updates type & aria-pressed
      await expect(passwordInput).toHaveAttribute("type", "password");
      await expect(togglePasswordBtn).toHaveAttribute("aria-pressed", "false");
      await togglePasswordBtn.click();
      await expect(passwordInput).toHaveAttribute("type", "text");
      await expect(togglePasswordBtn).toHaveAttribute("aria-pressed", "true");
      await togglePasswordBtn.click();
      await expect(passwordInput).toHaveAttribute("type", "password");
      await expect(togglePasswordBtn).toHaveAttribute("aria-pressed", "false");

      // 5. Real POST /api/login 401 -> FormErrorBanner + error toast
      await emailInput.fill(ACTORS.student1.email);
      await passwordInput.fill("wrong-password-e2e");
      await submitAndAwaitResponse(page, {
        button: submitBtn,
        urlPattern: "/api/login",
        method: "POST",
        expectedStatus: 401,
      });
      await expect(page.locator('form div[role="alert"]')).toContainText(/Invalid credentials/i);
      await expect(page.locator('[data-label="niro-toast"][data-toast-type="error"]').first()).toBeVisible();
      await expect(submitBtn).toBeEnabled();

      // 6. Simulated 422 field error mapping & 403 school-status error banner
      await page.route("**/api/login", async (route) => {
        await route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify({
            message: "Validation failed.",
            errors: { email: ["The email must be a valid school email."] },
          }),
        });
      });
      await submitAndAwaitResponse(page, {
        button: submitBtn,
        urlPattern: "/api/login",
        method: "POST",
        expectedStatus: 422,
      });
      await expect(page.locator("p[role='alert']").filter({ hasText: "The email must be a valid school email." })).toBeVisible();
      await page.unroute("**/api/login");

      await page.route("**/api/login", async (route) => {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            message: "Your school registration is pending Super Admin validation.",
            school_status: "pending",
          }),
        });
      });
      const login403Promise = page.waitForResponse(
        (res) => res.url().includes("/api/login") && res.request().method() === "POST"
      );
      await submitBtn.click();
      const login403Res = await login403Promise;
      expect(login403Res.status()).toBe(403);
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await page.locator('[data-label="niro-alert-confirm"]').click();
      await waitForAllLoadingDone(page);
      await expect(page.locator('form div[role="alert"]')).toContainText(/pending Super Admin validation/i);
      await page.unroute("**/api/login");

      // 7. GoogleSignInButton: pending disabled state while popup open + popup close cancellation + popup-blocked error
      // Reload /login so previous serverError state from 403 test does not shadow googleError in bannerError
      await page.goto("/login");
      await waitForAllLoadingDone(page);
      const googleBtn = page.locator('[data-label="auth-google-signin"]');
      const freshSubmitBtn = page.locator('[data-label="login-submit"]');
      await expect(googleBtn).toBeVisible();

      await context.route("**/__/auth/handler**", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "text/html",
          body: "<html><body><p>Mock Firebase Auth Popup</p></body></html>",
        });
      });

      const popupPromise = page.waitForEvent("popup", { timeout: 8_000 }).catch(() => null);
      await googleBtn.click();
      const popup = await popupPromise;
      if (popup) {
        await expect(googleBtn).toBeDisabled();
        await expect(freshSubmitBtn).toBeDisabled();
        await popup.close();
      }
      await expect(googleBtn).toBeEnabled({ timeout: 10_000 });
      await expect(freshSubmitBtn).toBeEnabled();
      await context.unroute("**/__/auth/handler**");

      // Popup blocked fallback displays error banner cleanly
      await page.evaluate(() => {
        window.__origOpen = window.open;
        window.open = () => null;
      });
      await googleBtn.click();
      await expect(page.locator('form div[role="alert"]')).toContainText(/Popup was blocked/i);
      await page.evaluate(() => {
        if (window.__origOpen) window.open = window.__origOpen;
      });

      // 8. Forgot password link navigation
      await page.locator('[data-label="login-forgot-password"]').click();
      await expect(page).toHaveURL(/\/forgot\.password$/);
      await waitForAllLoadingDone(page);

      // 9. Successful login (200) -> storage keys + /dashboard -> useVerifyTokenGuard redirects /login to /dashboard
      await loginViaUI(page, ACTORS.student1);
      await expect(page).toHaveURL(/\/dashboard/);

      const storedAuth = await page.evaluate(() => ({
        token: window.localStorage.getItem("token"),
        userId: window.localStorage.getItem("user_id"),
        role: window.localStorage.getItem("role"),
        accessTokenId: window.localStorage.getItem("access_token_id"),
        user: window.localStorage.getItem("user"),
      }));
      expect(storedAuth.token).toBeTruthy();
      expect(storedAuth.userId).toBeTruthy();
      expect(storedAuth.role).toBe("student");
      expect(storedAuth.accessTokenId).toBeTruthy();
      expect(storedAuth.user).toContain(ACTORS.student1.email);

      // Token guard with valid token redirects /login -> /dashboard
      const verifyOkPromise = page.waitForResponse(
        (res) => res.url().includes("/api/verify-token") && res.request().method() === "GET"
      );
      await page.goto("/login");
      const verifyOkRes = await verifyOkPromise;
      expect(verifyOkRes.status()).toBe(200);
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
      await waitForAllLoadingDone(page, 25_000);

      // 10. Logout (/logout) -> clears keys & redirects to /login
      const logoutReqPromise = page.waitForResponse(
        (res) => res.url().includes("/api/logout") && res.request().method() === "GET"
      );
      await page.goto("/logout");
      const logoutRes = await logoutReqPromise;
      expect(logoutRes.status()).toBe(200);
      await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
      await waitForAllLoadingDone(page);

      // Token guard with invalid token clears session storage and stays on /login
      await page.evaluate(() => {
        window.localStorage.setItem("token", "invalid-e2e-token-123");
        window.localStorage.setItem("role", "student");
        window.localStorage.setItem("user_id", "bad-id");
        window.localStorage.setItem("access_token_id", "bad-token-id");
      });
      const verifyFailPromise = page.waitForResponse(
        (res) => res.url().includes("/api/verify-token") && res.request().method() === "GET"
      );
      await page.goto("/login");
      const verifyFailRes = await verifyFailPromise;
      expect(verifyFailRes.status()).toBe(401);
      await waitForAllLoadingDone(page);
      await expect(page).toHaveURL(/\/login$/);
      const clearedAfterBadToken = await page.evaluate(() => ({
        token: window.localStorage.getItem("token"),
        role: window.localStorage.getItem("role"),
        userId: window.localStorage.getItem("user_id"),
        accessTokenId: window.localStorage.getItem("access_token_id"),
      }));
      expect(clearedAfterBadToken.token).toBeNull();
      expect(clearedAfterBadToken.role).toBeNull();
      expect(clearedAfterBadToken.userId).toBeNull();
      expect(clearedAfterBadToken.accessTokenId).toBeNull();

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("Register (/register, /register/:annex, ?school=): school portal banner, SelectOption search/pagination/clear/deselect, Step 1->2->1, and student registration", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [422] });
    const stamp = Date.now();
    const syntheticEmail = `e2e.reg.${stamp}@niro.test`;
    const createdEmails = [];

    try {
      // 1. Default /register without school or annex: tenant notice + Terms/Privacy links + role/level dropdown
      await page.goto("/register");
      await waitForAllLoadingDone(page);
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);

      await expect(
        page.getByRole("link", { name: /Want Niro for your school\? Request setup/i })
      ).toBeVisible();
      await expect(page.locator('a[href="/contact"]').filter({ hasText: /Terms of Service/i })).toBeVisible();
      await expect(page.locator('a[href="/contact"]').filter({ hasText: /Privacy Policy/i })).toBeVisible();
      await expect(page.locator('[data-label="register-step-1"]')).toHaveAttribute("aria-current", "step");

      // Role toggle: supervisor hides level SelectOption, student displays it
      const roleSelect = page.locator("#reg-role");
      const levelTrigger = page.locator('[data-label="reg-level-trigger"]');
      await expect(levelTrigger).toBeVisible();
      await roleSelect.selectOption("supervisor");
      await expect(levelTrigger).toBeHidden();
      await roleSelect.selectOption("student");
      await expect(levelTrigger).toBeVisible();

      // SelectOption: open listbox, search via GET /levels, clear search, pagination, escape, outside click, select & deselect
      await levelTrigger.click();
      const levelMenu = page.locator('[data-label="reg-level-menu"]');
      await expect(levelMenu).toBeVisible();

      const searchInput = page.locator('[data-label="reg-level-search"]');
      const searchResPromise = page.waitForResponse(
        (res) => res.url().includes("/api/levels") && res.url().includes("search=")
      );
      await searchInput.fill("1");
      await searchResPromise;

      const clearSearchBtn = levelMenu.locator('button[aria-label="Clear search"]');
      await expect(clearSearchBtn).toBeVisible();
      const clearResPromise = page.waitForResponse((res) => res.url().includes("/api/levels"));
      await clearSearchBtn.click();
      await clearResPromise;
      await expect(searchInput).toHaveValue("");

      // Pagination Next / Previous if multiple pages exist
      const nextPageBtn = levelMenu.locator('button[aria-label="Next page"]');
      const prevPageBtn = levelMenu.locator('button[aria-label="Previous page"]');
      if (await nextPageBtn.isEnabled()) {
        const page2Promise = page.waitForResponse(
          (res) => res.url().includes("/api/levels") && res.url().includes("page=2")
        );
        await nextPageBtn.click();
        await page2Promise;
        await expect(levelMenu).toContainText(/Page 2 \//);

        const page1Promise = page.waitForResponse(
          (res) => res.url().includes("/api/levels") && res.url().includes("page=1")
        );
        await prevPageBtn.click();
        await page1Promise;
        await expect(levelMenu).toContainText(/Page 1 \//);
      }

      // Escape closes listbox
      await page.keyboard.press("Escape");
      await expect(levelMenu).toBeHidden();

      // Outside click closes listbox
      await levelTrigger.click();
      await expect(levelMenu).toBeVisible();
      await page.locator("h1").click();
      await expect(levelMenu).toBeHidden();

      // Select option -> updates trigger -> click selected option again -> deselects
      await levelTrigger.click();
      const firstLevelOpt = levelMenu.locator('button[role="option"]').first();
      await expect(firstLevelOpt).toBeVisible();
      const chosenLevelLabel = (await firstLevelOpt.innerText()).trim();
      await firstLevelOpt.click();
      await expect(levelMenu).toBeHidden();
      await expect(levelTrigger).toContainText(chosenLevelLabel);

      await levelTrigger.click();
      const selectedOpt = levelMenu.locator('button[role="option"][aria-selected="true"]');
      await expect(selectedOpt).toBeVisible();
      await selectedOpt.click();
      await expect(levelTrigger).toContainText("Select level...");
      await page.keyboard.press("Escape");

      // 2. :annex param (/register/academy)
      await page.goto("/register/academy");
      await waitForAllLoadingDone(page);
      await expect(page.locator("aside")).toContainText("School Portal — Academy");
      await expect(page.locator('[data-label="auth-tab-register"]')).toHaveAttribute("aria-current", "page");
      await expect(page.locator('[data-label="auth-tab-login"]')).toHaveAttribute("href", "/login/academy");

      // 3. ?school=niro-complex&role=supervisor -> School portal banner + Back to school portal link
      const schoolInfoPromise = page.waitForResponse(
        (res) => res.url().includes("/api/public/schools/niro-complex") && res.request().method() === "GET"
      );
      await page.goto("/register?school=niro-complex&role=supervisor");
      const schoolRes = await schoolInfoPromise;
      expect(schoolRes.status()).toBe(200);
      await waitForAllLoadingDone(page);

      const schoolJson = await schoolRes.json();
      const portalBanner = page.locator('[data-label="School portal registration banner"]');
      await expect(portalBanner).toBeVisible();
      await expect(portalBanner).toContainText(schoolJson?.name || "Niro");
      await expect(portalBanner).toContainText(/Parent account linked directly to this school portal/i);
      await expect(page.locator("#reg-role")).toHaveValue("supervisor");

      await page.locator("#reg-role").selectOption("student");
      await expect(portalBanner).toContainText(/Student account linked directly to this school portal/i);

      const backToPortal = page.locator('[data-label="Back to school portal"]');
      await expect(backToPortal).toHaveAttribute("href", "/s/niro-complex");
      await backToPortal.click();
      await expect(page).toHaveURL(/\/s\/niro-complex/);
      await waitForAllLoadingDone(page);

      // 4. Full Step 1 & Step 2 form flow on /register?school=niro-complex
      await page.goto("/register?school=niro-complex");
      await waitForAllLoadingDone(page);

      // Step 1 validation on empty Continue
      await page.locator('[data-label="register-continue"]').click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Select your academic level" })).toBeVisible();
      await expect(page.locator("p[role='alert']").filter({ hasText: "First name is required" })).toBeVisible();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Last name is required" })).toBeVisible();

      // Fill Step 1
      await page.locator('[data-label="reg-level-trigger"]').click();
      await page.locator('[data-label="reg-level-menu"] button[role="option"]').first().click();
      await page.locator("#reg-firstname").fill("Nora");
      await page.locator("#reg-lastname").fill("Benali");
      await page.locator("#reg-phone").fill("0555123456");
      await page.locator("#reg-gender").selectOption("female");
      await page.locator("#reg-birthdate").fill("2007-04-12");
      await page.locator("#reg-birthplace").fill("Oran");
      await page.locator("#reg-address").fill("Hai Essabah, Oran");

      // Click Continue to credentials -> advances to Step 2
      await page.locator('[data-label="register-continue"]').click();
      await expect(page.locator("#reg-email")).toBeVisible();
      await expect(page.locator("form")).toContainText("Nora Benali");

      // Step 2 Edit & Back & Step 1 indicator all preserve Step 1 values
      await page.locator('[data-label="register-edit-step1"]').click();
      await expect(page.locator("#reg-firstname")).toHaveValue("Nora");
      await expect(page.locator("#reg-address")).toHaveValue("Hai Essabah, Oran");
      await page.locator('[data-label="register-continue"]').click();

      await page.locator('[data-label="register-back"]').click();
      await expect(page.locator("#reg-lastname")).toHaveValue("Benali");
      await page.locator('[data-label="register-continue"]').click();

      await page.locator('[data-label="register-step-1"]').click();
      await expect(page.locator("#reg-birthplace")).toHaveValue("Oran");
      await page.locator('[data-label="register-continue"]').click();

      // Step 2 Show/Hide password toggles BOTH password & confirmation fields
      const regPass = page.locator("#reg-password");
      const regPassConfirm = page.locator("#reg-password-confirm");
      const regTogglePass = page.locator('[data-label="reg-toggle-password"]');
      await expect(regPass).toHaveAttribute("type", "password");
      await expect(regPassConfirm).toHaveAttribute("type", "password");
      await regTogglePass.click();
      await expect(regPass).toHaveAttribute("type", "text");
      await expect(regPassConfirm).toHaveAttribute("type", "text");
      await expect(regTogglePass).toHaveAttribute("aria-pressed", "true");
      await regTogglePass.click();
      await expect(regPass).toHaveAttribute("type", "password");
      await expect(regPassConfirm).toHaveAttribute("type", "password");

      // Step 2 client validation (empty & password mismatch)
      const regSubmit = page.locator('[data-label="register-submit"]');
      await regSubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Email is required" })).toBeVisible();

      await page.locator("#reg-email").fill(syntheticEmail);
      await regPass.fill("Pass1234!");
      await regPassConfirm.fill("Mismatch123!");
      await regSubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Passwords do not match" })).toBeVisible();

      // Step 2 server Step-1 error banner ("Review Step 1")
      await regPassConfirm.fill("Pass1234!");
      await page.route("**/api/register", async (route) => {
        await route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify({
            message: "Validation failed.",
            errors: { phone_numbers: ["Enter a valid Algerian phone number."] },
          }),
        });
      });
      await submitAndAwaitResponse(page, {
        button: regSubmit,
        urlPattern: "/api/register",
        method: "POST",
        expectedStatus: 422,
      });
      await expect(page.locator("text=Some details in Step 1 need attention.")).toBeVisible();
      await page.getByRole("button", { name: "Review Step 1" }).click();
      await expect(page.locator("#reg-phone")).toBeVisible();
      await expect(
        page.locator("p[role='alert']").filter({ hasText: "Enter a valid Algerian phone number." })
      ).toBeVisible();
      await page.unroute("**/api/register");

      if (!IS_PROD_SAFE) {
        // Real registration against backend (verify X-School-Slug header & 200 -> /login + toast)
        await page.locator('[data-label="register-continue"]').click();
        createdEmails.push(syntheticEmail);

        const regReqPromise = page.waitForRequest(
          (req) => req.url().includes("/api/register") && req.method() === "POST"
        );
        const regRes = await submitNavigatingForm(page, {
          button: regSubmit,
          urlPattern: "/api/register",
          expectedStatus: 200,
        });
        const regReq = await regReqPromise;
        expect(regReq.headers()["x-school-slug"]).toBe("niro-complex");
        expect(regRes.status()).toBe(200);

        await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
        await expect(
          page.locator('[data-label="niro-toast"][data-toast-type="success"]').filter({
            hasText: /Registration successful/i,
          })
        ).toBeVisible();
        await waitForAllLoadingDone(page);

        // Duplicate email 422 inline fieldError
        await page.goto("/register?school=niro-complex");
        await waitForAllLoadingDone(page);
        await page.locator('[data-label="reg-level-trigger"]').click();
        await page.locator('[data-label="reg-level-menu"] button[role="option"]').first().click();
        await page.locator("#reg-firstname").fill("Nora");
        await page.locator("#reg-lastname").fill("Dup");
        await page.locator("#reg-phone").fill("0555123457");
        await page.locator("#reg-birthdate").fill("2007-04-12");
        await page.locator("#reg-birthplace").fill("Oran");
        await page.locator('[data-label="register-continue"]').click();

        await page.locator("#reg-email").fill(syntheticEmail);
        await page.locator("#reg-password").fill("Pass1234!");
        await page.locator("#reg-password-confirm").fill("Pass1234!");
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="register-submit"]'),
          urlPattern: "/api/register",
          method: "POST",
          expectedStatus: 422,
        });
        await expect(page.locator("p[role='alert']").filter({ hasText: /already been taken/i })).toBeVisible();
      }

      diag.assertClean();
    } finally {
      deleteSyntheticUsersByEmails(createdEmails);
      diag.dispose();
    }
  });

  test("Forgot Password, Reset Password, Resend Verification, Email Verification & Logout full E2E lifecycle", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [401, 404, 422] });
    const stamp = Date.now();
    const syntheticEmail = `e2e.lifecycle.${stamp}@niro.test`;
    const createdEmails = [];

    try {
      // 1. /forgot.password: Zod validation, 404 unknown email, and footer links
      await page.goto("/forgot.password");
      await waitForAllLoadingDone(page);
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);

      const forgotSubmit = page.locator('[data-label="forgot-submit"]');
      await forgotSubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Email is required" })).toBeVisible();

      await page.locator("#forgot-email").fill("bad-email");
      await forgotSubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Enter a valid email address" })).toBeVisible();

      await page.locator("#forgot-email").fill(`missing.${stamp}@niro.test`);
      await submitAndAwaitResponse(page, {
        button: forgotSubmit,
        urlPattern: "/api/password/forgot",
        method: "POST",
        expectedStatus: 404,
      });
      await expect(page.locator('form div[role="alert"]')).toContainText(/User not found/i);

      await expect(page.locator('[data-label="auth-back-to-login"]')).toHaveAttribute("href", "/login");
      await expect(page.locator('[data-label="auth-go-contact"]')).toHaveAttribute("href", "/contact");
      await page.locator('[data-label="auth-go-reset-password"]').click();
      await expect(page).toHaveURL(/\/reset\.password$/);
      await waitForAllLoadingDone(page);

      // 2. /reset.password: 6-slot OtpCodeInput interactions, validation, password toggle, footer links
      await assertNoVisualOverflow(page);
      const resetDigits = page.locator('[data-label="reset-code"] input[data-slot="otp-digit"]');
      await expect(resetDigits).toHaveCount(6);

      // Empty submit triggers required validation error
      const resetSubmit = page.locator('[data-label="reset-submit"]');
      await resetSubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Verification code is required" })).toBeVisible();

      // Typing advances focus; ArrowLeft/ArrowRight & Backspace navigate slots
      await resetDigits.nth(0).fill("A");
      await expect(resetDigits.nth(1)).toBeFocused();
      await resetDigits.nth(1).press("Backspace");
      await expect(resetDigits.nth(0)).toBeFocused();
      await resetDigits.nth(0).press("ArrowRight");
      await expect(resetDigits.nth(1)).toBeFocused();
      await resetDigits.nth(1).press("ArrowLeft");
      await expect(resetDigits.nth(0)).toBeFocused();

      // Submitting < 6 chars triggers 6-digit validation error
      await resetDigits.nth(0).fill("A");
      await resetDigits.nth(1).fill("B");
      await resetSubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Enter the 6-digit code" })).toBeVisible();

      // Paste fills all 6 slots
      await pasteIntoOtp(resetDigits.nth(0), "Z9Y8X7");
      for (const [idx, ch] of ["Z", "9", "Y", "8", "X", "7"].entries()) {
        await expect(resetDigits.nth(idx)).toHaveValue(ch);
      }

      // Toggle password visibility on /reset.password
      const resetPass = page.locator("#reset-password");
      const resetPassConfirm = page.locator("#reset-password-confirm");
      const resetToggle = page.locator('[data-label="reset-toggle-password"]');
      await resetToggle.click();
      await expect(resetPass).toHaveAttribute("type", "text");
      await expect(resetPassConfirm).toHaveAttribute("type", "text");
      await resetToggle.click();

      // Password mismatch client validation
      await page.locator("#reset-email").fill(ACTORS.student1.email);
      await resetPass.fill("NewSecret123!");
      await resetPassConfirm.fill("WrongConfirm123!");
      await resetSubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Passwords do not match" })).toBeVisible();

      // Wrong code server 422 on /reset.password
      await resetPassConfirm.fill("NewSecret123!");
      await submitAndAwaitResponse(page, {
        button: resetSubmit,
        urlPattern: "/api/password/reset",
        method: "POST",
        expectedStatus: 422,
      });
      await expect(page.locator('form div[role="alert"]')).toBeVisible();

      await expect(page.locator('[data-label="auth-back-to-login"]')).toHaveAttribute("href", "/login");
      await expect(page.locator('[data-label="auth-go-forgot-password"]')).toHaveAttribute("href", "/forgot.password");
      await expect(page.locator('[data-label="auth-go-contact"]')).toHaveAttribute("href", "/contact");

      // 3. /email.resent.code: Zod validation, 404 unknown email, footer links
      await page.goto("/email.resent.code");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const resendSubmit = page.locator('[data-label="resend-submit"]');
      await resendSubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Email is required" })).toBeVisible();

      await page.locator("#resend-email").fill(`missing.${stamp}@niro.test`);
      await submitAndAwaitResponse(page, {
        button: resendSubmit,
        urlPattern: "/api/email/resent/code",
        method: "POST",
        expectedStatus: 404,
      });
      await expect(page.locator('form div[role="alert"]')).toContainText(/User not found/i);

      await expect(page.locator('[data-label="auth-back-to-login"]')).toHaveAttribute("href", "/login");
      await page.locator('[data-label="auth-go-verify-email"]').click();
      await expect(page).toHaveURL(/\/email\.verify$/);
      await waitForAllLoadingDone(page);

      // 4. /email.verify: Zod validation, OtpCodeInput paste & 6-digit validation, 422 wrong code, footer links
      await assertNoVisualOverflow(page);
      const verifyDigits = page.locator('[data-label="verify-code"] input[data-slot="otp-digit"]');
      await expect(verifyDigits).toHaveCount(6);

      const verifySubmit = page.locator('[data-label="verify-submit"]');
      await verifySubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Email is required" })).toBeVisible();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Verification code is required" })).toBeVisible();

      await expect(page.locator('[data-label="auth-back-to-login"]')).toHaveAttribute("href", "/login");
      await expect(page.locator('[data-label="auth-go-resend-code"]')).toHaveAttribute("href", "/email.resent.code");

      await page.locator("#verify-email").fill(`missing.${stamp}@niro.test`);
      await verifyDigits.nth(0).fill("1");
      await expect(verifyDigits.nth(1)).toBeFocused();
      await verifySubmit.click();
      await expect(page.locator("p[role='alert']").filter({ hasText: "Enter the 6-digit code" })).toBeVisible();

      await pasteIntoOtp(verifyDigits.nth(0), "BAD999");
      await submitAndAwaitResponse(page, {
        button: verifySubmit,
        urlPattern: "/api/email/verify",
        method: "POST",
        expectedStatus: 404,
      });
      await expect(page.locator('form div[role="alert"]')).toContainText(/User not found/i);

      // 5. Full E2E mutation lifecycle when !IS_PROD_SAFE:
      // Register synthetic user -> Resend code -> Verify email -> Forgot password -> Reset password -> Login -> Logout
      if (!IS_PROD_SAFE) {
        await page.goto("/register?school=niro-complex");
        await waitForAllLoadingDone(page);
        await page.locator('[data-label="reg-level-trigger"]').click();
        await page.locator('[data-label="reg-level-menu"] button[role="option"]').first().click();
        await page.locator("#reg-firstname").fill("Lifecycle");
        await page.locator("#reg-lastname").fill("Tester");
        await page.locator("#reg-phone").fill("0555987654");
        await page.locator("#reg-birthdate").fill("2005-03-20");
        await page.locator("#reg-birthplace").fill("Blida");
        await page.locator('[data-label="register-continue"]').click();

        await page.locator("#reg-email").fill(syntheticEmail);
        await page.locator("#reg-password").fill("InitialPass123!");
        await page.locator("#reg-password-confirm").fill("InitialPass123!");
        createdEmails.push(syntheticEmail);

        await submitNavigatingForm(page, {
          button: page.locator('[data-label="register-submit"]'),
          urlPattern: "/api/register",
          expectedStatus: 200,
        });
        await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
        await waitForAllLoadingDone(page);

        // Resend verification code
        await page.goto("/email.resent.code");
        await waitForAllLoadingDone(page);
        await page.locator("#resend-email").fill(syntheticEmail);
        await submitNavigatingForm(page, {
          button: page.locator('[data-label="resend-submit"]'),
          urlPattern: "/api/email/resent/code",
          expectedStatus: 200,
        });
        await expect(page).toHaveURL(/\/email\.verify$/, { timeout: 15_000 });
        await expect(
          page.locator('[data-label="niro-toast"][data-toast-type="success"]').filter({
            hasText: /Verification code resent/i,
          })
        ).toBeVisible();
        await waitForAllLoadingDone(page);

        // Wrong code on unverified synthetic user returns 422 inline/banner error
        await page.locator("#verify-email").fill(syntheticEmail);
        await pasteIntoOtp(
          page.locator('[data-label="verify-code"] input[data-slot="otp-digit"]').nth(0),
          "BAD999"
        );
        await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="verify-submit"]'),
          urlPattern: "/api/email/verify",
          method: "POST",
          expectedStatus: 422,
        });
        await expect(page.locator('form div[role="alert"]')).toContainText(/Invalid verification code/i);

        // Verify email using real DB verification code
        const verifyCode = fetchUserVerificationCode(syntheticEmail);
        expect(verifyCode).toHaveLength(6);
        await pasteIntoOtp(
          page.locator('[data-label="verify-code"] input[data-slot="otp-digit"]').nth(0),
          verifyCode
        );
        await submitNavigatingForm(page, {
          button: page.locator('[data-label="verify-submit"]'),
          urlPattern: "/api/email/verify",
          expectedStatus: 200,
        });
        await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
        await expect(
          page.locator('[data-label="niro-toast"][data-toast-type="success"]').filter({
            hasText: /Email verified successfully/i,
          })
        ).toBeVisible();
        await waitForAllLoadingDone(page);

        // Forgot password -> Reset password
        await page.locator('[data-label="login-forgot-password"]').click();
        await expect(page).toHaveURL(/\/forgot\.password$/);
        await page.locator("#forgot-email").fill(syntheticEmail);
        await submitNavigatingForm(page, {
          button: page.locator('[data-label="forgot-submit"]'),
          urlPattern: "/api/password/forgot",
          expectedStatus: 200,
        });
        await expect(page).toHaveURL(/\/reset\.password$/, { timeout: 15_000 });
        await expect(
          page.locator('[data-label="niro-toast"][data-toast-type="success"]').filter({
            hasText: /Reset code sent/i,
          })
        ).toBeVisible();
        await waitForAllLoadingDone(page);

        const resetCode = fetchUserVerificationCode(syntheticEmail);
        expect(resetCode).toHaveLength(6);
        await pasteIntoOtp(
          page.locator('[data-label="reset-code"] input[data-slot="otp-digit"]').nth(0),
          resetCode
        );
        await page.locator("#reset-email").fill(syntheticEmail);
        await page.locator("#reset-password").fill("UpdatedPass123!");
        await page.locator("#reset-password-confirm").fill("UpdatedPass123!");
        await submitNavigatingForm(page, {
          button: page.locator('[data-label="reset-submit"]'),
          urlPattern: "/api/password/reset",
          expectedStatus: 200,
        });
        await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
        await expect(
          page.locator('[data-label="niro-toast"][data-toast-type="success"]').filter({
            hasText: /Password reset successfully/i,
          })
        ).toBeVisible();
        await waitForAllLoadingDone(page);

        // Sign in with newly reset password
        await page.locator("#login-email").fill(syntheticEmail);
        await page.locator("#login-password").fill("UpdatedPass123!");
        await submitNavigatingForm(page, {
          button: page.locator('[data-label="login-submit"]'),
          urlPattern: "/api/login",
          expectedStatus: 200,
        });
        await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
        await waitForAllLoadingDone(page, 25_000);

        // /logout: assert polite loading card ("Signing out...") while GET /api/logout is in flight, then redirect & clear storage
        await page.route(
          "**/api/logout",
          async (route) => {
            await new Promise((resolve) => setTimeout(resolve, 250));
            await route.continue();
          },
          { times: 1 }
        );
        const logoutResPromise = page.waitForResponse(
          (res) => res.url().includes("/api/logout") && res.request().method() === "GET"
        );
        await page.goto("/logout");
        await expect(page.locator('[role="status"][aria-live="polite"]')).toContainText(/Signing out/i);
        const logoutRes = await logoutResPromise;
        expect(logoutRes.status()).toBe(200);

        await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
        await expect(page.locator("#login-email")).toBeVisible({ timeout: 15_000 });
        await waitForAllLoadingDone(page);

        const afterLogout = await page.evaluate(() => ({
          token: window.localStorage.getItem("token"),
          role: window.localStorage.getItem("role"),
          userId: window.localStorage.getItem("user_id"),
          accessTokenId: window.localStorage.getItem("access_token_id"),
          profilePicUrl: window.localStorage.getItem("profile_picture_url"),
          user: window.localStorage.getItem("user"),
        }));
        expect(afterLogout.token).toBeNull();
        expect(afterLogout.role).toBeNull();
        expect(afterLogout.userId).toBeNull();
        expect(afterLogout.accessTokenId).toBeNull();
        expect(afterLogout.profilePicUrl).toBeNull();
        expect(afterLogout.user === null || afterLogout.user === "{}").toBe(true);
      }

      diag.assertClean();
    } finally {
      deleteSyntheticUsersByEmails(createdEmails);
      diag.dispose();
    }
  });
});
