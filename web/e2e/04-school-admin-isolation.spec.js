import { test, expect } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  attachDiagnostics,
  waitForAllLoadingDone,
  submitAndAwaitResponse,
  assertNoVisualOverflow,
  setLocaleAndTheme,
  loginViaUI,
  logoutViaUI,
} from "./helpers/fixtures.js";

async function applyLocaleAndTheme(page, { lang = "en", theme = "light" }) {
  await page.evaluate((targetLang) => {
    window.localStorage.setItem("lang", targetLang);
  }, lang);
  await setLocaleAndTheme(page, { lang, theme });
}

test.describe("School Admin Tenant Isolation & Management", () => {
  test("school1Admin sees only Niro Flagship Complex across TenantSwitcher, SaaS, and academic pages", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.school1Admin);

      // Verify TenantSwitcher sidebar only lists Niro Flagship Complex (not Atlas STEM Academy)
      const sidebar = page.locator('aside[aria-label="Sidebar navigation"]');
      const schoolSelect = sidebar.locator("select").first();
      await expect(schoolSelect).toBeVisible();
      const optionTexts = await schoolSelect.locator("option").allTextContents();
      expect(optionTexts.some((txt) => txt.includes("Niro Flagship Complex"))).toBeTruthy();
      expect(optionTexts.some((txt) => txt.includes("Atlas STEM Academy"))).toBeFalsy();

      // Verify /saas/schools only lists Niro Flagship Complex
      const schoolsResPromise = page.waitForResponse(
        (res) => res.url().includes("/api/schools") && res.request().method() === "GET"
      );
      await page.goto("/saas/schools");
      const schoolsRes = await schoolsResPromise;
      expect(schoolsRes.status()).toBe(200);
      await waitForAllLoadingDone(page);

      await expect(page.getByRole("heading", { name: "Niro Flagship Complex" })).toBeVisible();
      await expect(page.getByText("Atlas STEM Academy")).toHaveCount(0);

      // Navigate all assigned management & SaaS routes for school1Admin
      const routesToVerify = [
        { path: "/students", expectedText: /Students/i },
        { path: "/groups", expectedText: /BAC Math Group A/i },
        { path: "/levels", expectedText: /High School/i },
        { path: "/sessions", expectedText: /Sessions/i },
        { path: "/attendance", expectedText: /Presence Sheets/i },
        { path: "/exams", expectedText: /Exams/i },
        { path: "/saas/departments", expectedText: /Niro Flagship Complex/i },
        { path: "/saas/pages", expectedText: /Niro Flagship Complex/i },
        { path: "/saas/ai-agent", expectedText: /Niro Flagship Complex/i },
      ];

      for (const route of routesToVerify) {
        await page.goto(route.path);
        await waitForAllLoadingDone(page);
        await expect(page.locator("main")).toContainText(route.expectedText);
      }

      // Check EN LTR Light & AR RTL Dark + Desktop 1440px & Mobile 390px across /students and /groups
      for (const targetPath of ["/students", "/groups"]) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(targetPath);
        await waitForAllLoadingDone(page);
        await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
        await assertNoVisualOverflow(page);

        await applyLocaleAndTheme(page, { lang: "ar", theme: "dark" });
        await assertNoVisualOverflow(page);

        await page.setViewportSize({ width: 390, height: 844 });
        await waitForAllLoadingDone(page);
        await assertNoVisualOverflow(page);

        // Restore EN Light Desktop
        await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
        await page.setViewportSize({ width: 1440, height: 900 });
      }

      // Negative validation + CRUD round-trip on /levels (with cleanup)
      await page.goto("/levels");
      await waitForAllLoadingDone(page);

      await page.getByRole("button", { name: /Add/i }).click();
      const levelDialog = page.getByRole("dialog", { name: "Level Form" });
      await expect(levelDialog).toBeVisible();

      // Empty submit validation check
      await levelDialog.locator('button[type="submit"]').click();
      await expect(
        levelDialog.locator('p[role="alert"]').filter({ hasText: /Education is required/i })
      ).toBeVisible();
      await expect(
        levelDialog.locator('p[role="alert"]').filter({ hasText: /Year is required/i })
      ).toBeVisible();

      if (!IS_PROD_SAFE) {
        const uniqueEdu = "preschool";
        const uniqueYear = "5";
        await levelDialog.locator("#level-education").selectOption(uniqueEdu);
        await levelDialog.locator("#level-year").selectOption(uniqueYear);
        await page.waitForTimeout(100);

        try {
          await submitAndAwaitResponse(page, {
            button: levelDialog.locator('button[type="submit"]'),
            urlPattern: "/api/levels",
            method: "POST",
            expectedStatus: [200, 201],
          });

          // Verify modal closes and created level renders
          await expect(levelDialog).toHaveCount(0);
          await waitForAllLoadingDone(page);
          await expect(page.locator("table")).toContainText(/preschool/i);
        } finally {
          // Clean up any created preschool Year 5 level via API
          await page.evaluate(async (apiUrl) => {
            const token = window.localStorage.getItem("token");
            const schoolId = window.localStorage.getItem("active_school_id");
            const deptId = window.localStorage.getItem("active_department_id");
            const headers = {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
              ...(schoolId && schoolId !== "null" ? { "X-School-Id": schoolId } : {}),
              ...(deptId && deptId !== "null" ? { "X-Department-Id": deptId } : {}),
            };
            const listRes = await fetch(`${apiUrl}/levels?perPage=50`, { headers });
            const listJson = await listRes.json().catch(() => null);
            const items = Array.isArray(listJson) ? listJson : listJson?.data || [];
            for (const lvl of items) {
              if (lvl.education === "preschool" && String(lvl.year) === "5") {
                await fetch(`${apiUrl}/levels/${lvl.id}`, {
                  method: "DELETE",
                  headers,
                });
              }
            }
          }, API_URL);
        }
      } else {
        await levelDialog.getByRole("button", { name: "Close", exact: true }).click();
      }

      // Negative validation check on /groups GroupForm
      await page.goto("/groups");
      await waitForAllLoadingDone(page);
      await page.getByRole("button", { name: /Add/i }).click();
      const groupDialog = page.getByRole("dialog", { name: "Group Form" });
      await expect(groupDialog).toBeVisible();
      await groupDialog.locator('button[type="submit"]').click();
      await expect(
        groupDialog.locator('p[role="alert"]').filter({ hasText: /Name is required/i })
      ).toBeVisible();
      await groupDialog.getByRole("button", { name: "Close", exact: true }).click();

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("school1Admin API requests targeting atlas-stem and global kill-switch return 403", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [403] });
    try {
      await loginViaUI(page, ACTORS.school1Admin);

      const apiChecks = await page.evaluate(async (apiUrl) => {
        const token = window.localStorage.getItem("token");
        const headers = {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        };

        const publicSchoolsRes = await fetch(`${apiUrl}/public/schools?perPage=all`, {
          headers: { Accept: "application/json" },
        });
        const publicSchools = await publicSchoolsRes.json();
        const atlasSchool = (Array.isArray(publicSchools) ? publicSchools : publicSchools?.data || []).find(
          (s) => s.slug === "atlas-stem"
        );

        const ownSchoolsRes = await fetch(`${apiUrl}/schools?perPage=all`, { headers });
        const ownSchools = await ownSchoolsRes.json();

        const crossTenantRes = await fetch(`${apiUrl}/schools/${atlasSchool.id}`, {
          headers,
        });

        const globalKillRes = await fetch(`${apiUrl}/ai-agent/kill-switch/global`, {
          method: "POST",
          headers,
          body: JSON.stringify({ killed: true }),
        });

        return {
          atlasId: atlasSchool?.id || null,
          ownSchoolsStatus: ownSchoolsRes.status,
          ownSlugs: (Array.isArray(ownSchools) ? ownSchools : ownSchools?.data || []).map(
            (s) => s.slug
          ),
          crossTenantStatus: crossTenantRes.status,
          globalKillStatus: globalKillRes.status,
        };
      }, API_URL);

      expect(apiChecks.atlasId).toBeTruthy();
      expect(apiChecks.ownSchoolsStatus).toBe(200);
      expect(apiChecks.ownSlugs).toContain("niro-complex");
      expect(apiChecks.ownSlugs).not.toContain("atlas-stem");
      expect(apiChecks.crossTenantStatus).toBe(403);
      expect(apiChecks.globalKillStatus).toBe(403);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("school2Admin sees only Atlas STEM Academy and Atlas students/groups while Niro is isolated", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.school2Admin);

      // Verify TenantSwitcher sidebar only shows Atlas STEM Academy
      const sidebar = page.locator('aside[aria-label="Sidebar navigation"]');
      const schoolSelect = sidebar.locator("select").first();
      await expect(schoolSelect).toBeVisible();
      const optionTexts = await schoolSelect.locator("option").allTextContents();
      expect(optionTexts.some((txt) => txt.includes("Atlas STEM Academy"))).toBeTruthy();
      expect(optionTexts.some((txt) => txt.includes("Niro Flagship Complex"))).toBeFalsy();

      // Verify /saas/schools only lists Atlas STEM Academy
      await page.goto("/saas/schools");
      await waitForAllLoadingDone(page);
      await expect(page.getByRole("heading", { name: "Atlas STEM Academy" })).toBeVisible();
      await expect(page.getByText("Niro Flagship Complex")).toHaveCount(0);

      // Verify /students shows Maya Hamidi and isolates out Lina Bouzid
      await page.goto("/students");
      await waitForAllLoadingDone(page);
      const studentsTable = page.locator('[data-label="students-table"]');
      await expect(studentsTable).toBeVisible();
      await expect(studentsTable).toContainText(/Maya/i);
      await expect(studentsTable).not.toContainText(/Lina/i);
      // Select Maya's row to verify detail panel renders cleanly
      const detailPromise = page.waitForResponse(
        (res) => res.url().includes("/api/users/") && res.request().method() === "GET"
      );
      await studentsTable.locator("tbody tr", { hasText: /Maya/i }).first().click();
      const detailRes = await detailPromise;
      expect(detailRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.locator("main")).toContainText(/Maya/i);

      // Verify /groups shows Olympiad Algorithms Squad and isolates out BAC Math Group A
      await page.goto("/groups");
      await waitForAllLoadingDone(page);
      await expect(page.locator("main")).toContainText(/Olympiad Algorithms Squad/i);
      await expect(page.locator("main")).not.toContainText(/BAC Math Group A/i);

      // EN LTR Light & AR RTL Dark + Desktop & Mobile checks on /students and /groups
      for (const targetPath of ["/students", "/groups"]) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(targetPath);
        await waitForAllLoadingDone(page);
        await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
        await assertNoVisualOverflow(page);

        await applyLocaleAndTheme(page, { lang: "ar", theme: "dark" });
        await assertNoVisualOverflow(page);

        await page.setViewportSize({ width: 390, height: 844 });
        await waitForAllLoadingDone(page);
        await assertNoVisualOverflow(page);

        await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
        await page.setViewportSize({ width: 1440, height: 900 });
      }

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
