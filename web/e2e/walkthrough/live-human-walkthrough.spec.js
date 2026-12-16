import {
  ACTORS,
  attachDiagnostics,
  expect,
  test,
  waitForAllLoadingDone,
} from "../helpers/fixtures.js";

const HUMAN_TYPE_DELAY = Number(process.env.HUMAN_TYPE_DELAY ?? 65);
const HUMAN_AFTER_FILL_MS = Number(process.env.HUMAN_AFTER_FILL_MS ?? 1800);
const HUMAN_AFTER_SUBMIT_MS = Number(process.env.HUMAN_AFTER_SUBMIT_MS ?? 2500);
const HUMAN_AFTER_NAV_MS = Number(process.env.HUMAN_AFTER_NAV_MS ?? 2400);
const HUMAN_CLICK_PAUSE_MS = Number(process.env.HUMAN_CLICK_PAUSE_MS ?? 800);

async function humanPause(page, ms) {
  if (ms > 0) {
    await page.waitForTimeout(ms);
  }
}

async function humanClick(page, locator) {
  const target = locator.first();
  await expect(target).toBeVisible({ timeout: 20_000 });
  await target.scrollIntoViewIfNeeded();
  await target.hover();
  await humanPause(page, HUMAN_CLICK_PAUSE_MS);
  await target.click();
}

async function humanType(page, locator, text) {
  const target = locator.first();
  await humanClick(page, target);
  await target.fill("");
  await target.pressSequentially(text, { delay: HUMAN_TYPE_DELAY });
}

async function humanInspectPage(page) {
  await waitForAllLoadingDone(page, 25_000);
  const firstHalf = Math.round(HUMAN_AFTER_NAV_MS * 0.5);
  const secondHalf = Math.max(0, HUMAN_AFTER_NAV_MS - firstHalf);
  await humanPause(page, firstHalf);
  await page.evaluate(() => {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (maxScroll > 60) {
      window.scrollTo({ top: Math.min(350, maxScroll), behavior: "smooth" });
    }
  });
  await humanPause(page, secondHalf);
  await page.evaluate(() => {
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}

async function humanClickSidebar(page, href) {
  const link = page.locator(`aside[aria-label="Sidebar navigation"] a[href="${href}"]`).first();
  await humanClick(page, link);
  await page.waitForURL((url) => url.pathname === href, { timeout: 25_000 });
  await humanInspectPage(page);
}

async function humanClickSidebarIfVisible(page, href) {
  const link = page.locator(`aside[aria-label="Sidebar navigation"] a[href="${href}"]`).first();
  if (await link.isVisible().catch(() => false)) {
    await humanClickSidebar(page, href);
    return true;
  }
  return false;
}

async function humanLogin(page, actor) {
  if (new URL(page.url()).pathname !== "/login") {
    const loginNavLink = page.locator('header a[href="/login"]').first();
    await humanClick(page, loginNavLink);
    await page.waitForURL((url) => url.pathname === "/login", { timeout: 25_000 });
    await humanInspectPage(page);
  } else {
    await waitForAllLoadingDone(page, 20_000);
  }

  await humanType(page, page.locator("#login-email"), actor.email);
  await humanType(page, page.locator("#login-password"), actor.password);

  // Explicit human pause after filling form so values can be read before clicking submit
  await humanPause(page, HUMAN_AFTER_FILL_MS);

  const submitBtn = page.locator('form button[type="submit"]').first();
  await expect(submitBtn).toBeVisible();
  await submitBtn.scrollIntoViewIfNeeded();
  await submitBtn.hover();
  await humanPause(page, HUMAN_CLICK_PAUSE_MS);

  const loginResPromise = page.waitForResponse(
    (res) => res.url().includes("/api/login") && res.request().method() === "POST",
    { timeout: 25_000 }
  );
  await submitBtn.click();
  const loginRes = await loginResPromise;
  expect(loginRes.status(), `Login failed for ${actor.email}`).toBe(200);

  // Wait after submit, then wait for redirect and inspect landed dashboard
  await humanPause(page, HUMAN_AFTER_SUBMIT_MS);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 25_000 });
  await humanInspectPage(page);
}

async function humanLogout(page) {
  const accountBtn = page
    .locator('header button[aria-haspopup="menu"][aria-label*="Account" i]')
    .first();
  await humanClick(page, accountBtn);

  const logoutItem = page.locator('a[role="menuitem"][href="/logout"]').first();
  await humanClick(page, logoutItem);

  await page.waitForURL((url) => url.pathname === "/login" || url.pathname === "/", {
    timeout: 25_000,
  });
  await waitForAllLoadingDone(page, 20_000);
  await humanPause(page, HUMAN_AFTER_NAV_MS);
}

test.describe("Live Human-Paced UI Walkthrough (No Direct URL Jumps)", () => {
  test("Walk through Guest, Super Admin, School Admin, Staff, Teacher, Parent, and Student via real UI navigation", async ({
    page,
  }) => {
    test.setTimeout(1_800_000);
    const diag = attachDiagnostics(page);

    try {
      // =====================================================================
      // 1. GUEST / PUBLIC (only page.goto in the entire walkthrough)
      // =====================================================================
      await page.goto("/");
      await humanInspectPage(page);

      const monthlyBtn = page.locator('[data-label="landing-billing-monthly"]');
      const annualBtn = page.locator('[data-label="landing-billing-annual"]');
      const usdBtn = page.locator('[data-label="landing-currency-usd"]');
      const dzdBtn = page.locator('[data-label="landing-currency-dzd"]');

      await humanClick(page, monthlyBtn);
      await humanClick(page, usdBtn);
      await humanClick(page, annualBtn);
      await humanClick(page, dzdBtn);

      const brandKitBtn = page.getByRole("button", { name: /brand kit/i }).first();
      await humanClick(page, brandKitBtn);
      const brandDialog = page.getByRole("dialog").first();
      await expect(brandDialog).toBeVisible();
      await humanPause(page, HUMAN_AFTER_NAV_MS);
      await humanClick(page, brandDialog.getByRole("button", { name: /close/i }));
      await expect(brandDialog).toBeHidden();

      // Navigate via Navbar -> /about -> /contact -> fill inquiry (no submit on live) -> /login
      await humanClick(page, page.locator('header a[href="/about"]').first());
      await page.waitForURL((u) => u.pathname === "/about", { timeout: 20_000 });
      await humanInspectPage(page);

      await humanClick(page, page.locator('header a[href="/contact"]').first());
      await page.waitForURL((u) => u.pathname === "/contact", { timeout: 20_000 });
      await humanInspectPage(page);

      await humanType(page, page.locator("#contact-firstname"), "Nabil");
      await humanType(page, page.locator("#contact-lastname"), "Benali");
      await humanType(page, page.locator("#contact-phone"), "0550123456");
      await humanType(page, page.locator("#contact-email"), "demo.visitor@niro.test");
      await humanType(
        page,
        page.locator("#contact-message"),
        "Requesting a guided campus walkthrough for our multi-department school."
      );
      await humanPause(page, HUMAN_AFTER_FILL_MS);

      // =====================================================================
      // 2. NIRO SUPER ADMIN
      // =====================================================================
      await humanLogin(page, ACTORS.superAdmin);

      const schoolTab = page.locator('[data-label="dashboard-mode-school"]');
      const globalTab = page.locator('[data-label="dashboard-mode-global"]');
      if (await schoolTab.isVisible().catch(() => false)) {
        await humanClick(page, schoolTab);
        await humanInspectPage(page);
      }
      if (await globalTab.isVisible().catch(() => false)) {
        await humanClick(page, globalTab);
        await humanInspectPage(page);
      }

      await humanClickSidebar(page, "/saas/platform");
      for (const tabLabel of [
        "niro-tab-plans",
        "niro-tab-employees",
        "niro-tab-expenses",
        "niro-tab-financials",
      ]) {
        const tabBtn = page.locator(`[data-label="${tabLabel}"]`).first();
        if (await tabBtn.isVisible().catch(() => false)) {
          await humanClick(page, tabBtn);
          await humanPause(page, Math.round(HUMAN_AFTER_NAV_MS * 0.6));
        }
      }

      for (const path of [
        "/saas/schools",
        "/saas/departments",
        "/saas/pages",
        "/saas/ai-agent",
        "/elearn/dashboard",
        "/elearn/courses",
        "/elearn/whiteboards",
        "/elearn/meetings",
        "/financials",
        "/financials/transactions",
        "/financials/expenses",
        "/stats",
        "/news",
        "/profile",
        "/settings",
        "/inbox",
      ]) {
        await humanClickSidebar(page, path);
      }

      await humanLogout(page);

      // =====================================================================
      // 3. SCHOOL ADMIN (Niro Flagship Complex)
      // =====================================================================
      await humanLogin(page, ACTORS.school1Admin);

      // Open Principal Desk from Navbar, inspect portals, close back to /dashboard
      await humanClick(page, page.locator('header a[href="/principal-desk"]').first());
      await page.waitForURL((u) => u.pathname === "/principal-desk", { timeout: 25_000 });
      await humanInspectPage(page);

      for (const portalTab of [
        "desk-portal-dawarat",
        "desk-portal-library",
        "desk-portal-elearn",
        "desk-portal-school",
      ]) {
        const tabEl = page.locator(`[data-label="${portalTab}"]`).first();
        if (await tabEl.isVisible().catch(() => false)) {
          await humanClick(page, tabEl);
          await humanPause(page, Math.round(HUMAN_AFTER_NAV_MS * 0.7));
        }
      }

      await humanClick(page, page.locator('[data-label="close-principal-desk"]').first());
      await page.waitForURL((u) => u.pathname === "/dashboard", { timeout: 25_000 });
      await humanInspectPage(page);

      for (const path of [
        "/students",
        "/teachers",
        "/parents",
        "/levels",
        "/groups",
        "/sessions",
        "/attendance",
        "/exams",
        "/library/dashboard",
        "/library/products",
        "/library/orders",
        "/dawarat/dashboard",
        "/dawarat/amphitheaters",
        "/dawarat/tickets",
      ]) {
        await humanClickSidebar(page, path);
      }

      if (await humanClickSidebarIfVisible(page, "/elearn/dashboard")) {
        await humanClickSidebar(page, "/elearn/courses");
        await humanClickSidebar(page, "/elearn/whiteboards");
        await humanClickSidebar(page, "/elearn/meetings");
      }

      await humanClickSidebar(page, "/users");

      await humanLogout(page);

      // =====================================================================
      // 4. SCHOOL STAFF (Campus Staff)
      // =====================================================================
      await humanLogin(page, ACTORS.employee);

      await humanClick(page, page.locator('header a[href="/principal-desk"]').first());
      await page.waitForURL((u) => u.pathname === "/principal-desk", { timeout: 25_000 });
      await humanInspectPage(page);

      await humanClick(page, page.locator('[data-label="close-principal-desk"]').first());
      await page.waitForURL((u) => u.pathname === "/dashboard", { timeout: 25_000 });
      await humanInspectPage(page);

      await humanLogout(page);

      // =====================================================================
      // 5. TEACHER
      // =====================================================================
      await humanLogin(page, ACTORS.teacher1);

      for (const path of ["/groups", "/sessions", "/attendance", "/exams"]) {
        await humanClickSidebar(page, path);
      }

      await humanLogout(page);

      // =====================================================================
      // 6. PARENT
      // =====================================================================
      await humanLogin(page, ACTORS.parent1);

      for (const path of ["/parent-portal", "/inbox"]) {
        await humanClickSidebar(page, path);
      }

      await humanLogout(page);

      // =====================================================================
      // 7. STUDENT
      // =====================================================================
      await humanLogin(page, ACTORS.student1);

      await humanClickSidebar(page, "/my-portal");
      for (const tabLabel of [
        "my-portal-tab-library",
        "my-portal-tab-dawarat",
        "my-portal-tab-elearn",
        "my-portal-tab-groups",
      ]) {
        const tabEl = page.locator(`[data-label="${tabLabel}"]`).first();
        if (await tabEl.isVisible().catch(() => false)) {
          await humanClick(page, tabEl);
          await humanPause(page, Math.round(HUMAN_AFTER_NAV_MS * 0.6));
        }
      }

      for (const path of [
        "/groups",
        "/my-checkouts",
        "/my-exams",
        "/my-receipts",
      ]) {
        await humanClickSidebar(page, path);
      }
      await humanClickSidebarIfVisible(page, "/elearn/dashboard");

      await humanLogout(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
