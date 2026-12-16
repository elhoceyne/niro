import { test, expect } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  logoutViaUI,
  setLocaleAndTheme,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

const SCHOOL_SLUG = "niro-complex";
const DEPT_SLUG = "school";

const INLINE_SVG_1 =
  "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%22400%22%20height%3D%22300%22%3E%3Crect%20width%3D%22400%22%20height%3D%22300%22%20fill%3D%22%231d4ed8%22/%3E%3C/svg%3E";
const INLINE_SVG_2 =
  "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%22400%22%20height%3D%22300%22%3E%3Crect%20width%3D%22400%22%20height%3D%22300%22%20fill%3D%22%2310b981%22/%3E%3C/svg%3E";

async function loginApiAs(request, actor) {
  const res = await request.post(`${API_URL}/login`, {
    data: { email: actor.email, password: actor.password },
  });
  expect(res.ok(), `API login failed for ${actor.email}`).toBeTruthy();
  const body = await res.json();
  return body?.token || body?.access_token || body?.data?.token;
}

async function cleanupContact(request, contactId) {
  if (!contactId) return;
  await request.delete(`${API_URL}/contacts/${contactId}`).catch(() => {});
}

async function cleanupSchoolAsSuperAdmin(request, schoolId) {
  if (!schoolId) return;
  const token = await loginApiAs(request, ACTORS.superAdmin).catch(() => null);
  if (!token) return;
  await request
    .delete(`${API_URL}/schools/${schoolId}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    })
    .catch(() => {});
}

async function cleanupLandingPage(request, pageId, headers) {
  if (!pageId || !headers?.Authorization) return;
  await request
    .delete(`${API_URL}/landing-pages/${pageId}`, { headers })
    .catch(() => {});
}

async function activateSchoolContext(page, request, slug = SCHOOL_SLUG) {
  const res = await request.get(`${API_URL}/public/schools?perPage=all`);
  if (!res.ok()) return null;
  const json = await res.json().catch(() => null);
  const schools = Array.isArray(json) ? json : json?.data || [];
  const school = schools.find((s) => s.slug === slug) || schools[0] || null;
  if (school?.id) {
    await page.addInitScript((sid) => {
      window.localStorage.setItem("active_school_id", String(sid));
    }, school.id);
  }
  return school;
}

async function verifyNavbarAndFooter(page) {
  const headerNav = page.locator("header nav");
  await expect(headerNav).toBeVisible();
  await expect(headerNav.locator('a[href="/"]').first()).toBeVisible();
  await expect(headerNav.locator('a[href="/about"]')).toBeVisible();
  await expect(headerNav.locator('a[href="/contact"]')).toBeVisible();

  const footer = page.locator("footer");
  await expect(footer).toBeVisible();
  await expect(footer.locator('a[href="/about"]')).toBeVisible();
  await expect(footer.locator('a[href="/contact"]').first()).toBeVisible();
  await expect(footer.locator('a[href="/#niro-plans"]')).toBeVisible();
}

test.describe("19 - Slice A: Public Marketing, Tenant Landing Pages & Error Pages", () => {
  test("1. Index (/): IndexNavbar (EN/FR/AR, ThemeSwitcher, mobile drawer, auth UserDropdown), Hero, Bento, Plans, Matrix, Proof, Forms UI, Footer & BrandKitModal", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/");
      await setLocaleAndTheme(page, { lang: "en", theme: "light" });
      await verifyNavbarAndFooter(page);
      await assertNoVisualOverflow(page);

      // IndexNavbar desktop links & Login CTA (unauthenticated)
      const headerNav = page.locator("header nav");
      for (const href of [
        "/",
        "/#niro-capabilities",
        "/#niro-plans",
        "/#niro-proof",
        "/about",
        "/contact",
        "/login",
      ]) {
        await expect(headerNav.locator(`a[href="${href}"]`).first()).toBeVisible();
      }

      // Translate dropdown inside IndexNavbar: EN -> FR -> AR (RTL) -> EN (LTR)
      const navTranslateBtn = headerNav.locator('button[aria-label="Language"]');
      await navTranslateBtn.click();
      const langMenu = headerNav.locator('[role="menu"]');
      await expect(langMenu).toBeVisible();
      await langMenu.getByRole("menuitemradio", { name: /Français/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "fr");
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
      await assertNoVisualOverflow(page);

      await headerNav.locator('button[aria-label]').filter({ hasText: "FR" }).click();
      await headerNav.locator('[role="menu"]').getByRole("menuitemradio", { name: /العربية/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "ar");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await assertNoVisualOverflow(page);

      await headerNav.locator('button').filter({ hasText: /العربية/i }).click();
      await headerNav.locator('[role="menu"]').getByRole("menuitemradio", { name: /English/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

      // ThemeSwitcher inside IndexNavbar: Light -> Dark -> Light
      await headerNav.locator('button[aria-label="Dark"]').click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      await assertNoVisualOverflow(page);
      await headerNav.locator('button[aria-label="Light"]').click();
      await expect(page.locator("html")).not.toHaveClass(/dark/);

      // Hero CTAs: Register School CTA, Request Walkthrough CTA, Explore Plans CTA
      await expect(page.locator('[data-label="hero-plans-cta"]')).toHaveAttribute("href", "#niro-plans");
      await page.locator('[data-label="hero-register-school-cta"]').click();
      await expect(page.locator('[data-label="register-school-form"]')).toBeVisible();
      await page.locator('[data-label="hero-walkthrough-cta"]').click();
      await expect(page.locator('[data-label="walkthrough-form"]')).toBeVisible();

      // Capabilities bento CTAs: 4 card links + 3 anchor pills
      const bento = page.locator("#niro-capabilities");
      await expect(bento.locator('a[href="/#niro-plans"]')).toBeVisible();
      await expect(bento.locator('a[href="/about"]')).toBeVisible();
      await expect(bento.locator('a[href="/#niro-contact"]')).toBeVisible();
      await expect(bento.locator('a[href="#niro-proof"]')).toBeVisible();
      await expect(bento.locator('a[href="#niro-capabilities"]')).toBeVisible();
      await expect(bento.locator('a[href="#niro-plans"]')).toBeVisible();

      // Plans section: Billing & Currency toggles + 4 Tier CTAs + Specification Matrix
      const plansSection = page.locator("#niro-plans");
      const starterCard = plansSection.locator('[data-label="landing-plan-card-starter"]');
      await expect(starterCard).toBeVisible();
      await expect(starterCard).toContainText("11,600 DZD");

      await page.locator('[data-label="landing-billing-monthly"]').click();
      await expect(starterCard).toContainText("14,500 DZD");

      await page.locator('[data-label="landing-currency-usd"]').click();
      await expect(starterCard).toContainText("$79");

      await page.locator('[data-label="landing-billing-annual"]').click();
      await expect(starterCard).toContainText("$63");

      await page.locator('[data-label="landing-currency-dzd"]').click();
      await expect(starterCard).toContainText("11,600 DZD");

      // Test all 4 tier CTA buttons switch to register mode with expected plan & billing cycle
      for (const [ctaId, expectedPlan] of [
        ["starter", "starter"],
        ["growth", "growth"],
        ["elearn", "elearn"],
        ["enterprise", "enterprise"],
      ]) {
        await page.locator(`[data-label="landing-plan-cta-${ctaId}"]`).click();
        await expect(page.locator('[data-label="register-school-form"]')).toBeVisible();
        await expect(page.locator('[data-label="register-school-plan"]')).toHaveValue(expectedPlan);
        await expect(page.locator('[data-label="register-school-cycle"]')).toHaveValue("yearly");
      }

      // Enterprise conditional fields in Register School form
      await expect(page.locator('[data-label="register-pref-departments"]')).toBeVisible();
      await expect(page.locator('[data-label="register-pref-students"]')).toBeVisible();

      // Specification matrix DataTable renders 6 rows
      const matrixRows = page.locator("#niro-matrix table tbody tr");
      await expect(matrixRows).toHaveCount(6);

      // Live Schools proof section
      const proofSection = page.locator("#niro-proof");
      await expect(proofSection.locator('a[href="#niro-contact"]')).toBeVisible();
      const liveCardsCount = await proofSection.locator('a[href^="/s/"]').count();
      if (liveCardsCount > 0) {
        await expect(proofSection.locator('a[href^="/s/"]').first()).toBeVisible();
      } else {
        await expect(proofSection.locator('a[href="/#niro-contact"]').first()).toBeVisible();
      }

      // Onboarding tablist + Walkthrough Enterprise 6 preference inputs & validation
      await page.locator('[data-label="contact-mode-walkthrough"]').click();
      const walkthroughForm = page.locator('[data-label="walkthrough-form"]');
      await expect(walkthroughForm).toBeVisible();
      await page.locator('[data-label="walkthrough-plan"]').selectOption("enterprise");
      for (const prefLabel of [
        "walkthrough-pref-departments",
        "walkthrough-pref-students",
        "walkthrough-pref-groups",
        "walkthrough-pref-library",
        "walkthrough-pref-dawarat",
        "walkthrough-pref-sharing",
      ]) {
        await expect(page.locator(`[data-label="${prefLabel}"]`)).toBeVisible();
      }
      await page.locator('[data-label="walkthrough-plan"]').selectOption("growth");
      await expect(page.locator('[data-label="walkthrough-dept-count"]')).toBeVisible();

      // Empty walkthrough submit validation
      await page.locator('[data-label="walkthrough-submit"]').click();
      await expect(walkthroughForm.locator('[role="alert"]').first()).toBeVisible();

      // Switch to Register tab and check empty validation + password mismatch
      await page.locator('[data-label="contact-mode-register"]').click();
      const regForm = page.locator('[data-label="register-school-form"]');
      await expect(regForm).toBeVisible();
      await page.locator('[data-label="register-school-submit"]').click();
      await expect(regForm.locator('[role="alert"]').first()).toBeVisible();

      await page.locator('[data-label="register-school-name"]').fill("Mismatch Check School");
      await page.locator('[data-label="register-owner-firstname"]').fill("Test");
      await page.locator('[data-label="register-owner-lastname"]').fill("Owner");
      await page.locator('[data-label="register-school-email"]').fill("mismatch@niro.test");
      await page.locator('[data-label="register-school-phone"]').fill("0550112233");
      await page.locator('[data-label="register-school-password"]').fill("ValidPass123!");
      await page.locator('[data-label="register-school-password-confirm"]').fill("WrongPass999!");
      await page.locator('[data-label="register-school-submit"]').click();
      await expect(regForm.getByText(/do not match/i)).toBeVisible();

      // Footer Translate, ThemeSwitcher & BrandKitModal: open -> copy SVG buttons -> download SVG buttons -> close
      const footer = page.locator("footer");
      await footer.locator('button[aria-label="Dark"]').click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      await footer.locator('button[aria-label="Light"]').click();
      await expect(page.locator("html")).not.toHaveClass(/dark/);

      await footer.locator('button[aria-label="Language"]').click();
      await footer.locator('[role="menu"]').getByRole("menuitemradio", { name: /Français/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "fr");
      await footer.locator("button").filter({ hasText: "FR" }).click();
      await footer.locator('[role="menu"]').getByRole("menuitemradio", { name: /English/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");

      const brandKitBtn = footer.getByRole("button", { name: /Logo & SVG Brand Kit/i });
      await brandKitBtn.click();
      const brandDialog = page.getByRole("dialog");
      await expect(brandDialog).toBeVisible();
      const copySvgButtons = brandDialog.getByRole("button", { name: /^SVG$/ });
      await expect(copySvgButtons).toHaveCount(4);
      await copySvgButtons.first().click();
      await expect(brandDialog.locator('button[aria-label="Download niro-wordmark.svg"]')).toBeVisible();
      await expect(brandDialog.locator('button[aria-label="Download niro-lockup.svg"]')).toBeVisible();
      await expect(brandDialog.locator('button[aria-label="Download niro-icon.svg"]')).toBeVisible();
      await expect(brandDialog.locator('button[aria-label="Download niro-app-icon.svg"]')).toBeVisible();
      await brandDialog.locator('[data-label="dialog-close"]').click();
      await expect(brandDialog).toBeHidden();

      // Mobile (<1024px) IndexNavbar drawer open/close
      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);
      const mobileMenuBtn = page.locator('header nav button[aria-label="Open navigation menu"]');
      await expect(mobileMenuBtn).toBeVisible();
      await mobileMenuBtn.click();
      const mobileDrawer = page.locator('[role="dialog"]');
      await expect(mobileDrawer).toBeVisible();
      await expect(mobileDrawer.locator('a[href="/about"]')).toBeVisible();
      await expect(mobileDrawer.locator('a[href="/login"]')).toBeVisible();
      await mobileDrawer.locator('[data-label="dialog-close"]').click();
      await expect(mobileDrawer).toBeHidden();

      // Restore Desktop & verify Authenticated IndexNavbar + UserDropdown + Hero Dashboard CTA
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto("/");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await expect(headerNav.locator('a[href="/dashboard"]')).toBeVisible();
      await expect(page.locator("main").locator('a[href="/dashboard"]').first()).toBeVisible();
      await expect(bento.locator('a[href="/saas/schools"]')).toBeVisible();
      await expect(bento.locator('a[href="/saas/ai-agent"]')).toBeVisible();
      await expect(bento.locator('a[href="/dawarat/dashboard"]')).toBeVisible();

      const accountBtn = headerNav.locator('button[aria-label="Account"]');
      await expect(accountBtn).toBeVisible();
      await accountBtn.click();
      const userMenu = headerNav.locator('[role="menu"]');
      await expect(userMenu).toBeVisible();
      await expect(userMenu.locator('a[href="/dashboard"]')).toBeVisible();
      await expect(userMenu.locator('a[href="/profile"]')).toBeVisible();
      await expect(userMenu.locator('a[href="/settings"]')).toBeVisible();
      await expect(userMenu.locator('a[href="/logout"]')).toBeVisible();

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("2. Index (/) Mutations: Walkthrough submission (POST /api/contacts) & School Registration (POST /api/public/schools/register) with cleanup", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now();
    let createdContactId = null;
    let createdSchoolId = null;

    try {
      await page.goto("/");
      await waitForAllLoadingDone(page);

      // 1. Submit Walkthrough form -> POST /api/contacts -> Submit Another reset
      await page.locator('[data-label="contact-mode-walkthrough"]').click();
      await page.locator('[data-label="walkthrough-org-name"]').fill(`SliceA Walkthrough ${stamp}`);
      await page.locator('[data-label="walkthrough-email"]').fill(`slicea-wt-${stamp}@niro.test`);
      await page.locator('[data-label="walkthrough-phone"]').fill("+213550101010");
      await page.locator('[data-label="walkthrough-plan"]').selectOption("starter");
      await page.locator('[data-label="walkthrough-dept-count"]').selectOption("1");

      const wtRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="walkthrough-submit"]'),
        urlPattern: "/api/contacts",
        method: "POST",
        expectedStatus: [200, 201],
      });
      const wtJson = await wtRes.json().catch(() => null);
      createdContactId = wtJson?.id || wtJson?.data?.id || null;

      await expect(
        page.locator('[data-label="walkthrough-form"]').getByText(`SliceA Walkthrough ${stamp}`)
      ).toBeVisible();
      await page
        .locator('[data-label="walkthrough-form"]')
        .getByRole("button", { name: /Submit Another Request/i })
        .click();
      await expect(page.locator('[data-label="walkthrough-org-name"]')).toHaveValue("");

      // 2. Submit Register School form -> POST /api/public/schools/register -> success links & reset
      await page.locator('[data-label="contact-mode-register"]').click();
      await page.locator('[data-label="register-school-name"]').fill(`SliceA Academy ${stamp}`);
      await page.locator('[data-label="register-owner-firstname"]').fill("Amira");
      await page.locator('[data-label="register-owner-lastname"]').fill("Haddad");
      await page.locator('[data-label="register-school-email"]').fill(`slicea-owner-${stamp}@niro.test`);
      await page.locator('[data-label="register-school-phone"]').fill("+213550202020");
      await page.locator('[data-label="register-school-password"]').fill("SliceAPass123!");
      await page.locator('[data-label="register-school-password-confirm"]').fill("SliceAPass123!");
      await page.locator('[data-label="register-school-plan"]').selectOption("growth");
      await page.locator('[data-label="register-school-cycle"]').selectOption("monthly");
      await page.locator('[data-label="register-school-notes"]').fill("Slice A automated test school");

      const regRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="register-school-submit"]'),
        urlPattern: "/api/public/schools/register",
        method: "POST",
        expectedStatus: [200, 201],
      });
      const regJson = await regRes.json().catch(() => null);
      createdSchoolId = regJson?.school?.id || null;
      expect(createdSchoolId).toBeTruthy();

      const successBox = page.locator('[data-label="register-school-success"]');
      await expect(successBox).toBeVisible();
      await expect(successBox).toContainText(`SliceA Academy ${stamp}`);
      await expect(page.locator('[data-label="register-school-login-link"]')).toHaveAttribute(
        "href",
        "/login"
      );

      await page.locator('[data-label="register-school-another"]').click();
      await expect(page.locator('[data-label="register-school-name"]')).toHaveValue("");

      diag.assertClean();
    } finally {
      diag.dispose();
      await cleanupContact(request, createdContactId);
      await cleanupSchoolAsSuperAdmin(request, createdSchoolId);
    }
  });

  test("3. Static Marketing & Contact Pages (/about, /school, /profession, /academy, /contact)", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    let createdContactId = null;

    try {
      // /about
      await page.goto("/about");
      await waitForAllLoadingDone(page);
      await verifyNavbarAndFooter(page);
      await assertNoVisualOverflow(page);
      await expect(page.locator('a[href="/#niro-contact"]').first()).toBeVisible();
      await expect(page.locator('main a[href="/contact"], section a[href="/contact"]').first()).toBeVisible();
      const aboutSchools = await page.locator('main a[href^="/s/"]').count();
      if (aboutSchools > 0) {
        await expect(page.locator('main a[href^="/s/"]').first()).toBeVisible();
      } else {
        await expect(page.locator('main a[href="/#niro-contact"]').first()).toBeVisible();
      }

      // /school
      await page.goto("/school");
      await waitForAllLoadingDone(page);
      await verifyNavbarAndFooter(page);
      await assertNoVisualOverflow(page);
      expect(await page.locator('a[href="/register/school"]').count()).toBeGreaterThanOrEqual(2);
      expect(await page.locator('a[href="/program"]').count()).toBeGreaterThanOrEqual(2);

      // /profession
      await page.goto("/profession");
      await waitForAllLoadingDone(page);
      await verifyNavbarAndFooter(page);
      await assertNoVisualOverflow(page);
      expect(await page.locator('a[href="/register/profession"]').count()).toBeGreaterThanOrEqual(2);
      expect(await page.locator('a[href="/dawarat"]').count()).toBeGreaterThanOrEqual(2);

      // /academy
      await page.goto("/academy");
      await waitForAllLoadingDone(page);
      await verifyNavbarAndFooter(page);
      await assertNoVisualOverflow(page);
      expect(await page.locator('a[href="/register/academy"]').count()).toBeGreaterThanOrEqual(2);
      expect(await page.locator('a[href="/our-teachers"]').count()).toBeGreaterThanOrEqual(2);

      // /contact
      await page.goto("/contact");
      await waitForAllLoadingDone(page);
      await verifyNavbarAndFooter(page);
      await assertNoVisualOverflow(page);
      await expect(page.locator('main a[href^="mailto:"]')).toBeVisible();
      await expect(page.locator('main a[href="/register"]')).toBeVisible();

      const contactForm = page.locator('[data-label="contact-form"]');
      await expect(contactForm).toBeVisible();

      // Client Zod validation on empty submit
      await page.locator('[data-label="contact-submit"]').click();
      await expect(
        contactForm.locator('[role="alert"]').filter({ hasText: /first name/i }).first()
      ).toBeVisible();

      if (!IS_PROD_SAFE) {
        const stamp = Date.now();
        await page.locator("#contact-firstname").fill("Salim");
        await page.locator("#contact-lastname").fill("Bensaid");
        await page.locator("#contact-phone").fill("0551239876");
        await page.locator("#contact-email").fill(`slicea-contact-${stamp}@niro.test`);
        await page
          .locator("#contact-message")
          .fill("Slice A contact page inquiry for admissions and schedules.");

        const res = await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="contact-submit"]'),
          urlPattern: "/api/contacts",
          method: "POST",
          expectedStatus: [200, 201],
        });
        const json = await res.json().catch(() => null);
        createdContactId = json?.id || json?.data?.id || null;

        await expect(page.locator('main [role="status"]')).toBeVisible();
        await expect(page.locator("#contact-firstname")).toHaveValue("");
      }

      diag.assertClean();
    } finally {
      diag.dispose();
      await cleanupContact(request, createdContactId);
    }
  });

  test("4. Directory & Schedules (/our-teachers, /program, /program?school=:slug, /group/:groupId)", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await activateSchoolContext(page, request, SCHOOL_SLUG);

      // 4A. /our-teachers
      await page.goto("/our-teachers");
      await waitForAllLoadingDone(page);
      await verifyNavbarAndFooter(page);
      await assertNoVisualOverflow(page);

      // NiroTeachers hero links
      await expect(page.locator('section a[href="/program"]').first()).toBeVisible();
      await expect(page.locator('section a[href="/register"]').first()).toBeVisible();

      const teacherArticles = page.locator("main article");
      expect(await teacherArticles.count()).toBeGreaterThan(0);

      // Search & clear-search + empty-state Clear Search
      const teacherSearch = page.locator("#our-teachers-search");
      await teacherSearch.fill("ZZZ_NonExistent_Teacher_SliceA");
      await expect(page.getByText(/no educators found/i)).toBeVisible();
      await page.locator("main").getByRole("button", { name: /clear search/i }).first().click();
      await expect(teacherSearch).toHaveValue("");

      await teacherSearch.fill("Amine");
      await expect(page.locator('[data-label="clear-search"]')).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await expect(teacherSearch).toHaveValue("");
      expect(await teacherArticles.count()).toBeGreaterThan(0);

      // Preview schedule inline DataTable + Back to Groups + Open full page link + Details link
      const previewBtn = page.locator('[data-label="our-teachers-preview-schedule"]').first();
      await expect(previewBtn).toBeVisible();
      await previewBtn.click();
      await expect(page.locator('[data-label="our-teachers-back-to-groups"]')).toBeVisible();
      await expect(page.locator('[data-label="our-teachers-open-full-page"]')).toHaveAttribute(
        "href",
        /\/group\/[^/]+/
      );
      await page.locator('[data-label="our-teachers-back-to-groups"]').click();
      await expect(page.locator('[data-label="our-teachers-group-details"]').first()).toBeVisible();

      // 4B. /program (without ?school)
      await page.goto("/program");
      await waitForAllLoadingDone(page);
      await verifyNavbarAndFooter(page);
      await assertNoVisualOverflow(page);
      await expect(page.locator('section a[href="/our-teachers"]').first()).toBeVisible();
      await expect(page.locator('section a[href="/dawarat"]').first()).toBeVisible();

      // 4C. /program?school=niro-complex
      await page.goto(`/program?school=${SCHOOL_SLUG}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await expect(page.locator('[data-label="Program Register as Student"]')).toBeVisible();
      await expect(page.locator('[data-label="Program Register as Parent"]')).toBeVisible();

      const programSearch = page.locator('[data-label="Program search input"]');
      await programSearch.fill("ZZZ_No_Such_Group_SliceA");
      const resetFiltersBtn = page.locator("main").getByRole("button", { name: /reset filters/i });
      await expect(resetFiltersBtn).toBeVisible();
      await resetFiltersBtn.click();
      await expect(programSearch).toHaveValue("");

      // Search & clear-search
      await programSearch.fill("Math");
      await expect(page.locator('[data-label="clear-search"]')).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await expect(programSearch).toHaveValue("");

      // Academic level select filter
      const levelSelect = page.locator('[data-label="Filter by academic level"]');
      const levelOptions = await levelSelect.locator("option").allTextContents();
      if (levelOptions.length > 1) {
        const secondVal = await levelSelect.locator("option").nth(1).getAttribute("value");
        await levelSelect.selectOption(secondVal);
        await levelSelect.selectOption("all");
      }

      // DatePicker Dialog open -> select date -> clear date IconButton -> re-open -> Dialog footer Clear -> close
      await page.locator('[data-label="Program filter by date"]').click();
      const dateDialog = page.getByRole("dialog");
      await expect(dateDialog).toBeVisible();
      await dateDialog
        .locator(".react-datepicker__day:not(.react-datepicker__day--outside-month)")
        .first()
        .click();
      await expect(dateDialog).toBeHidden();

      const clearDateIconBtn = page.locator('button[aria-label="Clear date filter"]');
      await expect(clearDateIconBtn).toBeVisible();

      // Re-open DatePicker Dialog and clear via footer Clear Date button
      await page.locator('[data-label="Program filter by date"]').click();
      await expect(dateDialog).toBeVisible();
      await dateDialog.getByRole("button", { name: /Clear date filter/i }).click();
      await expect(dateDialog).toBeHidden();
      await expect(clearDateIconBtn).toBeHidden();

      // Re-open DatePicker Dialog and close via [data-label="dialog-close"]
      await page.locator('[data-label="Program filter by date"]').click();
      await expect(dateDialog).toBeVisible();
      await dateDialog.locator('[data-label="dialog-close"]').click();
      await expect(dateDialog).toBeHidden();

      // Navigate to a recurring group detail page /group/:groupId
      const firstGroupDetailLink = page.locator('[data-label^="View group details "]').first();
      await expect(firstGroupDetailLink).toBeVisible();
      await firstGroupDetailLink.click();
      await page.waitForURL(/\/group\/[^/]+/);
      await waitForAllLoadingDone(page);
      await verifyNavbarAndFooter(page);
      await assertNoVisualOverflow(page);

      // Verify GroupDetail controls for recurring group
      await expect(page.locator('[data-label="Group Register as Student"]')).toBeVisible();
      await expect(page.locator('[data-label="Group Register as Parent"]')).toBeVisible();
      await expect(page.locator(`main a[href="/s/${SCHOOL_SLUG}"]`)).toBeVisible();
      await expect(page.locator(`main a[href="/program?school=${SCHOOL_SLUG}"]`)).toBeVisible();
      await expect(page.getByText(/session timetable/i)).toBeVisible();

      // Test Back button navigates back to /program
      await page.locator('[data-label="Back from group detail"]').click();
      await page.waitForURL(/\/program/);
      await waitForAllLoadingDone(page);

      // Also verify Dawarat GroupDetail CTA ([data-label="Group Reserve Seat"]) if catalog has a dawarat
      const catalogRes = await request.get(`${API_URL}/public/schools/${SCHOOL_SLUG}/catalog`);
      if (catalogRes.ok()) {
        const catalogJson = await catalogRes.json().catch(() => null);
        const firstDawarat = (catalogJson?.dawarats || [])[0];
        if (firstDawarat?.id) {
          await page.goto(`/group/${firstDawarat.id}?school=${SCHOOL_SLUG}`);
          await waitForAllLoadingDone(page);
          await assertNoVisualOverflow(page);
          await expect(page.locator('[data-label="Group Reserve Seat"]')).toHaveAttribute(
            "href",
            `/dawarat/${firstDawarat.id}/register`
          );
        }
      }

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("5. Tenant Landing Pages (/s/:schoolSlug, /s/:schoolSlug/p/:pageSlug, /s/:schoolSlug/:departmentSlug, /s/:schoolSlug/:departmentSlug/p/:pageSlug)", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      // 5A. /s/:schoolSlug (seeded flagship school home)
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`/s/${SCHOOL_SLUG}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Header controls
      await expect(page.locator(`header a[href="/s/${SCHOOL_SLUG}"]`).first()).toBeVisible();
      await expect(page.locator('[data-label="tenant-nav-home"]')).toBeVisible();
      await expect(page.locator(`[data-label="tenant-nav-dept-${DEPT_SLUG}"]`)).toBeVisible();
      await expect(page.locator('[data-label="Header Register as Student"]')).toHaveAttribute(
        "href",
        `/register?school=${SCHOOL_SLUG}&role=student`
      );
      await expect(page.locator('[data-label="Portal Login"]')).toHaveAttribute(
        "href",
        `/login?school=${SCHOOL_SLUG}`
      );

      // Translate & ThemeSwitcher in Tenant Header
      const tenantHeader = page.locator("header").first();
      await tenantHeader.locator('button[aria-label="Dark"]').click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      await tenantHeader.locator('button[aria-label="Light"]').click();
      await expect(page.locator("html")).not.toHaveClass(/dark/);

      await tenantHeader.locator('button[aria-label="Language"]').click();
      await tenantHeader.locator('[role="menu"]').getByRole("menuitemradio", { name: /Français/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "fr");
      await tenantHeader.locator('button').filter({ hasText: "FR" }).click();
      await tenantHeader.locator('[role="menu"]').getByRole("menuitemradio", { name: /English/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");

      // Mobile drawer (<1280px): open + Escape close
      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);
      const tenantMobileToggle = page.locator('[data-label="tenant-mobile-menu-toggle"]');
      await expect(tenantMobileToggle).toBeVisible();
      await tenantMobileToggle.click();
      await expect(page.locator('[data-label="tenant-mobile-nav-home"]')).toBeVisible();
      await expect(page.locator(`[data-label="tenant-mobile-nav-dept-${DEPT_SLUG}"]`)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator('[data-label="tenant-mobile-nav-home"]')).toBeHidden();
      await page.setViewportSize({ width: 1440, height: 900 });

      // Sub-route bar & Enrollment CTA strip
      await expect(page.locator('[data-label="Register as Student"]')).toBeVisible();
      await expect(page.locator('[data-label="Register as Parent"]')).toBeVisible();
      await expect(page.locator('[data-label="Jump to Recurring Groups"]')).toHaveAttribute(
        "href",
        "#school-groups"
      );
      await expect(page.locator('[data-label="Jump to One-Time Dawarat"]')).toHaveAttribute(
        "href",
        "#school-dawarats"
      );
      await expect(page.locator('[data-label="Jump to School Library"]')).toHaveAttribute(
        "href",
        "#school-library"
      );
      const jumpElearn = page.locator('[data-label="Jump to E-Learn Courses"]');
      if ((await jumpElearn.count()) > 0) {
        await expect(jumpElearn).toHaveAttribute("href", "#school-elearn");
        await expect(page.locator('[data-label^="elearn-course-cta-"]').first()).toHaveAttribute(
          "href",
          `/register?school=${SCHOOL_SLUG}&role=student`
        );
      }

      // PageRenderer widgets: Accordion toggle + live-departments link
      const faqButtons = page.locator('main button[aria-expanded]');
      if ((await faqButtons.count()) > 1) {
        const secondFaq = faqButtons.nth(1);
        const beforeState = await secondFaq.getAttribute("aria-expanded");
        await secondFaq.click();
        await expect(secondFaq).toHaveAttribute(
          "aria-expanded",
          beforeState === "true" ? "false" : "true"
        );
      }
      await expect(
        page.locator(`main a[href="/s/${SCHOOL_SLUG}/${DEPT_SLUG}"]`).first()
      ).toBeVisible();

      // Recurring Groups section: search, clear-search, level filter pills, card links
      const groupSearch = page.locator('[data-label="Search portal groups"]');
      await expect(groupSearch).toBeVisible();
      await groupSearch.fill("ZZZ_NonExistent_Group");
      await expect(page.getByText(/no monthly study groups published yet/i)).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await expect(groupSearch).toHaveValue("");

      const levelAllBtn = page.locator('[data-label="Filter groups level all"]');
      if ((await levelAllBtn.count()) > 0) {
        const levelPill = page.locator('button[data-label^="Filter groups level "]').nth(1);
        await levelPill.click();
        await levelAllBtn.click();
      }
      await expect(page.locator('[data-label^="View group "]').first()).toHaveAttribute(
        "href",
        /\/group\/[^/]+\?school=niro-complex/
      );
      await expect(page.locator('[data-label^="Enroll in group "]').first()).toHaveAttribute(
        "href",
        `/register?school=${SCHOOL_SLUG}&role=student`
      );

      // Dawarat section: Reserve Seat link
      await expect(page.locator('[data-label^="Reserve Dawarat "]').first()).toHaveAttribute(
        "href",
        /\/dawarat\/[^/]+\/register/
      );

      // School Library section: Open Library Cart, ProductPhotos carousel (if multi-photo), View links, Add to cart -> View Library Cart
      await expect(page.locator('[data-label="Open Library Cart"]')).toHaveAttribute(
        "href",
        "/library/cart"
      );
      await expect(page.locator('[data-label^="View product "]').first()).toHaveAttribute(
        "href",
        /\/products\/[^/]+/
      );
      await expect(page.locator('[data-label^="View item "]').first()).toHaveAttribute(
        "href",
        /\/products\/[^/]+/
      );

      const nextPhotoBtn = page.locator('#school-library button[aria-label="Next photo"]').first();
      if ((await nextPhotoBtn.count()) > 0) {
        await nextPhotoBtn.click({ force: true });
        await page.locator('#school-library button[aria-label="Previous photo"]').first().click({ force: true });
        await page.locator('#school-library button[aria-label="View photo 1"]').first().click({ force: true });
      }

      const addToCartBtn = page.locator('[data-label^="Add to cart "]').first();
      await expect(addToCartBtn).toBeEnabled();
      await addToCartBtn.click();
      await expect(page.locator('[data-label="View Library Cart"]')).toBeVisible();
      await expect(page.locator('[data-label="View Library Cart"]')).toContainText("(1)");

      // Tenant Footer: department links + Powered by Niro -> /
      await expect(page.locator(`footer a[href="/s/${SCHOOL_SLUG}/${DEPT_SLUG}"]`)).toBeVisible();
      await expect(page.locator('footer a[href="/"]')).toBeVisible();

      // SchoolAiChatWidget: open -> validation -> zero-token FAQ chat -> New reset -> close -> reopen & Escape
      const aiLauncher = page.locator('button[aria-label^="Ask "]').first();
      await expect(aiLauncher).toBeVisible();
      await aiLauncher.click();

      const chatInput = page.locator('[data-label="ai-chat-input"]');
      await expect(chatInput).toBeVisible();

      // Empty submit triggers Zod validation error
      await page.locator('[data-label="ai-chat-send"]').click();
      await expect(page.getByText(/please enter a message/i)).toBeVisible();

      // Quick prompt chips visible & clickable -> triggers POST /api/public/schools/:slug/ai-agent/chat
      const quickChip = page.getByRole("button", { name: /School Info|Programs & Fees|Departments/i }).first();
      await expect(quickChip).toBeVisible();

      // Send zero-token FAQ message -> POST /api/public/schools/niro-complex/ai-agent/chat
      await chatInput.fill("Where is Niro Flagship Complex located?");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="ai-chat-send"]'),
        urlPattern: `/api/public/schools/${SCHOOL_SLUG}/ai-agent/chat`,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(page.getByText(/Hydra, Algiers/i).first()).toBeVisible();

      // Reset via New button, close via button, reopen & close via Escape
      await page.locator('button[title="Start a new chat"]').click();
      await page.locator('button[aria-label="Close AI chat"]').click();
      await expect(chatInput).toBeHidden();

      await aiLauncher.click();
      await expect(chatInput).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(chatInput).toBeHidden();

      // 5B. /s/:schoolSlug/p/:pageSlug (seeded 'home' slug)
      await page.goto(`/s/${SCHOOL_SLUG}/p/home`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await expect(page.locator(`header a[href="/s/${SCHOOL_SLUG}"]`).first()).toBeVisible();

      // 5C. /s/:schoolSlug/:departmentSlug (seeded 'school' department)
      await page.goto(`/s/${SCHOOL_SLUG}/${DEPT_SLUG}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await expect(page.locator(`[data-label="tenant-nav-dept-${DEPT_SLUG}"]`)).toHaveClass(
        /bg-md-primary-container/
      );

      // Verify AI chat on department route sends department_id & department_slug
      await page.locator('button[aria-label^="Ask "]').first().click();
      await page.locator('[data-label="ai-chat-input"]').fill("Where is Niro Flagship Complex located?");
      const deptAiPromise = page.waitForRequest(
        (req) =>
          req.url().includes(`/api/public/schools/${SCHOOL_SLUG}/ai-agent/chat`) &&
          req.method() === "POST"
      );
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="ai-chat-send"]'),
        urlPattern: `/api/public/schools/${SCHOOL_SLUG}/ai-agent/chat`,
        method: "POST",
        expectedStatus: 200,
      });
      const deptAiReq = await deptAiPromise;
      const deptAiPayload = deptAiReq.postDataJSON();
      expect(deptAiPayload?.department_slug).toBe(DEPT_SLUG);
      expect(deptAiPayload?.department_id).toBeTruthy();

      // 5D. /s/:schoolSlug/:departmentSlug/p/:pageSlug (seeded 'school' page under 'school' department)
      await page.goto(`/s/${SCHOOL_SLUG}/${DEPT_SLUG}/p/${DEPT_SLUG}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await expect(page.locator(`[data-label="tenant-nav-dept-${DEPT_SLUG}"]`)).toBeVisible();

      // 5E. Authenticated staff view on /s/:schoolSlug shows Portal Dashboard, Edit in Builder & E-Learn Open Course
      await loginViaUI(page, ACTORS.school1Admin);
      await page.goto(`/s/${SCHOOL_SLUG}`);
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="Portal Dashboard"]')).toHaveAttribute("href", "/dashboard");
      await expect(page.locator('[data-label="tenant-edit-builder"]')).toHaveAttribute(
        "href",
        /\/builder\/[^/]+/
      );
      if ((await page.locator('[data-label^="elearn-course-cta-"]').count()) > 0) {
        await expect(page.locator('[data-label^="elearn-course-cta-"]').first()).toHaveAttribute(
          "href",
          /\/elearn\/learn\/[^/]+/
        );
      }

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("6. Builder Widgets (Accordion, Tabs, Alert, Gallery Lightbox, ContactFormWidget & Live Widgets) on /s/:schoolSlug/p/:pageSlug & /s/:schoolSlug/:departmentSlug/p/:pageSlug", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");

    const diag = attachDiagnostics(page);
    const stamp = Date.now();
    const schoolPageSlug = `slice-a-widgets-${stamp}`;
    const deptPageSlug = `slice-a-dept-widgets-${stamp}`;
    let adminHeaders = null;
    let schoolPageId = null;
    let deptPageId = null;
    let createdContactId = null;

    try {
      const token = await loginApiAs(request, ACTORS.school1Admin);
      adminHeaders = { Authorization: `Bearer ${token}`, Accept: "application/json" };

      // Resolve school1 id and department id from public page API
      const publicInfoRes = await request.get(`${API_URL}/public/pages/${SCHOOL_SLUG}/${DEPT_SLUG}`);
      expect(publicInfoRes.ok()).toBeTruthy();
      const publicInfo = await publicInfoRes.json();
      const schoolId = publicInfo?.school?.id;
      const departmentId = publicInfo?.department?.id;
      expect(schoolId).toBeTruthy();
      expect(departmentId).toBeTruthy();

      const widgetRichSchema = [
        {
          id: "sec-widgets-interactive",
          type: "section",
          settings: { layout: "contained", gap: "24px" },
          styles: { paddingTop: "48px", paddingBottom: "48px", backgroundColor: "#ffffff" },
          columns: [
            {
              id: "col-widgets-1",
              type: "column",
              width: 100,
              settings: {},
              styles: {},
              widgets: [
                {
                  id: "w-alert-test",
                  type: "alert",
                  settings: {
                    variant: "info",
                    title: "Admissions Notice",
                    message: "Registration closes Friday at 18:00.",
                    dismissible: true,
                    showIcon: true,
                  },
                  styles: {},
                },
                {
                  id: "w-tabs-test",
                  type: "tabs",
                  settings: {
                    variant: "pills",
                    items: [
                      { title: "Overview Tab", content: "Overview tab panel content." },
                      { title: "Schedule Tab", content: "Schedule tab panel content." },
                    ],
                  },
                  styles: {},
                },
                {
                  id: "w-accordion-test",
                  type: "accordion",
                  settings: {
                    title: "Slice A Accordion",
                    defaultOpenFirst: true,
                    items: [
                      { question: "First Question", answer: "First Answer" },
                      { question: "Second Question", answer: "Second Answer" },
                    ],
                  },
                  styles: {},
                },
                {
                  id: "w-gallery-test",
                  type: "gallery",
                  settings: {
                    columns: 2,
                    lightbox: true,
                    items: [
                      { src: INLINE_SVG_1, alt: "Campus Blue", caption: "Campus Blue" },
                      { src: INLINE_SVG_2, alt: "Campus Emerald", caption: "Campus Emerald" },
                    ],
                  },
                  styles: {},
                },
                {
                  id: "w-contact-test",
                  type: "contact-form",
                  settings: {
                    title: "Widget Contact Form",
                    submitLabel: "Send Widget Inquiry",
                    successMessage: "Widget inquiry saved!",
                    showPhone: true,
                  },
                  styles: {},
                },
                {
                  id: "w-live-depts",
                  type: "live-departments",
                  settings: { columns: 3, limit: 3 },
                  styles: {},
                },
                {
                  id: "w-live-groups",
                  type: "live-groups",
                  settings: { columns: 2, limit: 2 },
                  styles: {},
                },
                {
                  id: "w-live-teachers",
                  type: "live-teachers",
                  settings: { columns: 3, limit: 3 },
                  styles: {},
                },
                {
                  id: "w-live-dawarat",
                  type: "live-dawarat",
                  settings: { columns: 2, limit: 2 },
                  styles: {},
                },
                {
                  id: "w-live-library",
                  type: "live-library",
                  settings: { columns: 4, limit: 4 },
                  styles: {},
                },
              ],
            },
          ],
        },
      ];

      // Create temporary published school sub-page & department sub-page
      const p1Res = await request.post(`${API_URL}/landing-pages`, {
        headers: adminHeaders,
        data: {
          school_id: schoolId,
          department_id: null,
          title: "Slice A Widgets Test Page",
          slug: schoolPageSlug,
          is_home: false,
          status: "published",
          draft_schema: widgetRichSchema,
        },
      });
      expect(p1Res.status()).toBe(201);
      schoolPageId = (await p1Res.json()).id;

      const p2Res = await request.post(`${API_URL}/landing-pages`, {
        headers: adminHeaders,
        data: {
          school_id: schoolId,
          department_id: departmentId,
          title: "Slice A Dept Widgets Test Page",
          slug: deptPageSlug,
          is_home: false,
          status: "published",
          draft_schema: [widgetRichSchema[0]],
        },
      });
      expect(p2Res.status()).toBe(201);
      deptPageId = (await p2Res.json()).id;

      // Visit /s/:schoolSlug/p/:pageSlug
      await page.goto(`/s/${SCHOOL_SLUG}/p/${schoolPageSlug}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // 1. AlertWidget: visible then dismissed
      const alertBox = page.locator('main [role="alert"]').filter({ hasText: "Admissions Notice" });
      await expect(alertBox).toBeVisible();
      await alertBox.locator('button[aria-label="Dismiss notice"]').click();
      await expect(alertBox).toBeHidden();

      // 2. TabsWidget: switch to second tab
      const secondTab = page.locator('main [role="tab"]', { hasText: "Schedule Tab" });
      await secondTab.click();
      await expect(secondTab).toHaveAttribute("aria-selected", "true");
      await expect(page.locator('main [role="tabpanel"]')).toContainText("Schedule tab panel content.");

      // 3. AccordionWidget: expand second item
      const secondAccBtn = page.locator("main button", { hasText: "Second Question" });
      await expect(secondAccBtn).toHaveAttribute("aria-expanded", "false");
      await secondAccBtn.click();
      await expect(secondAccBtn).toHaveAttribute("aria-expanded", "true");
      await expect(page.getByText("Second Answer")).toBeVisible();

      // 4. GalleryWidget lightbox: open -> Next -> Previous -> ArrowRight -> ArrowLeft -> dialog-close -> reopen & Escape
      const galleryBtn1 = page.locator('main button[aria-label*="Campus Blue"]').first();
      await galleryBtn1.click();
      const lightbox = page.getByRole("dialog");
      await expect(lightbox).toBeVisible();
      await expect(lightbox).toContainText("1 / 2");

      await lightbox.getByRole("button", { name: /^Next$/i }).click();
      await expect(lightbox).toContainText("2 / 2");

      await lightbox.getByRole("button", { name: /^Previous$/i }).click();
      await expect(lightbox).toContainText("1 / 2");

      await page.keyboard.press("ArrowRight");
      await expect(lightbox).toContainText("2 / 2");

      await page.keyboard.press("ArrowLeft");
      await expect(lightbox).toContainText("1 / 2");

      await lightbox.locator('[data-label="dialog-close"]').click();
      await expect(lightbox).toBeHidden();

      await galleryBtn1.click();
      await expect(lightbox).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(lightbox).toBeHidden();

      // 5. ContactFormWidget: validation error then valid submit -> POST /api/contacts -> Send another inquiry
      const widgetForm = page.locator('[data-el-id="w-contact-test"] form');
      const widgetSubmitBtn = widgetForm.locator('button[type="submit"]');
      await widgetSubmitBtn.click();
      await expect(widgetForm.locator('[role="alert"]').first()).toBeVisible();

      await widgetForm.locator('input[type="text"]').first().fill("Meriem Ziani");
      await widgetForm.locator('input[type="email"]').fill(`widget-contact-${stamp}@niro.test`);
      await widgetForm.locator('input[type="tel"]').fill("+213550334455");
      await widgetForm.locator("textarea").fill("Testing ContactFormWidget submission.");

      const contactRes = await submitAndAwaitResponse(page, {
        button: widgetSubmitBtn,
        urlPattern: "/api/contacts",
        method: "POST",
        expectedStatus: [200, 201],
      });
      const contactJson = await contactRes.json().catch(() => null);
      createdContactId = contactJson?.id || contactJson?.data?.id || null;

      await expect(page.locator('[data-el-id="w-contact-test"]').getByText("Widget inquiry saved!")).toBeVisible();
      await page.getByRole("button", { name: /Send another inquiry/i }).click();
      await expect(page.locator('[data-el-id="w-contact-test"] form')).toBeVisible();

      // 6. Live widgets links inside PageRenderer
      await expect(page.locator('[data-el-id="w-live-depts"] a[href^="/s/"]').first()).toBeVisible();
      await expect(page.locator('[data-el-id="w-live-groups"] a[href^="/group/"]').first()).toBeVisible();
      await expect(page.locator('[data-el-id="w-live-teachers"] a[href="/our-teachers"]').first()).toBeVisible();
      await expect(page.locator('[data-el-id="w-live-dawarat"] a[href^="/dawarat/"]').first()).toBeVisible();
      await expect(page.locator('[data-el-id="w-live-library"] a[href^="/products/"]').first()).toBeVisible();

      // Visit /s/:schoolSlug/:departmentSlug/p/:pageSlug
      await page.goto(`/s/${SCHOOL_SLUG}/${DEPT_SLUG}/p/${deptPageSlug}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await expect(page.getByText("Slice A Accordion")).toBeVisible();

      diag.assertClean();
    } finally {
      diag.dispose();
      await cleanupContact(request, createdContactId);
      await cleanupLandingPage(request, schoolPageId, adminHeaders);
      await cleanupLandingPage(request, deptPageId, adminHeaders);
    }
  });

  test("7. Error Pages (/403, /404, /500, *) & Resilience 404/500 Retry states on Slice A dynamic pages", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [404, 500] });

    try {
      // 7A. /403, /404, /500, and * wildcard fallback
      for (const route of ["/403", "/404", "/500", "/slice-a-non-existent-wildcard-route"]) {
        await page.goto("/about");
        await waitForAllLoadingDone(page);

        await page.goto(route);
        await waitForAllLoadingDone(page);
        await verifyNavbarAndFooter(page);
        await assertNoVisualOverflow(page);

        await expect(page.locator('[data-label="error-go-home"]')).toHaveAttribute("href", "/");
        await expect(page.locator('[data-label="error-go-back"]')).toBeVisible();
        await expect(page.locator('[data-label="error-try-again"]')).toBeVisible();

        // Go Back navigates back to /about
        await page.locator('[data-label="error-go-back"]').click();
        await page.waitForURL(/\/about$/);

        // Return to error page and test Try Again (reloads) & Go Home (-> /)
        await page.goto(route);
        await waitForAllLoadingDone(page);
        const reloadPromise = page.waitForEvent("load");
        await page.locator('[data-label="error-try-again"]').click();
        await reloadPromise;
        await waitForAllLoadingDone(page);

        await page.locator('[data-label="error-go-home"]').click();
        await page.waitForURL(/\/$/);
      }

      // 7B. Tenant 404 states across all 4 tenant URL shapes
      for (const badTenantRoute of [
        "/s/no-such-school-slicea",
        `/s/${SCHOOL_SLUG}/p/no-such-page-slicea`,
        `/s/${SCHOOL_SLUG}/no-such-dept-slicea`,
        `/s/${SCHOOL_SLUG}/${DEPT_SLUG}/p/no-such-page-slicea`,
      ]) {
        await page.goto(badTenantRoute);
        await waitForAllLoadingDone(page);
        await expect(page.locator('[data-label="error-go-home"]')).toBeVisible();
        await assertNoVisualOverflow(page);
      }

      // 7C. Network / 500 Retry recovery on /our-teachers, /program, /group/:groupId, and /s/:schoolSlug
      await activateSchoolContext(page, request, SCHOOL_SLUG);

      // /our-teachers 500 -> Retry -> 200
      let failTeachers = true;
      await page.route("**/api/teachers/all-details*", (route) => {
        if (failTeachers) {
          failTeachers = false;
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated teachers 500" }),
          });
        }
        return route.continue();
      });
      await page.goto("/our-teachers");
      await waitForAllLoadingDone(page);
      const teachersRetryBtn = page.locator("main").getByRole("button", { name: /^Retry$/i });
      await expect(teachersRetryBtn).toBeVisible();
      await teachersRetryBtn.click();
      await waitForAllLoadingDone(page);
      expect(await page.locator("main article").count()).toBeGreaterThan(0);
      await page.unroute("**/api/teachers/all-details*");

      // /program 500 -> Retry -> 200
      let failProgram = true;
      await page.route("**/api/groups/all-details*", (route) => {
        if (failProgram) {
          failProgram = false;
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated program 500" }),
          });
        }
        return route.continue();
      });
      await page.goto("/program");
      await waitForAllLoadingDone(page);
      const programRetryBtn = page.locator("main").getByRole("button", { name: /^Retry$/i });
      await expect(programRetryBtn).toBeVisible();
      await programRetryBtn.click();
      await waitForAllLoadingDone(page);
      await page.unroute("**/api/groups/all-details*");

      // /group/:groupId 500 -> Retry -> 200 (and check Return to Program link while in error state)
      const catalogRes = await request.get(`${API_URL}/public/schools/${SCHOOL_SLUG}/catalog`);
      const catalogJson = catalogRes.ok() ? await catalogRes.json().catch(() => null) : null;
      const firstGroupId = catalogJson?.groups?.[0]?.id;
      if (firstGroupId) {
        let failGroup = true;
        await page.route(`**/api/groups/${firstGroupId}/all-details*`, (route) => {
          if (failGroup) {
            failGroup = false;
            return route.fulfill({
              status: 500,
              contentType: "application/json",
              body: JSON.stringify({ message: "Simulated group detail 500" }),
            });
          }
          return route.continue();
        });
        await page.goto(`/group/${firstGroupId}?school=${SCHOOL_SLUG}`);
        await waitForAllLoadingDone(page);
        await expect(page.locator(`main a[href="/program?school=${SCHOOL_SLUG}"]`).last()).toBeVisible();
        const groupRetryBtn = page.locator("main").getByRole("button", { name: /^Retry$/i });
        await expect(groupRetryBtn).toBeVisible();
        await groupRetryBtn.click();
        await waitForAllLoadingDone(page);
        await expect(page.getByText(/session timetable/i)).toBeVisible();
        await page.unroute(`**/api/groups/${firstGroupId}/all-details*`);
      }

      // /s/:schoolSlug 500 -> Try Again -> 200 (plus Go Home button visible)
      let failTenant = true;
      await page.route(`**/api/public/pages/${SCHOOL_SLUG}`, (route) => {
        if (failTenant) {
          failTenant = false;
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated tenant 500" }),
          });
        }
        return route.continue();
      });
      await page.goto(`/s/${SCHOOL_SLUG}`);
      await waitForAllLoadingDone(page);
      await expect(page.getByRole("button", { name: /Go Home/i })).toBeVisible();
      const tenantTryAgainBtn = page.getByRole("button", { name: /Try Again/i });
      await expect(tenantTryAgainBtn).toBeVisible();
      await tenantTryAgainBtn.click();
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="Register as Student"]')).toBeVisible();
      await page.unroute(`**/api/public/pages/${SCHOOL_SLUG}`);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
