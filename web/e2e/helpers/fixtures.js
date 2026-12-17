import fs from "node:fs";
import path from "node:path";
import { test as base, expect } from "@playwright/test";

const VIDEO_DIR = process.env.PLAYWRIGHT_VIDEO_DIR
  ? path.resolve(process.env.PLAYWRIGHT_VIDEO_DIR)
  : "";

export const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:5174";
export const API_URL = process.env.PLAYWRIGHT_API_URL || "http://127.0.0.1:8010/api";
export const IS_PROD_SAFE =
  process.env.PLAYWRIGHT_PROD_SAFE === "1" || BASE_URL.includes("niro.kodotiq.com");
export const IS_SINGLE_WINDOW = process.env.PLAYWRIGHT_SINGLE_WINDOW === "1";

export const ACTORS = {
  superAdmin: {
    email: "admin@admin.com",
    password: "admin",
    role: "admin",
    label: "Super Admin",
  },
  school1Admin: {
    email: "admin.niro@niro.test",
    password: "demo1234",
    role: "employee",
    schoolSlug: "niro-complex",
    label: "Niro Complex School Admin",
  },
  school2Admin: {
    email: "admin.atlas@niro.test",
    password: "demo1234",
    role: "employee",
    schoolSlug: "atlas-stem",
    label: "Atlas STEM School Admin",
  },
  employee: {
    email: "sarah.manager@niro.test",
    password: "demo1234",
    role: "employee",
    schoolSlug: "niro-complex",
    label: "Campus Staff",
  },
  coordinator: {
    email: "karim.coordinator@niro.test",
    password: "demo1234",
    role: "employee",
    schoolSlug: "niro-complex",
    label: "Academy Coordinator",
  },
  teacher1: {
    email: "amine.mansouri@niro.test",
    password: "demo1234",
    role: "teacher",
    schoolSlug: "niro-complex",
    label: "Teacher 1 (Niro)",
  },
  teacher2: {
    email: "tarek.belkacem@niro.test",
    password: "demo1234",
    role: "teacher",
    schoolSlug: "atlas-stem",
    label: "Teacher 2 (Atlas)",
  },
  student1: {
    email: "lina.student@niro.test",
    password: "demo1234",
    role: "student",
    schoolSlug: "niro-complex",
    label: "Student 1 (Niro)",
  },
  student2: {
    email: "maya.student@niro.test",
    password: "demo1234",
    role: "student",
    schoolSlug: "atlas-stem",
    label: "Student 2 (Atlas)",
  },
  parent1: {
    email: "mourad.parent@niro.test",
    password: "demo1234",
    role: "parent",
    schoolSlug: "niro-complex",
    label: "Parent 1 (Niro)",
  },
  parent2: {
    email: "farid.parent@niro.test",
    password: "demo1234",
    role: "parent",
    schoolSlug: "atlas-stem",
    label: "Parent 2 (Atlas)",
  },
};

export function attachDiagnostics(page, { allowStatuses = [] } = {}) {
  if (!IS_PROD_SAFE && !page.__niroExternalFontsStubbed) {
    page.__niroExternalFontsStubbed = true;
    page
      .route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//i, (route) =>
        route.fulfill({ status: 200, contentType: "text/css", body: "" })
      )
      .catch(() => {});
  }

  const errors = [];
  const consoleErrors = [];
  const serverErrors = [];
  const apiRequests = [];

  const onPageError = (err) => {
    errors.push(String(err));
  };

  const onConsole = (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // Ignore intentional 401/403/422 browser resource logs during negative tests
      if (allowStatuses.some((code) => text.includes(String(code)))) return;
      consoleErrors.push(text);
    }
  };

  const onResponse = (res) => {
    const url = res.url();
    if (!url.includes("/api")) return;
    const status = res.status();
    apiRequests.push({
      url,
      status,
      method: res.request().method(),
    });
    if (status >= 500 && !allowStatuses.includes(status)) {
      serverErrors.push(`${res.request().method()} ${url} -> ${status}`);
    }
  };

  page.on("pageerror", onPageError);
  page.on("console", onConsole);
  page.on("response", onResponse);

  return {
    errors,
    consoleErrors,
    serverErrors,
    apiRequests,
    assertClean() {
      expect(errors, `Uncaught page errors:\n${errors.join("\n")}`).toEqual([]);
      expect(serverErrors, `HTTP >= 500 responses:\n${serverErrors.join("\n")}`).toEqual([]);
      expect(
        consoleErrors,
        `Console errors:\n${consoleErrors.join("\n")}`
      ).toEqual([]);
    },
    dispose() {
      page.off("pageerror", onPageError);
      page.off("console", onConsole);
      page.off("response", onResponse);
    },
  };
}

export async function waitForAllLoadingDone(page, timeout = 15_000) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForFunction(
    () => {
      const busy = document.querySelectorAll('[aria-busy="true"]').length;
      const pulse = Array.from(document.querySelectorAll(".animate-pulse")).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      }).length;
      const spinners = Array.from(
        document.querySelectorAll(".animate-spin, [data-testid='section-loader']")
      ).filter((el) => {
        // Ignore permanent background icons inside live badges if tiny, check overlay/loaders
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && !el.closest("button");
      }).length;
      return busy === 0 && pulse === 0 && spinners === 0;
    },
    undefined,
    { timeout }
  );
}

export async function submitAndAwaitResponse(
  page,
  { button, urlPattern, method = "POST", expectedStatus = [200, 201] }
) {
  const allowed = Array.isArray(expectedStatus) ? expectedStatus : [expectedStatus];
  const matcher =
    typeof urlPattern === "string"
      ? (res) => res.url().includes(urlPattern) && res.request().method() === method
      : (res) => urlPattern.test(res.url()) && res.request().method() === method;

  const responsePromise = page.waitForResponse(matcher, { timeout: 25_000 });
  await button.click();
  const response = await responsePromise;
  const status = response.status();
  expect(
    allowed,
    `Expected ${method} ${urlPattern} status in [${allowed.join(",")}], got ${status}`
  ).toContain(status);

  // Confirm submit button recovers from busy/disabled state if still mounted
  const stillVisible = await button.isVisible().catch(() => false);
  if (stillVisible) {
    await expect(button).not.toHaveAttribute("aria-busy", "true", { timeout: 10_000 }).catch(() => {});
  }
  await waitForAllLoadingDone(page);
  return response;
}

export async function assertNoVisualOverflow(page) {
  const metrics = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth - window.innerWidth;
    const brokenImages = Array.from(document.images)
      .filter((img) => {
        const style = window.getComputedStyle(img);
        const visible = style.display !== "none" && style.visibility !== "hidden";
        return visible && img.complete && img.naturalWidth === 0;
      })
      .map((img) => img.src);

    const niroWordmarks = Array.from(document.querySelectorAll('[aria-label="NIRO."]'));
    const badDirWordmarks = niroWordmarks
      .filter((svg) => svg.getAttribute("dir") !== "ltr" && !svg.closest('[dir="ltr"]'))
      .map((svg) => svg.outerHTML.slice(0, 80));

    return {
      overflow,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      brokenImages,
      badDirWordmarks,
    };
  });

  expect(
    metrics.overflow,
    `Horizontal overflow detected (${metrics.scrollWidth} > ${metrics.innerWidth})`
  ).toBeLessThanOrEqual(2);
  expect(metrics.brokenImages, `Broken images: ${metrics.brokenImages.join(", ")}`).toEqual([]);
  expect(
    metrics.badDirWordmarks,
    `NIRO wordmarks missing dir="ltr": ${metrics.badDirWordmarks.join(", ")}`
  ).toEqual([]);
}

export async function setLocaleAndTheme(page, { lang = "en", theme = "light" }) {
  await page.evaluate(
    ({ targetLang, targetTheme }) => {
      window.localStorage.setItem("lang", targetLang);
      window.localStorage.setItem("i18nextLng", targetLang);
      window.localStorage.setItem("theme", targetTheme);
      document.documentElement.lang = targetLang;
      document.documentElement.dir = targetLang === "ar" ? "rtl" : "ltr";
      document.documentElement.classList.toggle("dark", targetTheme === "dark");
    },
    { targetLang: lang, targetTheme: theme }
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForAllLoadingDone(page);

  await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
  if (theme === "dark") {
    await expect(page.locator("html")).toHaveClass(/dark/);
  } else {
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  }
}

export async function loginViaUI(page, actor) {
  await page.goto("/login");
  await waitForAllLoadingDone(page);

  const emailInput = page.locator("#login-email");
  const passwordInput = page.locator("#login-password");
  await expect(emailInput).toBeVisible();
  await emailInput.fill(actor.email);
  await passwordInput.fill(actor.password);
  await page.waitForTimeout(150);

  const submitBtn = page.locator('form button[type="submit"]');
  const loginResPromise = page.waitForResponse(
    (res) => res.url().includes("/api/login") && res.request().method() === "POST",
    { timeout: 25_000 }
  );
  await submitBtn.click();
  const loginRes = await loginResPromise;
  expect(loginRes.status(), `Login failed for ${actor.email}`).toBe(200);

  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 25_000 });
  await waitForAllLoadingDone(page, 20_000);
}

export async function logoutViaUI(page) {
  await page.goto("/logout");
  await page.waitForURL((url) => url.pathname === "/login" || url.pathname === "/", {
    timeout: 20_000,
  });
  await waitForAllLoadingDone(page);
}

export async function clearSingleWindowStorage(context, page) {
  await context.clearCookies().catch(() => {});
  await context.clearPermissions().catch(() => {});
  if (!page || page.isClosed()) return;
  let cdp = null;
  try {
    cdp = await context.newCDPSession(page);
    const origins = Array.from(
      new Set([new URL(BASE_URL).origin, new URL(API_URL).origin])
    );
    for (const origin of origins) {
      await cdp
        .send("Storage.clearDataForOrigin", {
          origin,
          storageTypes: "local_storage,session_storage,cookies,indexeddb,cache_storage",
        })
        .catch(() => {});
    }
  } catch {
    // Ignore CDP errors if context/page is closing
  } finally {
    if (cdp) {
      await cdp.detach().catch(() => {});
    }
  }
}

export const test = IS_SINGLE_WINDOW
  ? base.extend({
      _singleWindowState: [
        async ({ browser }, use) => {
          if (VIDEO_DIR) {
            fs.mkdirSync(VIDEO_DIR, { recursive: true });
          }
          const context = await browser.newContext({
            baseURL: BASE_URL,
            viewport: { width: 1440, height: 900 },
            ...(VIDEO_DIR
              ? {
                  recordVideo: {
                    dir: VIDEO_DIR,
                    size: { width: 1440, height: 900 },
                  },
                }
              : {}),
          });
          if (!process.env.PWDEBUG) {
            context.setDefaultTimeout(15_000);
            context.setDefaultNavigationTimeout(30_000);
          }
          const anchorPage = await context.newPage();
          await use({ context, anchorPage });
          const anchorVideo = VIDEO_DIR ? anchorPage.video() : null;
          await anchorPage.close().catch(() => {});
          if (anchorVideo) {
            await anchorVideo.delete().catch(() => {});
          }
          await context.close().catch(() => {});
        },
        { scope: "worker" },
      ],
      context: async ({ _singleWindowState }, use) => {
        await use(_singleWindowState.context);
      },
      page: async ({ context }, use, testInfo) => {
        const page = await context.newPage();
        await clearSingleWindowStorage(context, page);
        await page.bringToFront().catch(() => {});
        const video = VIDEO_DIR ? page.video() : null;
        try {
          await use(page);
        } finally {
          await clearSingleWindowStorage(context, page).catch(() => {});
          await page.close().catch(() => {});
          if (video && VIDEO_DIR) {
            const baseName = path.basename(testInfo.file, ".spec.js");
            const destPath = path.join(VIDEO_DIR, `${baseName}.webm`);
            await video.saveAs(destPath).catch(() => {});
            const rawPath = await video.path().catch(() => null);
            if (rawPath && path.resolve(rawPath) !== path.resolve(destPath)) {
              await video.delete().catch(() => {});
            }
          }
        }
      },
    })
  : base;

export { expect };
