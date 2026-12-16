import { test, expect } from "@playwright/test";
import {
  ACTORS,
  attachDiagnostics,
  waitForAllLoadingDone,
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

test.describe("Employee, Coordinator RBAC & Teacher Flows", () => {
  test("employee loads EmployeeDashboard, searches Lina, inspects wallet/details, and loads Library & Dawarat", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.employee);

      // Verify EmployeeDashboard sections load
      await expect(
        page.getByRole("heading", { name: /Front-Desk Admissions & Student Desk/i })
      ).toBeVisible();
      await expect(page.locator(".niro-calendar")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Groups", exact: true })).toBeVisible();

      // Search for Lina in Student Directory
      const searchInput = page.locator("#employee-students-search");
      await expect(searchInput).toBeVisible();

      const searchResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/users") &&
          res.url().includes("search=Lina") &&
          res.request().method() === "GET"
      );
      await searchInput.fill("Lina");
      const searchRes = await searchResPromise;
      expect(searchRes.status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Select Lina row and await detail response
      const linaRow = page.locator("tbody tr", { hasText: "Lina" }).first();
      await expect(linaRow).toBeVisible();

      const detailResPromise = page.waitForResponse(
        (res) => /\/api\/users\/[^/?]+/.test(res.url()) && res.request().method() === "GET"
      );
      await linaRow.click();
      const detailRes = await detailResPromise;
      expect(detailRes.status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Inspect student details & wallet panel
      await expect(page.getByText("Student Wallet Balance")).toBeVisible();
      await expect(page.getByText(/\d[\d,.\s]*\s?(DA|DZD)/).first()).toBeVisible();
      await expect(page.getByRole("button", { name: "deposit" })).toBeVisible();
      await expect(page.getByRole("button", { name: "withdraw" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Checkouts" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Presences" })).toBeVisible();

      // Negative empty search renders empty row cleanly without crashing
      const emptySearchPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/users") &&
          res.url().includes("search=NoSuchStudentXYZ999") &&
          res.request().method() === "GET"
      );
      await searchInput.fill("NoSuchStudentXYZ999");
      const emptySearchRes = await emptySearchPromise;
      expect(emptySearchRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.getByText("No students found.")).toBeVisible();

      // Clear search
      await searchInput.fill("");
      await waitForAllLoadingDone(page);

      // Responsive & RTL/Dark checks on EmployeeDashboard
      await page.setViewportSize({ width: 1440, height: 900 });
      await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);
      await applyLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
      await page.setViewportSize({ width: 1440, height: 900 });

      // Library Dashboard loads cleanly
      await page.goto("/library/dashboard");
      await waitForAllLoadingDone(page);
      await expect(page.getByRole("heading", { name: /Niro Library Catalog/i })).toBeVisible();
      await assertNoVisualOverflow(page);

      // Dawarat Dashboard loads cleanly
      await page.goto("/dawarat/dashboard");
      await waitForAllLoadingDone(page);
      await expect(page.getByRole("heading", { name: /Dawarat Tickets/i })).toBeVisible();
      await assertNoVisualOverflow(page);

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("coordinator RBAC hides /financials and /stats while /students, /groups, /sessions, /exams are accessible", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.coordinator);

      const sidebar = page.locator('aside[aria-label="Sidebar navigation"]');
      await expect(sidebar).toBeVisible();

      // Hidden RBAC routes for coordinator
      await expect(sidebar.locator('a[href="/financials"]')).toHaveCount(0);
      await expect(sidebar.locator('a[href="/stats"]')).toHaveCount(0);

      // Visible & accessible RBAC routes for coordinator
      for (const path of ["/groups", "/sessions", "/exams"]) {
        await expect(sidebar.locator(`a[href="${path}"]`)).toBeVisible();
      }

      for (const path of ["/students", "/groups", "/sessions", "/exams"]) {
        await page.goto(path);
        await waitForAllLoadingDone(page);
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await assertNoVisualOverflow(page);
      }

      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("teacher1 opens Teacher Dashboard, /sessions, /attendance, /exams cleanly in EN/AR and Light/Dark", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.teacher1);

      // Teacher Dashboard renders ProgramCalendar + teacher profile overview
      await expect(page.locator("main")).toContainText(/Amine/i);

      const teacherPages = ["/dashboard", "/sessions", "/attendance", "/exams"];

      for (const targetPath of teacherPages) {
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

      // Check Sessions toggle View/Edit in dark mode as well
      await page.goto("/sessions");
      await waitForAllLoadingDone(page);
      await applyLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await page.locator('[data-label="sessions-tab-edit"]').click();
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await page.locator('[data-label="sessions-tab-view"]').click();
      await waitForAllLoadingDone(page);

      await applyLocaleAndTheme(page, { lang: "en", theme: "light" });
      await logoutViaUI(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
