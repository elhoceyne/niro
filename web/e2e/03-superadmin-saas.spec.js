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

test.use({ video: "off" });

async function stubReverbWebSocket(page) {
  await page.routeWebSocket(/\/app\/your-reverb-app-key/, (ws) => {
    ws.send(
      JSON.stringify({
        event: "pusher:connection_established",
        data: JSON.stringify({ socket_id: "e2e.1", activity_timeout: 120 }),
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

async function applyLocaleAndTheme(page, { lang = "en", theme = "light" }) {
  await page.evaluate((targetLang) => {
    window.localStorage.setItem("lang", targetLang);
  }, lang);
  await setLocaleAndTheme(page, { lang, theme });
}

test.describe("Superadmin Executive Dashboard, SaaS Multi-Tenant & Financials", () => {
  test.beforeEach(async ({ page }) => {
    await stubReverbWebSocket(page);
  });

  test("1. Dashboard Executive Overview, Recharts tabs, Quick Ops, Brand Kit & TenantSwitcher", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await waitForAllLoadingDone(page);

      // Verify SuperAdminGlobalHub loads by default, then switch to School Dashboard view
      await expect(page.locator('[data-label="dashboard-mode-global"]')).toBeVisible();
      const dashResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/dashboard") &&
          res.request().method() === "GET",
        { timeout: 25_000 }
      );
      await page.locator('[data-label="dashboard-mode-school"]').click();
      const dashRes = await dashResPromise;
      expect(dashRes.status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Executive Overview KPI cards load
      await expect(page.getByText(/Executive Overview/i).first()).toBeVisible();
      await expect(page.getByText("Active Students")).toBeVisible();
      await expect(page.getByText("Financial Balance")).toBeVisible();
      await expect(page.getByText("Cohorts & Faculty")).toBeVisible();
      await expect(page.getByText("School Accounts")).toBeVisible();

      // Toggle Recharts Daily / Weekly / Monthly tabs
      const dailyTab = page.getByRole("tab", { name: "Daily" });
      const weeklyTab = page.getByRole("tab", { name: "Weekly" });
      const monthlyTab = page.getByRole("tab", { name: "Monthly" });

      const dailyOverview = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/overview") &&
          res.url().includes("grouping=day") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await dailyTab.click();
      expect((await dailyOverview).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(dailyTab).toHaveAttribute("aria-selected", "true");

      const monthlyOverview = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/overview") &&
          res.url().includes("grouping=month") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await monthlyTab.click();
      expect((await monthlyOverview).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(monthlyTab).toHaveAttribute("aria-selected", "true");

      await weeklyTab.click();
      await waitForAllLoadingDone(page);
      await expect(weeklyTab).toHaveAttribute("aria-selected", "true");

      // Open a Quick Operations modal from Control Deck & close it
      await page.getByRole("button", { name: /Academic Groups/i }).click();
      const quickDialog = page.getByRole("dialog", { name: "groups" });
      await expect(quickDialog).toBeVisible();
      await waitForAllLoadingDone(page);
      await quickDialog.getByRole("button", { name: "Close" }).click();
      await expect(quickDialog).toBeHidden();
      await waitForAllLoadingDone(page);

      // Open SVG Brand Kit modal from Sidebar & close it
      await page.locator("aside").getByRole("button", { name: /SVG Brand Kit/i }).click();
      const brandDialog = page.getByRole("dialog", { name: /Brand Kit/i });
      await expect(brandDialog).toBeVisible();
      await expect(brandDialog.locator('[aria-label="NIRO."]').first()).toBeVisible();
      await brandDialog.getByRole("button", { name: "Close" }).click();
      await expect(brandDialog).toBeHidden();

      // Switch active school in TenantSwitcher between Niro Algiers Complex and Atlas STEM Academy
      const sidebarSelect = page.locator("aside select").first();
      await expect(sidebarSelect).toBeVisible();
      const schoolOptions = await sidebarSelect.locator("option").evaluateAll((opts) =>
        opts.map((o) => ({ value: o.value, label: o.textContent?.trim() || "" }))
      );
      const niroOpt = schoolOptions.find((o) =>
        /Niro (Flagship|Algiers) Complex/i.test(o.label)
      );
      const atlasOpt = schoolOptions.find((o) => o.label.includes("Atlas STEM Academy"));
      expect(niroOpt, "Seeded Niro Complex must be in TenantSwitcher").toBeTruthy();
      expect(atlasOpt, "Seeded Atlas STEM Academy must be in TenantSwitcher").toBeTruthy();

      const switchToAtlas = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/schools/${atlasOpt.value}/switch`) &&
          res.request().method() === "POST",
        { timeout: 20_000 }
      );
      await sidebarSelect.selectOption(atlasOpt.value);
      expect((await switchToAtlas).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.locator("header")).toContainText("Atlas STEM Academy");

      // Switch back to Niro Complex to leave demo state clean
      const switchToNiro = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/schools/${niroOpt.value}/switch`) &&
          res.request().method() === "POST",
        { timeout: 20_000 }
      );
      await sidebarSelect.selectOption(niroOpt.value);
      expect((await switchToNiro).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.locator("header")).toContainText(niroOpt.label);

      // Visual checks: EN LTR Light (1440px & 390px) and AR RTL Dark (1440px & 390px)
      await assertNoVisualOverflow(page);

      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);

      await applyLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);

      await page.setViewportSize({ width: 1440, height: 900 });
      await assertNoVisualOverflow(page);

      // Restore EN LTR Light
      await applyLocaleAndTheme(page, { lang: "en", theme: "light" });

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("2. /saas/schools: seeded schools visible, validation negative path & full CRUD lifecycle", async ({
    page,
  }) => {
    test.skip(IS_PROD_SAFE, "Skip school creation/deletion mutation in prod-safe mode");
    const diag = attachDiagnostics(page);
    const tempName = `E2E Campus Temp ${Date.now()}`;
    const updatedTagline = "E2E Verified Tagline";
    let createdSchoolId = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      const schoolsLoad = page.waitForResponse(
        (res) => res.url().includes("/api/schools") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto("/saas/schools");
      expect((await schoolsLoad).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Verify both seeded schools appear
      await expect(
        page.getByRole("heading", { name: /Niro (Flagship|Algiers) Complex/i })
      ).toBeVisible();
      await expect(page.getByRole("heading", { name: "Atlas STEM Academy" })).toBeVisible();

      // Open Create modal & test negative client validation (empty school name)
      await page.getByRole("button", { name: /New School Complex/i }).first().click();
      const modal = page.getByRole("dialog", { name: /New School Complex/i });
      await expect(modal).toBeVisible();

      await modal.getByRole("button", { name: /Create School Complex/i }).click();
      await expect(modal.getByRole("alert").first()).toBeVisible();
      await expect(modal.getByText(/School name is required/i).first()).toBeVisible();

      // Fill out create form step-by-step
      await modal.locator("#school-name").fill(tempName);
      await expect(modal.locator("#school-name")).toHaveValue(tempName);
      await modal.locator("#school-tagline").fill("Initial E2E Tagline");
      await modal.locator("#school-plan").selectOption("pro");
      await modal.locator("#school-max-departments").fill("5");
      // Uncheck seed_defaults so creation & cleanup are fast and lean
      const seedCheckbox = modal.getByRole("checkbox", { name: /Seed default/i });
      if (await seedCheckbox.isChecked()) {
        await seedCheckbox.uncheck();
      }
      await page.waitForTimeout(100);

      const createRes = await submitAndAwaitResponse(page, {
        button: modal.getByRole("button", { name: /Create School Complex/i }),
        urlPattern: /\/api\/schools$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdBody = await createRes.json();
      createdSchoolId = createdBody?.id ?? createdBody?.data?.id ?? null;

      await expect(modal).toBeHidden();
      const createdCard = page.locator("article").filter({ hasText: tempName });
      await expect(createdCard).toBeVisible();

      // Edit the temporary school
      await createdCard.getByRole("button", { name: /Edit/i }).click();
      const editModal = page.getByRole("dialog", { name: /Edit School Complex/i });
      await expect(editModal).toBeVisible();
      await editModal.locator("#school-tagline").fill(updatedTagline);
      await expect(editModal.locator("#school-tagline")).toHaveValue(updatedTagline);
      await page.waitForTimeout(100);

      await submitAndAwaitResponse(page, {
        button: editModal.getByRole("button", { name: /Save Changes/i }),
        urlPattern: new RegExp(`/api/schools/${createdSchoolId}$`),
        method: "PUT",
        expectedStatus: [200],
      });
      await expect(editModal).toBeHidden();
      await expect(createdCard).toContainText(updatedTagline);

      // Delete the temporary school via UI and confirm AlertDialog
      await createdCard.getByRole("button", { name: /Delete/i }).click();
      const confirmBtn = page.locator('[data-label="niro-alert-confirm"]');
      await expect(confirmBtn).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: confirmBtn,
        urlPattern: new RegExp(`/api/schools/${createdSchoolId}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      createdSchoolId = null;

      await expect(page.locator("article").filter({ hasText: tempName })).toHaveCount(0);

      // Switch back to seeded Niro Complex so active tenant stays clean
      const niroCard = page.locator("article").filter({ hasText: /Niro (Flagship|Algiers) Complex/i });
      const switchBtn = niroCard.getByRole("button", { name: /Switch Active/i });
      if (await switchBtn.isVisible().catch(() => false)) {
        await submitAndAwaitResponse(page, {
          button: switchBtn,
          urlPattern: /\/api\/schools\/[^/]+\/switch/,
          method: "POST",
          expectedStatus: [200],
        });
      }

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      if (createdSchoolId) {
        const token = await page.evaluate(() => localStorage.getItem("token")).catch(() => null);
        if (token) {
          await page.request
            .delete(`${API_URL}/schools/${createdSchoolId}`, {
              headers: { Authorization: `Bearer ${token}` },
            })
            .catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  test("3. /saas/departments, /saas/pages, /builder/:pageId (read-only + 404 negative check)", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [404] });
    try {
      await loginViaUI(page, ACTORS.superAdmin);

      // 3a. /saas/departments
      const deptsPromise = page.waitForResponse(
        (res) => res.url().includes("/departments") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto("/saas/departments");
      expect((await deptsPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.getByRole("heading", { name: "Departments", exact: true }).first()).toBeVisible();
      await expect(page.getByRole("link", { name: /Edit Landing Page/i }).first()).toBeVisible();
      await assertNoVisualOverflow(page);

      // 3b. /saas/pages
      const pagesPromise = page.waitForResponse(
        (res) => res.url().includes("/landing-pages") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto("/saas/pages");
      expect((await pagesPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.getByRole("heading", { name: "Landing Builder" })).toBeVisible();
      const firstBuilderLink = page.getByRole("link", { name: /Open Elementor Builder/i }).first();
      await expect(firstBuilderLink).toBeVisible();
      const builderHref = await firstBuilderLink.getAttribute("href");
      expect(builderHref).toMatch(/^\/builder\/[^/]+/);

      // Toggle table view & back to card view
      await page.getByRole("button", { name: "Table view" }).click();
      await expect(page.locator("table").first()).toBeVisible();
      await assertNoVisualOverflow(page);
      await page.getByRole("button", { name: "Card view" }).click();

      // 3c. Open Builder editor on a seeded page (read-only/non-destructive check)
      const editorPageLoad = page.waitForResponse(
        (res) =>
          /\/api\/landing-pages\/[^/]+$/.test(res.url()) && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await firstBuilderLink.click();
      expect((await editorPageLoad).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.getByRole("button", { name: "Save Draft" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Publish" })).toBeVisible();
      await expect(page.getByRole("tab", { name: "Elements" })).toBeVisible();
      await expect(page.getByRole("tab", { name: "Inspector" })).toBeVisible();
      await expect(page.getByRole("tab", { name: "Site" })).toBeVisible();

      // Navigate back cleanly
      await page.getByRole("button", { name: /Pages/i }).first().click();
      await page.waitForURL(/\/saas\/pages/);
      await waitForAllLoadingDone(page);

      // 3d. Negative path: non-existent page ID in Builder shows 404 alert dialog & error banner without crash
      await page.goto("/builder/999999");
      const notFoundOk = page.locator('[data-label="niro-alert-confirm"], .swal2-confirm').first();
      await expect(notFoundOk).toBeVisible({ timeout: 20_000 });
      await notFoundOk.click();
      // In React StrictMode dev builds a second queued 404 alert can appear once the first is dismissed
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (await notFoundOk.isVisible({ timeout: 800 }).catch(() => false)) {
          await notFoundOk.click();
        }
      }
      await waitForAllLoadingDone(page);
      await expect(page.getByRole("alert")).toBeVisible();
      await expect(page.getByRole("link", { name: /Back to Pages/i })).toBeVisible();

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("4. /saas/ai-agent: Config & FAQs, Playground trace, Analytics & Kill Switches", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.superAdmin);

      const aiConfigLoad = page.waitForResponse(
        (res) => /\/api\/schools\/[^/]+\/ai-agent$/.test(res.url()) && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto("/saas/ai-agent");
      expect((await aiConfigLoad).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Config & FAQs tab
      await expect(page.getByRole("tab", { name: /Config/i })).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await expect(page.locator("#ai-name")).toBeVisible();
      await expect(page.getByText("Custom Zero-Token FAQ Builder")).toBeVisible();

      // Negative validation check on Config form (clear required name, submit -> shows error, then Reset)
      const originalName = await page.locator("#ai-name").inputValue();
      await page.locator("#ai-name").fill("");
      await page.getByRole("button", { name: "Save Configuration" }).click();
      await expect(page.getByRole("alert").first()).toBeVisible();
      await page.getByRole("button", { name: "Reset" }).click();
      await expect(page.locator("#ai-name")).toHaveValue(originalName);

      // Playground tab: send test prompt -> wait POST /api/schools/:id/ai-agent/test
      await page.getByRole("tab", { name: /Playground/i }).click();
      await expect(page.getByText("4-Stage Orchestrator Trace").first()).toBeVisible();

      const promptInput = page.getByPlaceholder(/Ask as a visitor/i);
      await promptInput.fill("Salam");
      await expect(promptInput).toHaveValue("Salam");

      const testRes = await submitAndAwaitResponse(page, {
        button: page.getByRole("button", { name: "Send" }),
        urlPattern: /\/api\/schools\/[^/]+\/ai-agent\/test/,
        method: "POST",
        expectedStatus: [200],
      });
      const testJson = await testRes.json();
      expect(testJson?.reply ?? testJson?.routing).toBeTruthy();
      await expect(page.getByText(/Stage 0 [·—-] Pre-Filter/)).toBeVisible();
      await expect(page.getByText(/Stage 3 [·—-] Gemini Telemetry/)).toBeVisible();

      // Analytics tab
      const analyticsLoad = page.waitForResponse(
        (res) =>
          /\/api\/schools\/[^/]+\/ai-agent\/analytics/.test(res.url()) &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.getByRole("tab", { name: /Analytics/i }).click();
      expect((await analyticsLoad).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.getByText("Total Queries")).toBeVisible();
      await expect(page.getByText("Recent Message Telemetry")).toBeVisible();

      // Kill Switches tab + negative empty validation on Tier 3 block form
      await page.getByRole("tab", { name: /Kill Switches/i }).click();
      await expect(page.getByText("Tier 1: Global Platform Kill Switch")).toBeVisible();
      await expect(page.getByText(/Tier 2: School Kill Switch/i)).toBeVisible();
      await expect(page.getByText("Tier 3: Block User / Visitor")).toBeVisible();

      await page.getByRole("button", { name: /Block User AI Access/i }).click();
      await expect(page.getByRole("alert").first()).toBeVisible();

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("5. /financials, /stats, /users: tables/charts load cleanly in EN LTR Light & AR RTL Dark", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.superAdmin);

      // 5a. /financials + sub-routes (/financials/expenses, /financials/checkouts, /financials/fees, /financials/transactions)
      await page.goto("/financials");
      await waitForAllLoadingDone(page);
      await expect(page.getByText("Financials Per Employee")).toBeVisible();
      await assertNoVisualOverflow(page);

      await page.goto("/financials/expenses");
      await waitForAllLoadingDone(page);
      await expect(page.getByRole("heading", { name: "Expenses", exact: true })).toBeVisible();
      await assertNoVisualOverflow(page);

      // 5b. /stats
      const statsOverview = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/overview") &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto("/stats");
      expect((await statsOverview).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.getByText(/Employee'?s? Daily Budget Expenditure/i)).toBeVisible();
      await page.getByRole("button", { name: /Switch to line chart/i }).click();
      await expect(page.getByRole("button", { name: /Switch to bar chart/i })).toBeVisible();
      await assertNoVisualOverflow(page);

      // Check AR RTL Dark on /stats (Desktop 1440px and Mobile 390px)
      await applyLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);
      await page.setViewportSize({ width: 1440, height: 900 });

      // 5c. /users in AR RTL Dark and EN LTR Light + UserForm negative validation
      await page.goto("/users");
      await waitForAllLoadingDone(page);
      await expect(page.locator("table").first()).toBeVisible();
      await assertNoVisualOverflow(page);

      await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);

      // Test negative validation on UserForm modal (empty submit)
      await page.getByRole("button", { name: /Add User/i }).click();
      const userModal = page.getByRole("dialog", { name: "User Form" });
      await expect(userModal).toBeVisible();
      await userModal.getByRole("button", { name: "Save" }).click();
      await expect(userModal.getByRole("alert").first()).toBeVisible();
      await userModal.getByRole("button", { name: "Close", exact: true }).click();
      await expect(userModal).toBeHidden();

      // Mobile 390px check on /users
      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
