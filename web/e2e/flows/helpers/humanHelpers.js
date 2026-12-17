import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ACTORS,
  API_URL,
  BASE_URL,
  IS_PROD_SAFE,
  IS_SINGLE_WINDOW,
  assertNoVisualOverflow,
  attachDiagnostics,
  clearSingleWindowStorage,
  expect,
  test,
  waitForAllLoadingDone,
} from "../../helpers/fixtures.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.resolve(__dirname, "..", ".flow-state.json");

export const HUMAN_TYPE_DELAY = Number(process.env.HUMAN_TYPE_DELAY ?? 55);
export const HUMAN_CLICK_PAUSE_MS = Number(process.env.HUMAN_CLICK_PAUSE_MS ?? 700);
export const HUMAN_AFTER_FILL_MS = Number(process.env.HUMAN_AFTER_FILL_MS ?? 1500);
export const HUMAN_AFTER_SUBMIT_MS = Number(process.env.HUMAN_AFTER_SUBMIT_MS ?? 2200);
export const HUMAN_AFTER_NAV_MS = Number(process.env.HUMAN_AFTER_NAV_MS ?? 2000);
export const HUMAN_SCROLL_STEP_MS = Number(process.env.HUMAN_SCROLL_STEP_MS ?? 450);

export {
  ACTORS,
  API_URL,
  BASE_URL,
  IS_PROD_SAFE,
  IS_SINGLE_WINDOW,
  assertNoVisualOverflow,
  attachDiagnostics,
  clearSingleWindowStorage,
  expect,
  test,
  waitForAllLoadingDone,
};

export function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function futureIso(daysOffset = 45) {
  const target = new Date(Date.now() + daysOffset * 86_400_000);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function readFlowState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) || {};
    }
  } catch {
    // ignore corrupt state
  }
  return {};
}

export function updateFlowState(patch) {
  const next = { ...readFlowState(), ...patch };
  fs.writeFileSync(STATE_FILE, JSON.stringify(next, null, 2), "utf8");
  return next;
}

export function clearFlowState() {
  try {
    if (fs.existsSync(STATE_FILE)) fs.unlinkSync(STATE_FILE);
  } catch {
    // ignore
  }
}

export function getActiveSchoolActor() {
  const state = readFlowState();
  if (state.school1OwnerEmail && state.school1OwnerPass) {
    return {
      email: state.school1OwnerEmail,
      password: state.school1OwnerPass,
      schoolId: state.school1Id || null,
      schoolSlug: state.school1Slug || null,
      schoolName: state.school1Name || null,
      isCustom: true,
    };
  }
  return {
    email: ACTORS.school1Admin.email,
    password: ACTORS.school1Admin.password,
    schoolId: null,
    schoolSlug: ACTORS.school1Admin.schoolSlug,
    schoolName: "Niro Flagship Complex",
    isCustom: false,
  };
}

export async function humanPause(page, ms) {
  if (ms > 0) {
    await page.waitForTimeout(ms);
  }
}

export async function dismissVisibleToasts(page) {
  for (let i = 0; i < 4; i += 1) {
    const count = await page
      .evaluate(() => {
        const btns = Array.from(document.querySelectorAll('[data-label="niro-toast-close"]'));
        btns.forEach((btn) => btn.click());
        return btns.length;
      })
      .catch(() => 0);
    if (count === 0) break;
    await page.waitForTimeout(100);
  }
}

export async function installVisualPointer(page) {
  await page
    .evaluate(() => {
      if (document.getElementById("niro-human-pointer") || !document.body) return;
      const dot = document.createElement("div");
      dot.id = "niro-human-pointer";
      Object.assign(dot.style, {
        position: "fixed",
        width: "18px",
        height: "18px",
        borderRadius: "9999px",
        border: "2px solid #2563eb",
        background: "rgba(37, 99, 235, 0.16)",
        boxShadow: "0 0 0 4px rgba(37, 99, 235, 0.08)",
        pointerEvents: "none",
        zIndex: "2147483647",
        transform: "translate(-50%, -50%)",
        transition: "left 120ms ease, top 120ms ease, transform 120ms ease",
        left: "-99px",
        top: "-99px",
      });
      document.body.appendChild(dot);

      const moveTo = (x, y) => {
        dot.style.left = `${x}px`;
        dot.style.top = `${y}px`;
      };
      const pulse = (x, y) => {
        moveTo(x, y);
        dot.style.transform = "translate(-50%, -50%) scale(1.45)";
        setTimeout(() => {
          dot.style.transform = "translate(-50%, -50%) scale(1)";
        }, 180);
      };
      window.addEventListener("mousemove", (e) => moveTo(e.clientX, e.clientY), { passive: true });
      window.addEventListener("mousedown", (e) => pulse(e.clientX, e.clientY), { passive: true });
    })
    .catch(() => {});
}

export async function smoothScrollPreview(page) {
  await waitForAllLoadingDone(page, 25_000);
  await installVisualPointer(page);
  const pauseLead = Math.round(HUMAN_AFTER_NAV_MS * 0.35);
  await humanPause(page, pauseLead);

  const dims = await page
    .evaluate(() => ({
      max: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
    }))
    .catch(() => ({ max: 0 }));

  if (dims.max > 80) {
    const step1 = Math.min(Math.round(dims.max * 0.45), 420);
    const step2 = Math.min(dims.max, 820);
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "smooth" }), step1);
    await humanPause(page, HUMAN_SCROLL_STEP_MS);
    if (step2 > step1 + 60) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: "smooth" }), step2);
      await humanPause(page, HUMAN_SCROLL_STEP_MS);
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    await humanPause(page, Math.round(HUMAN_SCROLL_STEP_MS * 0.7));
  } else {
    await humanPause(page, Math.max(0, HUMAN_AFTER_NAV_MS - pauseLead));
  }
}

export async function movePointerTo(page, locator) {
  await installVisualPointer(page);
  const box = await locator.boundingBox().catch(() => null);
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 }).catch(() => {});
  }
}

export async function humanClick(page, locator) {
  const target = locator.first();
  await expect(target).toBeVisible({ timeout: 25_000 });
  await target.scrollIntoViewIfNeeded();
  await movePointerTo(page, target);
  try {
    await target.hover({ timeout: 3000 });
  } catch {
    await dismissVisibleToasts(page);
    await target.hover();
  }
  await humanPause(page, HUMAN_CLICK_PAUSE_MS);
  try {
    await target.click({ timeout: 3000 });
  } catch {
    await dismissVisibleToasts(page);
    await target.click();
  }
}

export async function humanType(page, locator, text) {
  const target = locator.first();
  await humanClick(page, target);
  const inputType = await target
    .evaluate((el) => (el.getAttribute("type") || "").toLowerCase())
    .catch(() => "");
  if (inputType === "date" || inputType === "time" || inputType === "datetime-local") {
    await target.fill(String(text));
    return;
  }
  await target.fill("");
  await target.pressSequentially(String(text), { delay: HUMAN_TYPE_DELAY });
}

export async function humanSelect(page, locator, value) {
  const target = locator.first();
  await expect(target).toBeVisible({ timeout: 20_000 });
  await target.scrollIntoViewIfNeeded();
  await movePointerTo(page, target);
  await target.hover();
  await humanPause(page, Math.round(HUMAN_CLICK_PAUSE_MS * 0.6));
  await target.selectOption(value);
}

export async function humanSelectDropdown(page, scope, baseLabel, searchTerm, optionPattern) {
  await humanClick(page, scope.locator(`[data-label="${baseLabel}-trigger"]`));
  const menu = scope.locator(`[data-label="${baseLabel}-menu"]`).first();
  await expect(menu).toBeVisible({ timeout: 15_000 });
  if (searchTerm) {
    const searchInput = menu.locator(`[data-label="${baseLabel}-search"]`).first();
    if (await searchInput.isVisible().catch(() => false)) {
      await humanType(page, searchInput, searchTerm);
    }
  }
  const option = optionPattern
    ? menu.locator('button[role="option"]', { hasText: optionPattern }).first()
    : menu.locator('button[role="option"]').first();
  await humanClick(page, option);
}

export async function humanSubmitAndAwait(
  page,
  { button, urlPattern, method = "POST", expectedStatus = [200, 201], afterFillPause = HUMAN_AFTER_FILL_MS }
) {
  await humanPause(page, afterFillPause);
  const target = button.first();
  await expect(target).toBeVisible({ timeout: 20_000 });
  await target.scrollIntoViewIfNeeded();
  await movePointerTo(page, target);
  await target.hover();
  await humanPause(page, Math.round(HUMAN_CLICK_PAUSE_MS * 0.7));

  const allowed = Array.isArray(expectedStatus) ? expectedStatus : [expectedStatus];
  const matcher =
    typeof urlPattern === "string"
      ? (res) => res.url().includes(urlPattern) && res.request().method() === method
      : (res) => urlPattern.test(res.url()) && res.request().method() === method;

  const responsePromise = page.waitForResponse(matcher, { timeout: 30_000 });
  await target.click();
  const response = await responsePromise;
  expect(
    allowed,
    `Expected ${method} ${urlPattern} in [${allowed.join(",")}], got ${response.status()}`
  ).toContain(response.status());

  await humanPause(page, HUMAN_AFTER_SUBMIT_MS);
  if (response.status() >= 400) {
    const errConfirmBtn = page.locator('[data-label="niro-alert-confirm"]').first();
    if (
      await errConfirmBtn
        .waitFor({ state: "visible", timeout: 1500 })
        .then(() => true)
        .catch(() => false)
    ) {
      await humanClick(page, errConfirmBtn);
      await errConfirmBtn.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
    }
  }
  await dismissVisibleToasts(page);
  await waitForAllLoadingDone(page, 25_000);
  return response;
}

export async function humanConfirmAlert(page, urlPattern, method = "DELETE", expectedStatus = [200, 204]) {
  const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
  await expect(alertDialog).toBeVisible({ timeout: 15_000 });
  return humanSubmitAndAwait(page, {
    button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
    urlPattern,
    method,
    expectedStatus,
    afterFillPause: 300,
  });
}

export async function openHomeOnce(page) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await page.goto("/", { waitUntil: "domcontentloaded", timeout: 60_000 });
      break;
    } catch (err) {
      if (attempt === 2) throw err;
      await page.waitForTimeout(1500);
    }
  }
  await smoothScrollPreview(page);
}

export async function assertDialogViewportBounds(page, dialogLocator) {
  const target = dialogLocator.first();
  await expect(target).toBeVisible({ timeout: 15_000 });
  const metrics = await target.evaluate((el) => {
    const panel = el.tagName === "DIALOG" ? el.firstElementChild || el : el;
    const rect = panel.getBoundingClientRect();
    const htmlStyle = window.getComputedStyle(document.documentElement);
    const bodyStyle = window.getComputedStyle(document.body);
    return {
      panelHeight: rect.height,
      viewportHeight: window.innerHeight,
      htmlOverflowY: htmlStyle.overflowY,
      bodyOverflowY: bodyStyle.overflowY,
    };
  });
  expect(metrics.panelHeight).toBeLessThanOrEqual(metrics.viewportHeight);
  expect(metrics.htmlOverflowY).toBe("hidden");
  expect(metrics.bodyOverflowY).toBe("hidden");
}

export async function humanClickSidebar(page, href) {
  const link = page.locator(`aside[aria-label="Sidebar navigation"] a[href="${href}"]`).first();
  await humanClick(page, link);
  try {
    await page.waitForURL((url) => url.pathname === href, { timeout: 8_000 });
  } catch {
    await humanClick(page, link);
    await page.waitForURL((url) => url.pathname === href, { timeout: 25_000 });
  }
  await expect(link).toHaveAttribute("aria-current", "page", { timeout: 15_000 }).catch(() => {});
  await smoothScrollPreview(page);
  const reloadBtn = page.getByRole("button", { name: /Reload section/i }).first();
  if (await reloadBtn.isVisible().catch(() => false)) {
    await humanClick(page, reloadBtn);
    await smoothScrollPreview(page);
  }
}

export async function humanClickSidebarIfVisible(page, href) {
  const link = page.locator(`aside[aria-label="Sidebar navigation"] a[href="${href}"]`).first();
  if (await link.isVisible().catch(() => false)) {
    await humanClickSidebar(page, href);
    return true;
  }
  return false;
}

export async function humanLogin(page, email, password, { expectStatus = 200 } = {}) {
  await dismissVisibleToasts(page);
  const curPath = new URL(page.url()).pathname;
  if (!curPath.startsWith("/login")) {
    const loginNavLink = page.locator('header a[href="/login"]').first();
    await humanClick(page, loginNavLink);
    await page.waitForURL((url) => url.pathname === "/login", { timeout: 25_000 });
    await smoothScrollPreview(page);
  } else {
    await waitForAllLoadingDone(page, 20_000);
    await installVisualPointer(page);
  }

  await humanType(page, page.locator("#login-email"), email);
  await humanType(page, page.locator("#login-password"), password);

  const res = await humanSubmitAndAwait(page, {
    button: page.locator('form button[type="submit"]'),
    urlPattern: "/api/login",
    method: "POST",
    expectedStatus: expectStatus,
  });

  if (expectStatus === 200) {
    await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 25_000 });
    await smoothScrollPreview(page);
  }
  return res;
}

export async function humanLogout(page) {
  await dismissVisibleToasts(page);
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

export async function getBrowserApiHeaders(page) {
  const { token, schoolId, deptId } = await page.evaluate(() => ({
    token: window.localStorage.getItem("token"),
    schoolId: window.localStorage.getItem("active_school_id"),
    deptId: window.localStorage.getItem("active_department_id"),
  }));
  return {
    Authorization: `Bearer ${token}`,
    ...(schoolId ? { "X-School-Id": schoolId } : {}),
    ...(deptId ? { "X-Department-Id": deptId } : {}),
    Accept: "application/json",
  };
}

export async function getSuperAdminToken(request) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await request.post(`${API_URL}/login`, {
        data: { email: ACTORS.superAdmin.email, password: ACTORS.superAdmin.password },
        timeout: 30_000,
      });
      if (!res.ok()) return null;
      const json = await res.json().catch(() => null);
      return json?.token || json?.access_token || null;
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
  }
  return null;
}
