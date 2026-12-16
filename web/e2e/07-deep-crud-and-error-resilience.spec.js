import { expect, test } from "@playwright/test";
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
        data: JSON.stringify({ socket_id: "e2e.7", activity_timeout: 120 }),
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
    window.localStorage.setItem("i18nextLng", targetLang);
  }, lang);
  await setLocaleAndTheme(page, { lang, theme });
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

async function activatePublicSchool(page, request, slug = "niro-complex") {
  const res = await request.get(`${API_URL}/public/schools?perPage=all`);
  if (!res.ok()) return null;
  const json = await res.json().catch(() => null);
  const schools = Array.isArray(json) ? json : json?.data || [];
  const school = schools.find((s) => s.slug === slug) || schools[0];
  if (!school?.id) return null;
  await page.addInitScript((sid) => {
    window.localStorage.setItem("active_school_id", String(sid));
  }, school.id);
  return school;
}

test.describe("07 - Deep CRUD, Error/Retry Resilience & 4-Mode Matrix", () => {
  test.beforeEach(async ({ page }) => {
    await stubReverbWebSocket(page);
  });

  test("1a. /library: 500 error banner + Retry button recovers catalog cleanly", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });
    let failProducts = true;

    try {
      await activatePublicSchool(page, request, "niro-complex");
      await page.route("**/api/products*", async (route) => {
        if (failProducts && route.request().method() === "GET") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated products outage" }),
          });
        }
        return route.continue();
      });

      const failedResPromise = page.waitForResponse(
        (res) => res.url().includes("/api/products") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto("/library");
      expect((await failedResPromise).status()).toBe(500);

      // Strict check: inline error banner and Retry button should render without a blocking modal
      const retryBtn = page.getByRole("button", { name: /^Retry$/i });
      await expect(page.getByText(/Could not load library items/i)).toBeVisible({ timeout: 5_000 });
      await expect(retryBtn).toBeVisible({ timeout: 5_000 });

      // Unblock and click Retry
      failProducts = false;
      const recoveryPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/products") &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      expect((await recoveryPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.locator("main article, main h3").first()).toBeVisible();
      await expect(page.locator('main [role="alert"]')).toHaveCount(0);
      await expect(page.getByText(/Could not load library items/i)).toHaveCount(0);
      diag.assertClean();
    } finally {
      await page.unroute("**/api/products*").catch(() => {});
      diag.dispose();
    }
  });

  test("1b. /dawarat: 500 error banner + Retry button recovers workshops cleanly", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });
    let failDawarat = true;

    try {
      await activatePublicSchool(page, request, "niro-complex");
      await page.route("**/api/dawarat/all-details*", async (route) => {
        if (failDawarat && route.request().method() === "GET") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated dawarat outage" }),
          });
        }
        return route.continue();
      });

      const failedResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/dawarat/all-details") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto("/dawarat");
      expect((await failedResPromise).status()).toBe(500);
      await waitForAllLoadingDone(page);

      const retryBtn = page.getByRole("button", { name: /^Retry$/i });
      await expect(page.getByText(/Could not load workshops/i)).toBeVisible();
      await expect(retryBtn).toBeVisible();

      failDawarat = false;
      const recoveryPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/dawarat/all-details") &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      expect((await recoveryPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.locator("main article, main h3").first()).toBeVisible();
      await expect(page.locator('main [role="alert"]')).toHaveCount(0);
      await expect(page.getByText(/Could not load workshops/i)).toHaveCount(0);
      diag.assertClean();
    } finally {
      await page.unroute("**/api/dawarat/all-details*").catch(() => {});
      diag.dispose();
    }
  });

  test("1c. /news (Super Admin): 500 error banner + Retry button recovers posts cleanly", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });
    let failPosts = true;

    try {
      await loginViaUI(page, ACTORS.superAdmin);

      await page.route("**/api/posts*", async (route) => {
        if (failPosts && route.request().method() === "GET") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated posts outage" }),
          });
        }
        return route.continue();
      });

      const failedResPromise = page.waitForResponse(
        (res) => res.url().includes("/api/posts") && res.request().method() === "GET",
        { timeout: 20_000 }
      );
      await page.goto("/news");
      expect((await failedResPromise).status()).toBe(500);

      const retryBtn = page.getByRole("button", { name: /^Retry$/i });
      await expect(page.locator('main [role="alert"]').first()).toBeVisible({ timeout: 5_000 });
      await expect(retryBtn).toBeVisible({ timeout: 5_000 });

      failPosts = false;
      const recoveryPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/posts") &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      expect((await recoveryPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.locator("main article, main h3").first()).toBeVisible();
      await expect(page.locator('main [role="alert"]')).toHaveCount(0);
      diag.assertClean();
    } finally {
      await page.unroute("**/api/posts*").catch(() => {});
      diag.dispose();
    }
  });

  test("1d. /dashboard (Super Admin): independent 500 on /api/statistics/overview leaves KPI cards intact & Cash Flow Retry recovers", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [500] });
    let failOverview = true;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await waitForAllLoadingDone(page);

      await page.route("**/api/statistics/overview*", async (route) => {
        if (failOverview && route.request().method() === "GET") {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated cashflow overview outage" }),
          });
        }
        return route.continue();
      });

      const dashPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/dashboard") && res.request().method() === "GET",
        { timeout: 25_000 }
      );
      const overviewPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/overview") && res.request().method() === "GET",
        { timeout: 25_000 }
      );

      await page.locator('[data-label="dashboard-mode-school"]').click();
      expect((await dashPromise).status()).toBe(200);
      expect((await overviewPromise).status()).toBe(500);

      // KPI cards must load independently even while overview fails
      await expect(page.getByText("Active Students")).toBeVisible();
      await expect(page.getByText("Financial Balance")).toBeVisible();
      await expect(page.getByText("Cohorts & Faculty")).toBeVisible();
      await expect(page.getByText("School Accounts")).toBeVisible();

      // Cash Flow panel should display its own FormErrorBanner + Retry without blocking modal
      const retryBtn = page.getByRole("button", { name: /^Retry$/i });
      await expect(page.locator('main [role="alert"]').first()).toBeVisible({ timeout: 5_000 });
      await expect(retryBtn).toBeVisible({ timeout: 5_000 });

      failOverview = false;
      const recoveryPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/statistics/overview") &&
          res.request().method() === "GET" &&
          res.status() === 200,
        { timeout: 20_000 }
      );
      await retryBtn.click();
      expect((await recoveryPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.locator('main [role="alert"]')).toHaveCount(0);
      await expect(page.locator(".recharts-responsive-container").first()).toBeVisible();
      diag.assertClean();
    } finally {
      await page.unroute("**/api/statistics/overview*").catch(() => {});
      diag.dispose();
    }
  });

  test("1e. / walkthrough form: 600ms slow-network aria-busy/disabled double-submit guard & cleanup", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Skip contact creation mutation in prod-safe mode");
    const diag = attachDiagnostics(page);
    let createdContactId = null;
    let contactPostCount = 0;

    try {
      await page.goto("/");
      await waitForAllLoadingDone(page);

      const walkthroughSection = page.locator("#niro-contact");
      await walkthroughSection.scrollIntoViewIfNeeded();
      const walkthroughForm = walkthroughSection.locator("form");
      const submitBtn = walkthroughForm.locator('button[type="submit"]');

      const ts = Date.now();
      const orgName = `E2E SlowNet Campus ${ts}`;
      await walkthroughForm.locator("input").nth(0).fill(orgName);
      await walkthroughForm.locator('input[type="email"]').fill(`e2e-slow-${ts}@niro.test`);
      await walkthroughForm.locator("input").nth(2).fill("0550987654");
      await walkthroughForm.locator("select").last().selectOption("2-3");

      await page.route("**/api/contacts*", async (route) => {
        if (route.request().method() === "POST") {
          contactPostCount += 1;
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
        return route.continue();
      });

      const postPromise = page.waitForResponse(
        (res) => res.url().includes("/api/contacts") && res.request().method() === "POST",
        { timeout: 25_000 }
      );

      await submitBtn.click();
      await expect(submitBtn).toHaveAttribute("aria-busy", "true");
      await expect(submitBtn).toBeDisabled();

      // Attempt second click while disabled/busy -> must not trigger a second POST
      await submitBtn.click({ force: true });

      const postRes = await postPromise;
      expect([200, 201]).toContain(postRes.status());
      const body = await postRes.json().catch(() => null);
      createdContactId = body?.id || body?.data?.id || null;

      expect(contactPostCount).toBe(1);
      await expect(walkthroughForm.getByText(orgName)).toBeVisible();
      diag.assertClean();
    } finally {
      await page.unroute("**/api/contacts*").catch(() => {});
      if (createdContactId) {
        await request.delete(`${API_URL}/contacts/${createdContactId}`).catch(() => {});
      }
      diag.dispose();
    }
  });

  test("2a. /levels CRUD (Super Admin): empty validation, create, reload persistence, edit, delete & cleanup", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    const targetEdu = "high school";
    const targetYear = "2";
    const createSpecialty = "philosophy";
    const updatedSpecialty = "literature";

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await page.goto("/levels");
      await waitForAllLoadingDone(page);

      // Clean up any leftover test level before starting
      if (!IS_PROD_SAFE) {
        const headers = await getTenantHeaders(page);
        await page.evaluate(
          async ({ apiUrl, headers, targetEdu, targetYear, createSpecialty, updatedSpecialty }) => {
            const res = await fetch(`${apiUrl}/levels?perPage=50`, { headers });
            const json = await res.json().catch(() => null);
            const list = Array.isArray(json) ? json : json?.data || [];
            for (const lvl of list) {
              if (
                lvl.education === targetEdu &&
                String(lvl.year) === targetYear &&
                (lvl.specialty === createSpecialty || lvl.specialty === updatedSpecialty)
              ) {
                await fetch(`${apiUrl}/levels/${lvl.id}`, { method: "DELETE", headers });
              }
            }
          },
          { apiUrl: API_URL, headers, targetEdu, targetYear, createSpecialty, updatedSpecialty }
        );
        await page.reload({ waitUntil: "domcontentloaded" });
        await waitForAllLoadingDone(page);
      }

      // Open Add Level modal and test empty validation
      await page.getByRole("button", { name: /^Add/i }).click();
      const levelDialog = page.getByRole("dialog", { name: "Level Form" });
      await expect(levelDialog).toBeVisible();

      await levelDialog.locator('button[type="submit"]').click();
      await expect(
        levelDialog.locator('p[role="alert"]').filter({ hasText: /Education is required/i })
      ).toBeVisible();
      await expect(
        levelDialog.locator('p[role="alert"]').filter({ hasText: /Year is required/i })
      ).toBeVisible();

      if (!IS_PROD_SAFE) {
        await levelDialog.locator("#level-education").selectOption(targetEdu);
        await levelDialog.locator("#level-year").selectOption(targetYear);
        await levelDialog.locator("#level-specialty").selectOption(createSpecialty);

        await submitAndAwaitResponse(page, {
          button: levelDialog.locator('button[type="submit"]'),
          urlPattern: /\/api\/levels$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        await expect(levelDialog).toBeHidden();

        // Reload page and confirm persisted in DB
        await page.reload({ waitUntil: "domcontentloaded" });
        await waitForAllLoadingDone(page);

        const searchInput = page.locator("#levels-search");
        await searchInput.fill(createSpecialty);
        await waitForAllLoadingDone(page);

        const createdRow = page
          .locator("tbody tr")
          .filter({ hasText: targetEdu })
          .filter({ hasText: createSpecialty })
          .first();
        await expect(createdRow).toBeVisible();

        // Edit temporary level
        await createdRow.getByRole("button", { name: "Edit level" }).click();
        await expect(levelDialog).toBeVisible();
        await levelDialog.locator("#level-specialty").selectOption(updatedSpecialty);

        await submitAndAwaitResponse(page, {
          button: levelDialog.locator('button[type="submit"]'),
          urlPattern: /\/api\/levels\/[^/]+$/,
          method: "PUT",
          expectedStatus: [200],
        });
        await expect(levelDialog).toBeHidden();

        await searchInput.fill(updatedSpecialty);
        await waitForAllLoadingDone(page);

        const updatedRow = page
          .locator("tbody tr")
          .filter({ hasText: targetEdu })
          .filter({ hasText: updatedSpecialty })
          .first();
        await expect(updatedRow).toBeVisible();

        // Delete temporary level via UI and confirm AlertDialog
        await updatedRow.getByRole("button", { name: "Delete level" }).click();
        const confirmBtn = page.locator('[data-label="niro-alert-confirm"]');
        await expect(confirmBtn).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: confirmBtn,
          urlPattern: /\/api\/levels\/[^/]+$/,
          method: "DELETE",
          expectedStatus: [200, 204],
        });
        await waitForAllLoadingDone(page);

        await expect(
          page
            .locator("tbody tr")
            .filter({ hasText: targetEdu })
            .filter({ hasText: updatedSpecialty })
        ).toHaveCount(0);
      } else {
        await levelDialog.getByRole("button", { name: "Close", exact: true }).click();
      }

      diag.assertClean();
    } finally {
      if (!IS_PROD_SAFE) {
        const headers = await getTenantHeaders(page).catch(() => null);
        if (headers?.Authorization && !headers.Authorization.endsWith("null")) {
          await page
            .evaluate(
              async ({
                apiUrl,
                headers,
                targetEdu,
                targetYear,
                createSpecialty,
                updatedSpecialty,
              }) => {
                const res = await fetch(`${apiUrl}/levels?perPage=50`, { headers });
                const json = await res.json().catch(() => null);
                const list = Array.isArray(json) ? json : json?.data || [];
                for (const lvl of list) {
                  if (
                    lvl.education === targetEdu &&
                    String(lvl.year) === targetYear &&
                    (lvl.specialty === createSpecialty || lvl.specialty === updatedSpecialty)
                  ) {
                    await fetch(`${apiUrl}/levels/${lvl.id}`, { method: "DELETE", headers });
                  }
                }
              },
              {
                apiUrl: API_URL,
                headers,
                targetEdu,
                targetYear,
                createSpecialty,
                updatedSpecialty,
              }
            )
            .catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  test("2b. /groups CRUD (Super Admin): empty validation, create, verify visible, delete & cleanup", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    const ts = Date.now();
    const groupName = `E2E Group ${ts}`;
    let createdGroupId = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await page.goto("/groups");
      await waitForAllLoadingDone(page);

      await page.getByRole("button", { name: /^Add/i }).click();
      const groupDialog = page.getByRole("dialog", { name: "Group Form" });
      await expect(groupDialog).toBeVisible();

      // Empty validation
      await groupDialog.locator('button[type="submit"]').click();
      await expect(
        groupDialog.locator('p[role="alert"]').filter({ hasText: /Name is required/i })
      ).toBeVisible();
      await expect(
        groupDialog.locator('p[role="alert"]').filter({ hasText: /Teacher is required/i })
      ).toBeVisible();
      await expect(
        groupDialog.locator('p[role="alert"]').filter({ hasText: /Level is required/i })
      ).toBeVisible();

      if (!IS_PROD_SAFE) {
        await groupDialog.locator("#group-name").fill(groupName);
        await groupDialog.locator("#group-annex").fill("city center");

        // Select first teacher
        await groupDialog.locator('[data-label="group-teacher-trigger"]').click();
        const firstTeacherOpt = groupDialog.locator('[data-label="group-teacher-menu"] button[role="option"]').first();
        await expect(firstTeacherOpt).toBeVisible();
        await firstTeacherOpt.click();

        // Select first module
        await groupDialog.locator('[data-label="group-module-trigger"]').click();
        const firstModuleOpt = groupDialog.locator('[data-label="group-module-menu"] button[role="option"]').first();
        await expect(firstModuleOpt).toBeVisible();
        await firstModuleOpt.click();

        // Select first level
        await groupDialog.locator('[data-label="group-level-trigger"]').click();
        const firstLevelOpt = groupDialog.locator('[data-label="group-level-menu"] button[role="option"]').first();
        await expect(firstLevelOpt).toBeVisible();
        await firstLevelOpt.click();

        await groupDialog.locator("#group-type").selectOption("normal");
        await groupDialog.locator("#group-nb-session").fill("4");
        await groupDialog.locator("#group-capacity").fill("15");
        await groupDialog.locator("#group-price").fill("2500");

        const createRes = await submitAndAwaitResponse(page, {
          button: groupDialog.locator('button[type="submit"]'),
          urlPattern: /\/api\/groups$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        const createdBody = await createRes.json().catch(() => null);
        createdGroupId = createdBody?.id ?? createdBody?.data?.id ?? null;

        // Step 2: click Save to finish and close modal
        const saveStep2Btn = groupDialog.getByRole("button", { name: /^Save$/i });
        await expect(saveStep2Btn).toBeVisible();
        await saveStep2Btn.click();
        await expect(groupDialog).toBeHidden();
        await waitForAllLoadingDone(page);

        // Verify visible in table (paginate if teacher is on page > 1)
        const groupRow = page.locator("tbody tr").filter({ hasText: groupName }).first();
        for (let pageIdx = 0; pageIdx < 4; pageIdx++) {
          if (await groupRow.isVisible().catch(() => false)) break;
          const nextBtn = page.getByRole("button", { name: /^Next$/i });
          if (await nextBtn.isDisabled().catch(() => true)) break;
          await nextBtn.click();
          await waitForAllLoadingDone(page);
        }
        await expect(groupRow).toBeVisible();

        // Delete via UI and confirm AlertDialog
        await groupRow.getByRole("button", { name: "Delete group" }).click();
        const confirmBtn = page.locator('[data-label="niro-alert-confirm"]');
        await expect(confirmBtn).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: confirmBtn,
          urlPattern: new RegExp(`/api/groups/${createdGroupId}$`),
          method: "DELETE",
          expectedStatus: [200, 204],
        });
        createdGroupId = null;
        await waitForAllLoadingDone(page);
        await expect(page.locator("tbody tr").filter({ hasText: groupName })).toHaveCount(0);
      } else {
        await groupDialog.getByRole("button", { name: "Close", exact: true }).click();
      }

      diag.assertClean();
    } finally {
      if (createdGroupId) {
        const headers = await getTenantHeaders(page).catch(() => null);
        if (headers?.Authorization && !headers.Authorization.endsWith("null")) {
          await page.request
            .delete(`${API_URL}/groups/${createdGroupId}`, { headers })
            .catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  test("2c. /news -> /posts/:id CRUD (Super Admin): create, open detail, edit, delete & cleanup", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    const ts = Date.now();
    const postTitle = `E2E Announcement ${ts}`;
    const updatedTitle = `E2E Announcement Updated ${ts}`;
    let createdPostId = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await page.goto("/news");
      await waitForAllLoadingDone(page);

      await page.getByRole("button", { name: /Create New Post/i }).first().click();
      const postDialog = page.getByRole("dialog", { name: /Publish Campus Post/i });
      await expect(postDialog).toBeVisible();

      // Empty validation
      await postDialog.locator('button[type="submit"]').click();
      await expect(
        postDialog.locator('p[role="alert"]').filter({ hasText: /Title is required/i })
      ).toBeVisible();
      await expect(
        postDialog.locator('p[role="alert"]').filter({ hasText: /Content is required/i })
      ).toBeVisible();

      if (!IS_PROD_SAFE) {
        await postDialog.locator("#post-title").fill(postTitle);
        await postDialog.locator("#post-content").fill(`Temporary announcement content ${ts}`);

        const createRes = await submitAndAwaitResponse(page, {
          button: postDialog.locator('button[type="submit"]'),
          urlPattern: /\/api\/posts$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        const createdJson = await createRes.json().catch(() => null);
        createdPostId = createdJson?.id ?? createdJson?.data?.id ?? null;

        await expect(postDialog).toBeHidden();
        const postTitleBtn = page.getByRole("link", { name: postTitle });
        await expect(postTitleBtn).toBeVisible();

        // Open post detail /posts/:id
        const detailPromise = page.waitForResponse(
          (res) =>
            res.url().includes(`/api/posts/${createdPostId}`) &&
            res.request().method() === "GET",
          { timeout: 20_000 }
        );
        await postTitleBtn.click();
        expect((await detailPromise).status()).toBe(200);
        await page.waitForURL(new RegExp(`/posts/${createdPostId}`));
        await waitForAllLoadingDone(page);
        await expect(page.getByText(postTitle)).toBeVisible();

        // Edit post on detail page
        await page.getByRole("button", { name: "Edit post" }).click();
        const editDialog = page.getByRole("dialog", { name: /Edit campus post|Post Form/i });
        await expect(editDialog).toBeVisible();
        await editDialog.locator("#post-title").fill(updatedTitle);

        await submitAndAwaitResponse(page, {
          button: editDialog.locator('button[type="submit"]'),
          urlPattern: new RegExp(`/api/posts/${createdPostId}$`),
          method: "POST",
          expectedStatus: [200],
        });
        await expect(editDialog).toBeHidden();
        await expect(page.getByText(updatedTitle)).toBeVisible();

        // Delete post from detail page
        await page.getByRole("button", { name: "Delete post" }).click();
        const confirmBtn = page.locator('[data-label="niro-alert-confirm"]');
        await expect(confirmBtn).toBeVisible();
        await submitAndAwaitResponse(page, {
          button: confirmBtn,
          urlPattern: new RegExp(`/api/posts/${createdPostId}$`),
          method: "DELETE",
          expectedStatus: [200, 204],
        });
        createdPostId = null;

        await page.waitForURL(/\/news/);
        await waitForAllLoadingDone(page);
        await expect(page.getByText(updatedTitle)).toHaveCount(0);
      } else {
        await postDialog.getByRole("button", { name: "Close", exact: true }).click();
      }

      diag.assertClean();
    } finally {
      if (createdPostId) {
        const headers = await getTenantHeaders(page).catch(() => null);
        if (headers?.Authorization && !headers.Authorization.endsWith("null")) {
          await page.request
            .delete(`${API_URL}/posts/${createdPostId}`, { headers })
            .catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  test("2d. Tenant Switcher multi-school reload: Niro Flagship Complex <-> Atlas STEM Academy scopes /groups and /students", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    let niroValue = null;
    let atlasValue = null;

    try {
      await loginViaUI(page, ACTORS.superAdmin);

      const sidebarSelect = page.locator("aside select").first();
      await expect(sidebarSelect).toBeVisible();
      const options = await sidebarSelect.locator("option").evaluateAll((opts) =>
        opts.map((o) => ({ value: o.value, label: o.textContent?.trim() || "" }))
      );
      const niroOpt = options.find((o) => /Niro (Flagship|Algiers) Complex/i.test(o.label));
      const atlasOpt = options.find((o) => o.label.includes("Atlas STEM Academy"));
      expect(niroOpt).toBeTruthy();
      expect(atlasOpt).toBeTruthy();
      niroValue = niroOpt.value;
      atlasValue = atlasOpt.value;

      // Ensure starting in Niro Flagship Complex
      const currentVal = await sidebarSelect.inputValue();
      if (currentVal !== niroValue) {
        const sw = page.waitForResponse(
          (res) =>
            res.url().includes(`/api/schools/${niroValue}/switch`) &&
            res.request().method() === "POST"
        );
        await sidebarSelect.selectOption(niroValue);
        expect((await sw).status()).toBe(200);
        await waitForAllLoadingDone(page);
      }

      // Check /groups under Niro Flagship Complex
      await page.goto("/groups");
      await waitForAllLoadingDone(page);
      await expect(page.locator("main")).toContainText(/BAC Math Group A/i);
      await expect(page.locator("main")).not.toContainText(/Olympiad Algorithms Squad/i);
      await assertNoVisualOverflow(page);

      // Check /students under Niro Flagship Complex
      await page.goto("/students");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      const niroStudentsTable = page.locator('[data-label="students-table"]');
      await expect(niroStudentsTable).toContainText(/Sara Meziane|Lina Bouzid/i);
      await expect(niroStudentsTable).not.toContainText(/Maya Hamidi/i);

      // Switch to Atlas STEM Academy
      const swAtlas = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/schools/${atlasValue}/switch`) &&
          res.request().method() === "POST"
      );
      await sidebarSelect.selectOption(atlasValue);
      expect((await swAtlas).status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.locator("header")).toContainText("Atlas STEM Academy");

      // Check /groups under Atlas STEM Academy
      await page.goto("/groups");
      await waitForAllLoadingDone(page);
      await expect(page.locator("main")).toContainText(/Olympiad Algorithms Squad/i);
      await expect(page.locator("main")).not.toContainText(/BAC Math Group A/i);
      await assertNoVisualOverflow(page);

      // Check /students under Atlas STEM Academy
      await page.goto("/students");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      const atlasStudentsTable = page.locator('[data-label="students-table"]');
      await expect(atlasStudentsTable).toContainText(/Maya Hamidi|Ilias Rahmani/i);
      await expect(atlasStudentsTable).not.toContainText(/Sara Meziane/i);

      diag.assertClean();
    } finally {
      if (niroValue) {
        const sidebarSelect = page.locator("aside select").first();
        const cur = await sidebarSelect.inputValue().catch(() => null);
        if (cur && cur !== niroValue) {
          await sidebarSelect.selectOption(niroValue).catch(() => {});
          await waitForAllLoadingDone(page).catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  test("3. Complete 4-Mode Matrix (EN Light/Dark, AR RTL Light/Dark) at 1440px & 390px across public and authenticated routes", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const diag = attachDiagnostics(page);
    const modes = [
      { lang: "en", theme: "light" },
      { lang: "en", theme: "dark" },
      { lang: "ar", theme: "light" },
      { lang: "ar", theme: "dark" },
    ];
    const viewports = [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ];

    try {
      // Public routes
      for (const route of ["/", "/library", "/s/niro-complex"]) {
        await page.setViewportSize(viewports[0]);
        await page.goto(route);
        await waitForAllLoadingDone(page);
        for (const mode of modes) {
          await applyLocaleAndTheme(page, mode);
          for (const vp of viewports) {
            await page.setViewportSize(vp);
            await waitForAllLoadingDone(page);
            await assertNoVisualOverflow(page);
          }
        }
      }

      // Restore EN Light Desktop before logging in
      await page.setViewportSize(viewports[0]);
      await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
      await loginViaUI(page, ACTORS.superAdmin);

      // Authenticated routes
      for (const route of ["/dashboard", "/students", "/financials"]) {
        await page.setViewportSize(viewports[0]);
        await page.goto(route);
        await waitForAllLoadingDone(page);
        for (const mode of modes) {
          await applyLocaleAndTheme(page, mode);
          for (const vp of viewports) {
            await page.setViewportSize(vp);
            await waitForAllLoadingDone(page);
            await assertNoVisualOverflow(page);
          }
        }
      }

      await page.setViewportSize(viewports[0]);
      await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
