import {
  ACTORS,
  API_URL,
  attachDiagnostics,
  expect,
  test,
  waitForAllLoadingDone,
} from "../helpers/fixtures.js";

const HUMAN_TYPE_DELAY = Number(process.env.HUMAN_TYPE_DELAY ?? 55);
const HUMAN_CLICK_PAUSE_MS = Number(process.env.HUMAN_CLICK_PAUSE_MS ?? 700);
const HUMAN_AFTER_FILL_MS = Number(process.env.HUMAN_AFTER_FILL_MS ?? 1500);
const HUMAN_AFTER_SUBMIT_MS = Number(process.env.HUMAN_AFTER_SUBMIT_MS ?? 2200);
const HUMAN_AFTER_NAV_MS = Number(process.env.HUMAN_AFTER_NAV_MS ?? 2000);

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function humanPause(page, ms) {
  if (ms > 0) {
    await page.waitForTimeout(ms);
  }
}

async function humanClick(page, locator) {
  const target = locator.first();
  await expect(target).toBeVisible({ timeout: 25_000 });
  await target.scrollIntoViewIfNeeded();
  await target.hover();
  await humanPause(page, HUMAN_CLICK_PAUSE_MS);
  await target.click();
}

async function humanType(page, locator, text) {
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

async function humanSelect(page, locator, value) {
  const target = locator.first();
  await expect(target).toBeVisible({ timeout: 20_000 });
  await target.scrollIntoViewIfNeeded();
  await target.hover();
  await humanPause(page, Math.round(HUMAN_CLICK_PAUSE_MS * 0.6));
  await target.selectOption(value);
}

async function humanSelectDropdown(page, scope, baseLabel, searchTerm, optionPattern) {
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

async function humanSubmitAndAwait(
  page,
  { button, urlPattern, method = "POST", expectedStatus = [200, 201], afterFillPause = HUMAN_AFTER_FILL_MS }
) {
  await humanPause(page, afterFillPause);
  const target = button.first();
  await expect(target).toBeVisible({ timeout: 20_000 });
  await target.scrollIntoViewIfNeeded();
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
  await waitForAllLoadingDone(page, 25_000);
  return response;
}

async function humanInspectPage(page) {
  await waitForAllLoadingDone(page, 25_000);
  const firstHalf = Math.round(HUMAN_AFTER_NAV_MS * 0.5);
  const secondHalf = Math.max(0, HUMAN_AFTER_NAV_MS - firstHalf);
  await humanPause(page, firstHalf);
  await page.evaluate(() => {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (maxScroll > 60) {
      window.scrollTo({ top: Math.min(340, maxScroll), behavior: "smooth" });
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

async function humanLogin(page, email, password, { expectStatus = 200 } = {}) {
  const curPath = new URL(page.url()).pathname;
  if (!curPath.startsWith("/login")) {
    const loginNavLink = page.locator('header a[href="/login"]').first();
    await humanClick(page, loginNavLink);
    await page.waitForURL((url) => url.pathname === "/login", { timeout: 25_000 });
    await humanInspectPage(page);
  } else {
    await waitForAllLoadingDone(page, 20_000);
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
    await humanInspectPage(page);
  }
  return res;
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

async function getBrowserApiHeaders(page) {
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

test.describe("Complete Logical Live E2E Walkthrough (All Actors, Real Flows, Single Chrome Tab)", () => {
  test("Full 9-Phase End-to-End Platform Logical Flow on Live Site with Cleanup", async ({
    page,
    request,
  }) => {
    test.setTimeout(2_400_000);
    const diag = attachDiagnostics(page, { allowStatuses: [403, 409, 422] });

    const stamp = Date.now();
    const shortStamp = String(stamp).slice(-6);
    const newSchoolName = `Walkthrough Academy ${shortStamp}`;
    const newOwnerEmail = `walkthrough.owner.${shortStamp}@niro.test`;
    const newOwnerPass = "WalkPass123!";
    let newSchoolId = null;

    const createdPlanCode = `walk_${shortStamp}`;
    let createdPlanId = null;
    let createdPlatformExpenseId = null;

    const deptSlug = `walk-virtual-${shortStamp}`;
    const staffEmail = `walk.staff.${shortStamp}@niro.test`;
    let createdStaffUserId = null;

    const teacherFirst = `Prof${shortStamp}`;
    const teacherEmail = `walk.prof.${shortStamp}@niro.test`;
    let createdTeacherUserId = null;

    const fixedGroupName = `Walk Fixed ${shortStamp}`;
    const pctGroupName = `Walk Pct ${shortStamp}`;
    let fixedGroupId = null;

    const studentFirst = `Nour${shortStamp}`;
    const studentEmail = `walk.student.${shortStamp}@niro.test`;
    let createdStudentId = null;
    let createdStudentUserId = null;

    let createdExamId = null;

    const track = {
      sessionDateFuture: "2027-07-15",
      sessionDateToday: todayIso(),
    };

    try {
      // =====================================================================
      // PHASE 1: GUEST -> PLANS -> NEW SCHOOL REGISTRATION -> 403 PENDING GATE
      // (Only page.goto in the entire 9-phase flow)
      // =====================================================================
      await page.goto("/");
      await humanInspectPage(page);

      await humanClick(page, page.locator('[data-label="landing-billing-monthly"]'));
      await humanClick(page, page.locator('[data-label="landing-currency-usd"]'));
      await humanClick(page, page.locator('[data-label="landing-billing-annual"]'));
      await humanClick(page, page.locator('[data-label="landing-currency-dzd"]'));

      await humanClick(page, page.locator('[data-label="landing-plan-cta-elearn"]'));
      const regForm = page.locator('[data-label="register-school-form"]');
      await expect(regForm).toBeVisible();

      await humanType(page, page.locator('[data-label="register-school-name"]'), newSchoolName);
      await humanType(page, page.locator('[data-label="register-owner-firstname"]'), "Nassim");
      await humanType(page, page.locator('[data-label="register-owner-lastname"]'), "Khelifi");
      await humanType(page, page.locator('[data-label="register-school-email"]'), newOwnerEmail);
      await humanType(page, page.locator('[data-label="register-school-phone"]'), "+213550112233");
      await humanType(page, page.locator('[data-label="register-school-password"]'), newOwnerPass);
      await humanType(
        page,
        page.locator('[data-label="register-school-password-confirm"]'),
        newOwnerPass
      );
      await humanType(
        page,
        page.locator('[data-label="register-school-notes"]'),
        "Multi-department + E-Learn live walkthrough school"
      );

      const regRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="register-school-submit"]'),
        urlPattern: "/api/public/schools/register",
        method: "POST",
        expectedStatus: 201,
      });
      const regJson = await regRes.json();
      newSchoolId = regJson?.school?.id || null;
      expect(newSchoolId).toBeTruthy();
      expect(regJson?.school?.status).toBe("pending");
      await expect(page.locator('[data-label="register-school-success"]')).toBeVisible();

      // Pending owner login must be strictly blocked (403 Pending Super Admin validation)
      await humanLogin(page, newOwnerEmail, newOwnerPass, { expectStatus: 403 });
      await expect(page.getByText(/pending Super Admin validation/i).first()).toBeVisible();

      // =====================================================================
      // PHASE 2: NIRO SUPER ADMIN -> APPROVE SCHOOL + PAYMENT -> PLATFORM ERP
      // =====================================================================
      await humanLogin(page, ACTORS.superAdmin.email, ACTORS.superAdmin.password);

      await humanType(page, page.locator("#global-schools-search"), newSchoolName);
      await humanClick(page, page.locator(`[data-label="hub-validate-school-${newSchoolId}"]`));
      await page.waitForURL(/\/saas\/schools\?status=pending/, { timeout: 25_000 });
      await humanInspectPage(page);

      await humanClick(page, page.locator(`[data-label="school-validate-btn-${newSchoolId}"]`));
      const valDialog = page.locator('[data-label="validate-school-dialog"]');
      await expect(valDialog).toBeVisible();

      await humanSelect(page, page.locator('[data-label="validate-plan-select"]'), "elearn");
      await humanSelect(page, page.locator('[data-label="validate-cycle-select"]'), "yearly");
      await humanType(page, page.locator('[data-label="validate-max-depts"]'), "8");
      await humanType(page, page.locator('[data-label="validate-max-students"]'), "1000");
      await humanClick(page, page.locator('[data-label="validate-record-payment"]'));
      await humanType(page, page.locator('[data-label="validate-payment-amount"]'), "422400");
      await humanSelect(
        page,
        page.locator('[data-label="validate-payment-method"]'),
        "bank_transfer"
      );
      await humanType(page, page.locator('[data-label="validate-discount-percent"]'), "20");
      await humanType(
        page,
        page.locator('[data-label="validate-reason-input"]'),
        "Approved E-Learn Yearly subscription"
      );

      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="validate-approve-btn"]'),
        urlPattern: `/api/schools/${newSchoolId}/validate`,
        method: "POST",
        expectedStatus: 200,
      });

      await humanClick(page, page.locator('[data-label="schools-filter-active"]'));
      await humanType(page, page.locator('[data-label="schools-search-input"]'), newSchoolName);
      await expect(page.locator(`[data-label="school-status-badge-${newSchoolId}"]`)).toContainText(
        /active/i
      );

      // Suspend -> verify Suspended -> Reactivate
      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="school-suspend-btn-${newSchoolId}"]`),
        urlPattern: `/api/schools/${newSchoolId}/validate`,
        method: "POST",
        expectedStatus: 200,
        afterFillPause: 0,
      });
      await humanClick(page, page.locator('[data-label="schools-filter-suspended"]'));
      await expect(page.locator(`[data-label="school-status-badge-${newSchoolId}"]`)).toContainText(
        /suspended/i
      );
      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="school-reactivate-btn-${newSchoolId}"]`),
        urlPattern: `/api/schools/${newSchoolId}/validate`,
        method: "POST",
        expectedStatus: 200,
        afterFillPause: 0,
      });

      // Platform ERP (/saas/platform): Wallet Adjust + Reversal, Plans CRUD, Expenses CRUD
      await humanClickSidebar(page, "/saas/platform");

      // Credit +1000 then Debit -1000 so net wallet delta on production is 0
      await humanClick(page, page.locator('[data-label="niro-wallet-adjust-btn"]'));
      await expect(page.locator('[data-label="niro-wallet-dialog"]')).toBeVisible();
      await humanSelect(page, page.locator('[data-label="niro-wallet-direction"]'), "in");
      await humanType(page, page.locator('[data-label="niro-wallet-amount"]'), "1000");
      await humanType(
        page,
        page.locator('[data-label="niro-wallet-notes"]'),
        `Walkthrough Deposit ${shortStamp}`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-wallet-save"]'),
        urlPattern: "/api/saas/platform/wallet/adjust",
        method: "POST",
        expectedStatus: 201,
      });

      await humanClick(page, page.locator('[data-label="niro-wallet-adjust-btn"]'));
      await humanSelect(page, page.locator('[data-label="niro-wallet-direction"]'), "out");
      await humanType(page, page.locator('[data-label="niro-wallet-amount"]'), "1000");
      await humanType(
        page,
        page.locator('[data-label="niro-wallet-notes"]'),
        `Walkthrough Reversal ${shortStamp}`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-wallet-save"]'),
        urlPattern: "/api/saas/platform/wallet/adjust",
        method: "POST",
        expectedStatus: 201,
      });

      // Subscription Plan CRUD
      await humanClick(page, page.locator('[data-label="niro-new-plan-btn"]'));
      await expect(page.locator('[data-label="niro-plan-dialog"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="niro-plan-code"]'), createdPlanCode);
      await humanType(
        page,
        page.locator('[data-label="niro-plan-name"]'),
        `Walk Plan ${shortStamp}`
      );
      await humanType(page, page.locator('[data-label="niro-plan-monthly"]'), "45000");
      await humanType(page, page.locator('[data-label="niro-plan-discount"]'), "20");
      await humanType(page, page.locator('[data-label="niro-plan-depts"]'), "5");
      await humanType(page, page.locator('[data-label="niro-plan-students"]'), "1000");

      const createPlanRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-plan-save"]'),
        urlPattern: "/api/saas/platform/plans",
        method: "POST",
        expectedStatus: 201,
      });
      createdPlanId = (await createPlanRes.json())?.plan?.id || null;
      expect(createdPlanId).toBeTruthy();

      await humanClick(page, page.locator('[data-label="niro-tab-plans"]'));
      await expect(page.locator('[data-label="niro-plans-table"]')).toContainText(
        `Walk Plan ${shortStamp}`
      );

      await humanClick(page, page.locator(`[data-label="niro-edit-plan-${createdPlanId}"]`));
      await humanType(
        page,
        page.locator('[data-label="niro-plan-name"]'),
        `Walk Plan Pro ${shortStamp}`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-plan-save"]'),
        urlPattern: `/api/saas/platform/plans/${createdPlanId}`,
        method: "PUT",
        expectedStatus: 200,
      });

      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="niro-toggle-plan-${createdPlanId}"]`),
        urlPattern: `/api/saas/platform/plans/${createdPlanId}`,
        method: "PUT",
        expectedStatus: 200,
        afterFillPause: 0,
      });

      await humanClick(page, page.locator(`[data-label="niro-delete-plan-${createdPlanId}"]`));
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: `/api/saas/platform/plans/${createdPlanId}`,
        method: "DELETE",
        expectedStatus: 200,
        afterFillPause: 300,
      });
      createdPlanId = null;

      // Platform Expense Create + Delete
      await humanClick(page, page.locator('[data-label="niro-new-expense-btn"]'));
      await expect(page.locator('[data-label="niro-expense-dialog"]')).toBeVisible();
      await humanType(
        page,
        page.locator('[data-label="niro-expense-title"]'),
        `Walk Expense ${shortStamp}`
      );
      await humanType(page, page.locator('[data-label="niro-expense-amount"]'), "4000");
      await humanSelect(page, page.locator('[data-label="niro-expense-status"]'), "pending");

      const expRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-expense-save"]'),
        urlPattern: "/api/saas/platform/expenses",
        method: "POST",
        expectedStatus: 201,
      });
      createdPlatformExpenseId = (await expRes.json())?.expense?.id || null;
      expect(createdPlatformExpenseId).toBeTruthy();

      await humanClick(page, page.locator('[data-label="niro-tab-expenses"]'));
      await humanClick(
        page,
        page.locator(`[data-label="niro-delete-expense-${createdPlatformExpenseId}"]`)
      );
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: `/api/saas/platform/expenses/${createdPlatformExpenseId}`,
        method: "DELETE",
        expectedStatus: 200,
        afterFillPause: 300,
      });
      createdPlatformExpenseId = null;

      await humanLogout(page);

      // =====================================================================
      // PHASE 3: APPROVED SCHOOL OWNER -> DEPTS -> STAFF RBAC -> LEVELS -> TEACHERS -> GROUPS -> SESSIONS (409 GUARD)
      // =====================================================================
      await humanLogin(page, newOwnerEmail, newOwnerPass);

      // Multi-Department Create & Edit
      await humanClickSidebar(page, "/saas/departments");
      await humanClick(page, page.locator('[data-label="dept-new-btn"]'));
      const deptDialog = page.locator('[data-label="department-form-dialog"]');
      await expect(deptDialog).toBeVisible();

      await humanType(
        page,
        page.locator('[data-label="dept-name-input"]'),
        `Walk Virtual ${shortStamp}`
      );
      await humanType(page, page.locator('[data-label="dept-slug-input"]'), deptSlug);
      await humanSelect(page, page.locator('[data-label="dept-type-select"]'), "academy");
      await humanType(
        page,
        page.locator('[data-label="dept-description-input"]'),
        "Virtual branch for walkthrough"
      );
      await humanSelect(page, page.locator('[data-label="dept-location-type-select"]'), "virtual");
      const seedLandingToggle = page.locator('[data-label="dept-seed-landing-toggle"]');
      if (await seedLandingToggle.isChecked()) {
        await seedLandingToggle.uncheck();
      }

      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="dept-form-submit-btn"]'),
        urlPattern: /\/api\/schools\/[^/]+\/departments$/,
        method: "POST",
        expectedStatus: 201,
      });

      await humanClick(page, page.locator(`[data-label="dept-edit-${deptSlug}"]`));
      await humanType(
        page,
        page.locator('[data-label="dept-name-input"]'),
        `Walk Virtual Updated ${shortStamp}`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="dept-form-submit-btn"]'),
        urlPattern: /\/api\/schools\/[^/]+\/departments\/[^/]+$/,
        method: "PUT",
        expectedStatus: 200,
      });

      // Staff Creation & Permission Sync on /users
      await humanClickSidebar(page, "/users");
      await expect(
        page.locator('[data-label="school-staff-rbac-table"] [data-label^="owner-perms-locked-"]').first()
      ).toBeDisabled();

      await humanClick(page, page.locator('[data-label="add-user-btn"]'));
      await expect(page.locator('[data-label="user-form-dialog"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="user-lastname-input"]'), `Staff${shortStamp}`);
      await humanType(page, page.locator('[data-label="user-firstname-input"]'), "Yasmine");
      await humanType(page, page.locator('[data-label="user-birthdate-input"]'), "1993-04-12");
      await humanType(page, page.locator('[data-label="user-birthplace-input"]'), "Algiers");
      await humanType(page, page.locator('[data-label="user-address-input"]'), "Hydra Street");
      await humanSelect(page, page.locator('[data-label="user-gender-select"]'), "female");
      await humanType(page, page.locator('[data-label="user-phone-input"]'), "0555123456");
      await humanType(page, page.locator('[data-label="user-email-input"]'), staffEmail);

      const staffCreateRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="user-form-submit-btn"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: 201,
      });
      const staffJson = await staffCreateRes.json();
      createdStaffUserId = staffJson?.user?.id || staffJson?.id;
      expect(createdStaffUserId).toBeTruthy();

      await humanClick(page, page.locator(`[data-label="edit-staff-perms-${createdStaffUserId}"]`));
      const permDialog = page.locator('[data-label="staff-permissions-dialog"]');
      await expect(permDialog).toBeVisible();
      await humanClick(page, permDialog.locator('[data-label="staff-perm-students"]'));
      await humanClick(page, permDialog.locator('[data-label="staff-perm-groups"]'));
      await humanSubmitAndAwait(page, {
        button: permDialog.locator('[data-label="save-staff-permissions-btn"]'),
        urlPattern: new RegExp(`/api/schools/[^/]+/staff/${createdStaffUserId}/permissions$`),
        method: "PUT",
        expectedStatus: 200,
      });

      // Academic Levels (/levels)
      await humanClickSidebar(page, "/levels");
      await humanClick(page, page.locator('[data-label="add-level-btn"]'));
      await expect(page.locator('[data-label="level-form-dialog"]')).toBeVisible();
      await humanSelect(page, page.locator('[data-label="level-education-select"]'), "higher education");
      await humanSelect(page, page.locator('[data-label="level-year-select"]'), "5");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="level-form-submit-btn"]'),
        urlPattern: /\/api\/levels$/,
        method: "POST",
        expectedStatus: 200,
      });

      // Teachers (/teachers)
      await humanClickSidebar(page, "/teachers");
      await humanClick(page, page.locator('[data-label="add-teacher-btn"]'));
      const teacherDialog = page.locator('[data-label="teacher-form-dialog"]');
      await expect(teacherDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="teacher-lastname-input"]'), "Merabet");
      await humanType(page, page.locator('[data-label="teacher-firstname-input"]'), teacherFirst);
      await humanType(page, page.locator('[data-label="teacher-birthdate-input"]'), "1987-06-18");
      await humanType(page, page.locator('[data-label="teacher-birthplace-input"]'), "Oran");
      await humanType(page, page.locator('[data-label="teacher-address-input"]'), "Hai Yasmine");
      await humanSelect(page, page.locator('[data-label="teacher-gender-select"]'), "male");
      await humanType(page, page.locator('[data-label="teacher-percentage-input"]'), "65");
      await humanType(page, page.locator('[data-label="teacher-phone-1"]'), "0555223344");
      await humanType(page, page.locator('[data-label="teacher-email-input"]'), teacherEmail);
      await humanSelect(page, page.locator('[data-label="teacher-levels-select"]'), "higher education");
      await humanSelectDropdown(page, teacherDialog, "teacher-module", "Math", /Math/i);

      const teacherCreateRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="teacher-form-submit-btn"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: 201,
      });
      createdTeacherUserId = (await teacherCreateRes.json())?.id;
      expect(createdTeacherUserId).toBeTruthy();

      // Groups (/groups): Fixed-Cut + Percentage-Cut Monthly Group
      await humanClickSidebar(page, "/groups");

      // Group 1 (Fixed Cut, Monthly)
      await humanClick(page, page.locator('[data-label="add-group-btn"]'));
      const groupDialog = page.locator('[data-label="group-form-dialog"]');
      await expect(groupDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="group-name-input"]'), fixedGroupName);
      await humanSelectDropdown(page, groupDialog, "group-teacher", "", null);
      await humanSelectDropdown(page, groupDialog, "group-module", "", null);
      await humanSelectDropdown(page, groupDialog, "group-level", "", null);
      await humanSelect(page, page.locator('[data-label="group-type-select"]'), "normal");
      await humanClick(page, page.locator('[data-label="group-cut-type-fixed"]'));
      await humanType(page, page.locator('[data-label="group-fixed-cut"]'), "1500");
      await humanSelect(page, page.locator('[data-label="group-fixed-scope"]'), "per_session");
      await humanType(page, page.locator('[data-label="group-nb-session-input"]'), "4");
      await humanType(page, page.locator('[data-label="group-capacity-input"]'), "20");
      await humanType(page, page.locator('[data-label="group-price-input"]'), "4000");
      await humanSelect(page, page.locator('[data-label="group-billing-interval"]'), "monthly");

      const fixedRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="group-next"]'),
        urlPattern: /\/api\/groups$/,
        method: "POST",
        expectedStatus: 200,
      });
      fixedGroupId = (await fixedRes.json())?.id;
      expect(fixedGroupId).toBeTruthy();
      await humanClick(page, page.locator('[data-label="group-save"]'));
      await expect(groupDialog).not.toBeVisible();

      // Group 2 (Percentage Cut, Monthly)
      await humanClick(page, page.locator('[data-label="add-group-btn"]'));
      await expect(groupDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="group-name-input"]'), pctGroupName);
      await humanSelectDropdown(page, groupDialog, "group-teacher", "", null);
      await humanSelectDropdown(page, groupDialog, "group-module", "", null);
      await humanSelectDropdown(page, groupDialog, "group-level", "", null);
      await humanSelect(page, page.locator('[data-label="group-type-select"]'), "special");
      await humanClick(page, page.locator('[data-label="group-cut-type-percentage"]'));
      await humanType(page, page.locator('[data-label="group-percentage"]'), "60");
      await humanType(page, page.locator('[data-label="group-nb-session-input"]'), "4");
      await humanType(page, page.locator('[data-label="group-capacity-input"]'), "15");
      await humanType(page, page.locator('[data-label="group-price-input"]'), "3500");
      await humanSelect(page, page.locator('[data-label="group-billing-interval"]'), "monthly");

      const pctRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="group-next"]'),
        urlPattern: /\/api\/groups$/,
        method: "POST",
        expectedStatus: 200,
      });
      const pctGroupId = (await pctRes.json())?.id;
      expect(pctGroupId).toBeTruthy();
      await humanClick(page, page.locator('[data-label="group-save"]'));
      await expect(groupDialog).not.toBeVisible();

      // Sessions (/sessions): Book today's weekly session (for Attendance) + Future A1 vs A1 409 conflict -> resolve A2
      await humanClickSidebar(page, "/sessions");
      await humanClick(page, page.locator('[data-label="sessions-tab-edit"]'));
      await waitForAllLoadingDone(page);

      // Today's repeating weekly session for Group 1 in Room A2 (appears immediately in Attendance sheet)
      await humanClick(page, page.locator('[data-label="schedule-session-btn"]'));
      const sessionDialog = page.locator('[data-label="session-form-dialog"]');
      await expect(sessionDialog).toBeVisible();
      await humanSelect(page, page.locator('[data-label="session-classroom-select"]'), "A2");
      await humanType(page, page.locator('[data-label="session-date-input"]'), track.sessionDateToday);
      await humanType(page, page.locator('[data-label="session-start-time-input"]'), "14:00");
      await humanType(page, page.locator('[data-label="session-end-time-input"]'), "15:30");
      await humanSelectDropdown(page, sessionDialog, "session-group", fixedGroupName, fixedGroupName);
      await humanSelect(page, page.locator('[data-label="session-repeating-select"]'), "weekly");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${fixedGroupId}/sessions$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(sessionDialog).not.toBeVisible();

      // Future session Room A1 for Group 1
      await humanClick(page, page.locator('[data-label="schedule-session-btn"]'));
      await humanSelect(page, page.locator('[data-label="session-classroom-select"]'), "A1");
      await humanType(page, page.locator('[data-label="session-date-input"]'), track.sessionDateFuture);
      await humanType(page, page.locator('[data-label="session-start-time-input"]'), "09:00");
      await humanType(page, page.locator('[data-label="session-end-time-input"]'), "10:30");
      await humanSelectDropdown(page, sessionDialog, "session-group", fixedGroupName, fixedGroupName);
      await humanSelect(page, page.locator('[data-label="session-repeating-select"]'), "once");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${fixedGroupId}/sessions$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(sessionDialog).not.toBeVisible();

      // Overlapping booking in same Room A1 -> asserts 409 conflict banner -> resolves in Room A2
      await humanClick(page, page.locator('[data-label="schedule-session-btn"]'));
      await humanSelect(page, page.locator('[data-label="session-classroom-select"]'), "A1");
      await humanType(page, page.locator('[data-label="session-date-input"]'), track.sessionDateFuture);
      await humanType(page, page.locator('[data-label="session-start-time-input"]'), "09:30");
      await humanType(page, page.locator('[data-label="session-end-time-input"]'), "11:00");
      await humanSelectDropdown(page, sessionDialog, "session-group", pctGroupName, pctGroupName);
      await humanSelect(page, page.locator('[data-label="session-repeating-select"]'), "once");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${pctGroupId}/sessions$`),
        method: "POST",
        expectedStatus: 409,
      });
      await expect(page.locator('[data-label="session-conflict-banner"]')).toBeVisible();

      await humanSelect(page, page.locator('[data-label="session-classroom-select"]'), "A2");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="session-submit-btn"]'),
        urlPattern: new RegExp(`/api/groups/${pctGroupId}/sessions$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(sessionDialog).not.toBeVisible();

      // =====================================================================
      // PHASE 4: STUDENT LIFECYCLE -> PRINCIPAL DESK -> ATTENDANCE -> FINANCE ERP
      // =====================================================================
      await humanClickSidebar(page, "/students");

      await humanClick(page, page.locator('[data-label="student-register"]'));
      const studentDialog = page.locator('[data-label="student-form-dialog"]');
      await expect(studentDialog).toBeVisible();

      await humanType(page, page.locator('[data-label="student-lastname-input"]'), "Benali");
      await humanType(page, page.locator('[data-label="student-firstname-input"]'), studentFirst);
      await humanType(page, page.locator('[data-label="student-birthplace-input"]'), "Algiers");
      await humanType(page, page.locator('[data-label="student-address-input"]'), "Hydra");
      await humanType(page, page.locator('[data-label="student-birthdate-input"]'), "2009-05-14");
      await humanSelect(page, page.locator('[data-label="student-gender-select"]'), "female");
      await humanType(page, page.locator('[data-label="student-email-input"]'), studentEmail);
      await humanSelectDropdown(page, studentDialog, "student-level", "", null);
      await humanType(page, page.locator('[data-label="student-phone-1"]'), "0555443322");

      const studentCreateRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="student-save"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const studentPayload = await studentCreateRes.json();
      createdStudentId = studentPayload?.id || studentPayload?.student?.id;
      createdStudentUserId = studentPayload?.user_id || studentPayload?.user?.id;
      expect(createdStudentId).toBeTruthy();
      expect(createdStudentUserId).toBeTruthy();

      await humanType(page, page.locator("#students-table-search"), studentEmail);
      await waitForAllLoadingDone(page);
      const studentRow = page
        .locator('[data-label="students-table"] tbody tr', { hasText: studentEmail })
        .first();
      await expect(
        studentRow.locator(`[data-label="student-status-badge-${createdStudentUserId}"]`)
      ).toContainText(/Pending/i);

      // 422 pre-activation enrollment gate
      const ownerHeaders = await getBrowserApiHeaders(page);
      const preEnrollRes = await request.post(`${API_URL}/students/${createdStudentId}/groups`, {
        headers: ownerHeaders,
        data: {
          groups: [
            {
              id: fixedGroupId,
              nb_session: 4,
              rest_session: 4,
              price_per_month: 4000,
              current_month: 1,
              current_nb_session: 1,
              percentage: 50,
              discount: 0,
            },
          ],
        },
      });
      expect(preEnrollRes.status()).toBe(422);

      // Activate student & enroll into Group 1
      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="student-activate-${createdStudentUserId}"]`),
        urlPattern: new RegExp(`/api/students/${createdStudentId}/activate$`),
        method: "POST",
        expectedStatus: 200,
        afterFillPause: 0,
      });
      await expect(
        studentRow.locator(`[data-label="student-status-badge-${createdStudentUserId}"]`)
      ).toContainText(/Activated/i);

      await humanClick(page, page.locator(`[data-label="student-select-${createdStudentUserId}"]`));
      await humanClick(page, page.locator('[data-label="student-register-group"]'));
      const regDialog = page.locator('[data-label="student-info-dialog"]');
      await expect(regDialog).toBeVisible();
      await humanClick(
        page,
        page.locator('[data-label="group-register-table"] [data-label^="group-register-checkbox-"]').first()
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="group-register-submit-btn"]'),
        urlPattern: new RegExp(`/api/students/${createdStudentId}/groups$`),
        method: "POST",
        expectedStatus: 200,
      });

      // Open Principal Desk from Navbar
      await humanClick(page, page.locator('header a[href="/principal-desk"]').first());
      await page.waitForURL((u) => u.pathname === "/principal-desk", { timeout: 25_000 });
      await humanInspectPage(page);

      // Pay for Student Group via GroupPayModal + Stepper + Receipt + By Sessions mode
      await humanType(page, page.locator('[data-label="desk-students-search"]'), studentFirst);
      await humanClick(
        page,
        page.locator('[data-label="desk-student-row"]', { hasText: studentFirst }).first()
      );
      await waitForAllLoadingDone(page);

      await humanClick(page, page.locator('[data-label^="desk-pay-group-"]').first());
      const payDialog = page.locator('[data-label="desk-group-pay-dialog"]');
      await expect(payDialog).toBeVisible();

      const minusBtn = page.locator('[data-label="group-pay-amount-minus"]');
      if (await minusBtn.isEnabled()) {
        await humanClick(page, minusBtn);
        await humanClick(page, page.locator('[data-label="group-pay-amount-plus"]'));
      }
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="group-pay-submit"]'),
        urlPattern: /\/api\/checkouts\/pay-group$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await humanClick(page, page.locator('[data-label="group-pay-done"]'));
      await expect(payDialog).not.toBeVisible();

      // Pay By Sessions mode (2 sessions)
      await humanClick(page, page.locator('[data-label^="desk-pay-group-"]').first());
      await humanClick(page, page.locator('[data-label="group-pay-mode-sessions"]'));
      await humanType(page, page.locator('[data-label="group-pay-sessions-input"]'), "2");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="group-pay-submit"]'),
        urlPattern: /\/api\/checkouts\/pay-group$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await humanClick(page, page.locator('[data-label="group-pay-done"]'));

      // Quick Expense on Desk right panel
      await humanType(page, page.locator('[data-label="desk-expense-amount"]'), "650");
      await humanType(
        page,
        page.locator('[data-label="desk-expense-description"]'),
        `Desk Quick Exp ${shortStamp}`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="desk-expense-submit"]'),
        urlPattern: /\/api\/expenses$/,
        method: "POST",
        expectedStatus: 201,
      });

      // Settle Teacher Payout on Principal Desk -> Verify 409 Double-Pay -> Export CSV -> Void Reversal
      await humanClick(
        page,
        page.locator('[data-label="desk-teacher-row"]', { hasText: teacherFirst }).first()
      );
      const settleTeacherBtn = page.locator('[data-label="desk-settle-teacher-payout-btn"]');
      const passedToggle = page.locator('[data-label="desk-teacher-card-passed-only"]');
      if (await settleTeacherBtn.isDisabled()) {
        if ((await passedToggle.isVisible()) && (await passedToggle.isChecked())) {
          await humanClick(page, passedToggle);
        }
      }
      if (await settleTeacherBtn.isEnabled()) {
        await humanClick(page, settleTeacherBtn);
        const settleDialog = page.locator('[data-label="desk-settle-teacher-payout-dialog"]');
        await expect(settleDialog).toBeVisible();
        const modalPassedToggle = settleDialog.locator('[data-label="desk-teacher-passed-periods-toggle"]');
        const confirmSettleBtn = page.locator('[data-label="desk-confirm-settle-teacher-payout"]');
        if ((await confirmSettleBtn.isDisabled()) && (await modalPassedToggle.isChecked())) {
          await humanClick(page, modalPassedToggle);
        }
        await humanClick(page, page.locator('[data-label="desk-teacher-method-bank_transfer"]'));
        await humanType(
          page,
          page.locator('[data-label="desk-teacher-payout-notes"]'),
          `Teacher Payout ${shortStamp}`
        );
        const settleTeacherRes = await humanSubmitAndAwait(page, {
          button: confirmSettleBtn,
          urlPattern: /\/api\/payouts\/settle$/,
          method: "POST",
          expectedStatus: 201,
        });
        const settledPayout = (await settleTeacherRes.json())?.payout;
        if (settledPayout?.id) {
          const exportCsvPromise = page.waitForResponse(
            (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET"
          );
          await humanClick(page, page.locator('[data-label="desk-export-teacher-payouts"]'));
          expect((await exportCsvPromise).status()).toBe(200);

          await humanClick(
            page,
            page.locator(`[data-label="desk-void-teacher-payout-${settledPayout.id}"]`)
          );
          await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
          await humanSubmitAndAwait(page, {
            button: page.locator('[data-label="niro-alert-confirm"]'),
            urlPattern: new RegExp(`/api/payouts/${settledPayout.id}/void$`),
            method: "POST",
            expectedStatus: 200,
            afterFillPause: 300,
          });
        }
      }

      // Close Principal Desk back to /dashboard
      await humanClick(page, page.locator('[data-label="close-principal-desk"]'));
      await page.waitForURL((u) => u.pathname === "/dashboard", { timeout: 25_000 });
      await humanInspectPage(page);

      // Attendance Sheet: create sheet from today's Group 1 session & mark Student present
      await humanClickSidebar(page, "/attendance");
      await humanClick(page, page.locator('[data-label="presence-new-btn"]'));
      const presenceDialog = page.locator('[data-label="presence-sessions-dialog"]');
      await expect(presenceDialog).toBeVisible();
      await waitForAllLoadingDone(page);

      const sessionEvent = presenceDialog
        .locator(".fc-event", { hasText: teacherFirst })
        .first();
      if (await sessionEvent.isVisible().catch(() => false)) {
        const presenceRes = await humanSubmitAndAwait(page, {
          button: sessionEvent,
          urlPattern: "/api/attendance/presence",
          method: "POST",
          expectedStatus: 200,
          afterFillPause: 0,
        });
        const presenceId = (await presenceRes.json())?.id;
        await humanClick(page, presenceDialog.locator('[data-label="dialog-close"]'));
        if (presenceId) {
          const sheetCard = page.locator(`[data-label="presence-sheet-${presenceId}"]`);
          const presentBox = sheetCard.locator(`[data-label="presence-checkbox-${createdStudentId}"]`);
          await humanSubmitAndAwait(page, {
            button: presentBox,
            urlPattern: "/api/attendance/mark/presence",
            method: "POST",
            expectedStatus: 200,
            afterFillPause: 0,
          });
          await expect(sheetCard).toContainText("1 / 1");
        }
      } else {
        await humanClick(page, presenceDialog.locator('[data-label="dialog-close"]'));
      }

      // School Financials (/financials -> /financials/expenses -> /financials/transactions + CSV)
      await humanClickSidebar(page, "/financials");
      await humanClickSidebar(page, "/financials/expenses");
      await humanClick(page, page.locator('[data-label="add-expense-btn"]'));
      await expect(page.locator('[data-label="expense-form-dialog"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="expense-total-input"]'), "1750");
      await humanType(page, page.locator('[data-label="expense-type-input"]'), "Supplies Walkthrough");
      await humanType(page, page.locator('[data-label="expense-date"]'), track.sessionDateToday);
      await humanType(
        page,
        page.locator('[data-label="expense-description-input"]'),
        `FIN-EXP-${shortStamp}`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="expense-form-submit-btn"]'),
        urlPattern: /\/api\/expenses$/,
        method: "POST",
        expectedStatus: 201,
      });

      await humanClickSidebar(page, "/financials/transactions");
      await humanClick(page, page.locator('[data-label="ledger-dir-out"]'));
      await humanType(page, page.locator("#ledger-transactions-search"), `FIN-EXP-${shortStamp}`);
      await waitForAllLoadingDone(page);
      const ledgerExportPromise = page.waitForResponse(
        (res) => res.url().includes("/api/ledger/transactions/export") && res.request().method() === "GET"
      );
      await humanClick(page, page.locator('[data-label="ledger-export-csv"]'));
      expect((await ledgerExportPromise).status()).toBe(200);
      await humanClick(page, page.locator('[data-label="ledger-clear-filters"]'));

      // =====================================================================
      // PHASE 5: LIBRARY PORTAL (EXTERNAL AUTHOR PRODUCT -> ORDER -> PAY -> ROYALTY)
      // =====================================================================
      await humanClickSidebar(page, "/library/dashboard");
      await humanClickSidebar(page, "/library/products");

      const bookName = `Walk Book ${shortStamp}`;
      const authorName = `Walk Author ${shortStamp}`;
      await humanClick(page, page.locator('[data-label="add-product-btn"]'));
      await expect(page.locator('[data-label="product-form-dialog"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="product-name"]'), bookName);
      await humanType(page, page.locator('[data-label="product-purchase-price"]'), "400");
      await humanType(page, page.locator('[data-label="product-price"]'), "1500");
      await humanType(page, page.locator('[data-label="product-qte"]'), "25");
      await humanType(
        page,
        page.locator('[data-label="product-description"]'),
        `Walkthrough book ${shortStamp}`
      );
      await humanClick(page, page.locator('[data-label="ownership-author"]'));
      await humanType(page, page.locator('[data-label="product-author-name"]'), authorName);
      await humanClick(page, page.locator('[data-label="author-cut-type-fixed"]'));
      await humanType(page, page.locator('[data-label="product-author-cut-value"]'), "300");

      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="product-save"]'),
        urlPattern: /\/api\/products$/,
        method: "POST",
        expectedStatus: 201,
      });

      // Ensure library client exists on new school before creating order
      const libClientsRes = await request.get(`${API_URL}/clients?role=client&page=1`, {
        headers: ownerHeaders,
      });
      const libClientsJson = await libClientsRes.json();
      if ((libClientsJson?.data || []).length === 0) {
        await request.post(`${API_URL}/clients`, {
          headers: ownerHeaders,
          data: {
            role: "client",
            firstname: "Kamel",
            lastname: `Reader${shortStamp}`,
            email: `kamel.reader.${shortStamp}@niro.test`,
            address: "Algiers",
            birthplace: "Algiers",
            birthdate: "2001-02-14",
            gender: "male",
            phone_numbers: ["0555778899"],
          },
        });
      }

      await humanClickSidebar(page, "/library/orders");
      await humanClick(page, page.locator('[data-label="add-order-btn"]'));
      const orderDialog = page.locator('[data-label="order-form-dialog"]');
      await expect(orderDialog).toBeVisible();
      await humanSelectDropdown(page, orderDialog, "order-client", "", null);
      await humanSelectDropdown(page, orderDialog, "order-product-1", "", bookName);
      await humanType(page, page.locator('[data-label="order-product-qty-1"]'), "2");

      const createOrderRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="order-save"]'),
        urlPattern: /\/api\/orders\/clients\//,
        method: "POST",
        expectedStatus: 201,
      });
      const createOrderJson = await createOrderRes.json();
      const orderId = createOrderJson?.id || createOrderJson?.order?.id;
      expect(orderId).toBeTruthy();

      await humanClick(page, page.locator(`[data-label="pay-order-${orderId}"]`));
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/orders/${orderId}/pay$`),
        method: "POST",
        expectedStatus: 200,
        afterFillPause: 300,
      });
      const orderReceiptDialog = page.locator('[data-label="order-receipt-dialog"]');
      await expect(orderReceiptDialog).toBeVisible();
      await humanClick(page, orderReceiptDialog.locator("button[aria-label]").first());

      // Author Royalties Settle & Void Reversal
      await humanClick(page, page.locator('[data-label="nav-author-payouts"]'));
      await humanInspectPage(page);
      const authorRow = page
        .locator('[data-label="author-royalties-table"] tbody tr', { hasText: authorName })
        .first();
      await expect(authorRow).toBeVisible();
      await humanClick(page, authorRow.locator('[data-label^="settle-author-"]'));
      await expect(page.locator('[data-label="settle-author-payout-dialog"]')).toBeVisible();
      await humanClick(page, page.locator('[data-label="payout-method-bank_transfer"]'));
      await humanType(page, page.locator('[data-label="payout-notes"]'), `Royalty ${shortStamp}`);
      const settleAuthorRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="confirm-settle-author-payout"]'),
        urlPattern: /\/api\/payouts\/settle$/,
        method: "POST",
        expectedStatus: 201,
      });
      const authorPayoutId = (await settleAuthorRes.json())?.payout?.id;
      if (authorPayoutId) {
        await humanClick(page, page.locator(`[data-label="void-author-payout-${authorPayoutId}"]`));
        await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
        await humanSubmitAndAwait(page, {
          button: page.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/payouts/${authorPayoutId}/void$`),
          method: "POST",
          expectedStatus: 200,
          afterFillPause: 300,
        });
      }

      // =====================================================================
      // PHASE 6: DAWARAT PORTAL (MULTI-LEVEL AMPHITHEATER + SEAT BOOKING + PAY)
      // =====================================================================
      await humanClickSidebar(page, "/dawarat/dashboard");
      await humanClickSidebar(page, "/dawarat/amphitheaters");

      await humanClick(page, page.locator('[data-label="add-amphitheater-btn"]'));
      await expect(page.locator('[data-label="amphi-form-dialog"]')).toBeVisible();
      await humanType(
        page,
        page.locator('[data-label="amphi-name-input"]'),
        `Walk Grand Hall ${shortStamp}`
      );
      await humanType(page, page.locator('[data-label="amphi-location-input"]'), "Floor 2 Atrium");
      await humanSelect(
        page,
        page.locator('[data-label="amphi-venue-type"]'),
        "multi_level_theater"
      );
      await humanClick(page, page.locator('[data-label="venue-add-level"]'));
      await humanClick(page, page.locator('[data-label="venue-add-block"]'));

      const amphiCreateRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="amphi-save"]'),
        urlPattern: /\/api\/amphitheaters$/,
        method: "POST",
        expectedStatus: 201,
      });
      const amphiJson = await amphiCreateRes.json();
      const createdAmphiId = amphiJson?.data?.id || amphiJson?.id;
      expect(createdAmphiId).toBeTruthy();

      await humanClick(page, page.locator(`[data-label="amphi-preview-${createdAmphiId}"]`));
      const amphiPreview = page.locator('[data-label="amphi-preview-dialog"]');
      await expect(amphiPreview.locator('[data-label="venue-seat-map"]')).toBeVisible();
      await humanPause(page, HUMAN_AFTER_NAV_MS);
      await humanClick(page, amphiPreview.locator("button[aria-label]").first());

      await humanClickSidebar(page, "/dawarat/groups");
      await humanClick(page, page.locator('[data-label="add-dawarat-btn"]'));
      const dawForm = page.locator('[data-label="dawarat-form-dialog"]');
      await expect(dawForm).toBeVisible();
      await humanType(
        page,
        dawForm.locator('[data-label="dawarat-name-input"]'),
        `Walk Workshop ${shortStamp}`
      );
      await humanType(page, dawForm.locator("#dawarat-annex"), "city center");
      await humanSelectDropdown(page, dawForm, "dawarat-amphi", "", null);
      await humanSelectDropdown(page, dawForm, "dawarat-level", "", null);
      await waitForAllLoadingDone(page);
      await humanSelectDropdown(page, dawForm, "dawarat-teacher", "", null);
      await humanSelectDropdown(page, dawForm, "dawarat-module", "", null);
      await humanSelect(page, dawForm.locator('[data-label="dawarat-cut-type"]'), "percentage");
      await humanType(page, dawForm.locator('[data-label="dawarat-percentage"]'), "60");
      await humanType(page, dawForm.locator('[data-label="dawarat-sessions-input"]'), "4");
      await humanType(page, dawForm.locator('[data-label="dawarat-capacity-input"]'), "20");
      await humanType(page, dawForm.locator('[data-label="dawarat-price-input"]'), "4000");

      const dawRes = await humanSubmitAndAwait(page, {
        button: dawForm.locator('[data-label="dawarat-next"]'),
        urlPattern: /\/api\/dawarat$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const dawJson = await dawRes.json();
      const createdDawaratId = dawJson?.id || dawJson?.data?.id;
      expect(createdDawaratId).toBeTruthy();

      await humanClick(page, dawForm.locator('[data-label="dawarat-save"]'));
      await expect(dawForm).toBeHidden();

      // Switch department selector to All Departments if needed so new dawarat row shows cleanly
      const dawDeptCombo = page.getByRole("combobox", { name: /All Departments/i }).first();
      if (await dawDeptCombo.isVisible().catch(() => false)) {
        await humanSelect(page, dawDeptCombo, "");
        await waitForAllLoadingDone(page);
      }
      await humanClick(page, page.locator(`[data-label="dawarat-info-${createdDawaratId}"]`));
      const dawInfo = page.locator('[data-label="dawarat-info-dialog"]');
      await expect(dawInfo).toBeVisible();

      await humanClick(page, page.locator('[data-label="info-add-ticket-btn"]'));
      const ticketDialog = page.locator('[data-label="info-ticket-form-dialog"]');
      await expect(ticketDialog).toBeVisible();
      await humanSelectDropdown(page, ticketDialog, "ticket-student", "", null);
      const seatMap = ticketDialog.locator('[data-label="venue-seat-map"]');
      if (await seatMap.isVisible().catch(() => false)) {
        const freeSeat = seatMap.locator('[data-label^="venue-seat-"]:not([disabled])').first();
        if (await freeSeat.isVisible().catch(() => false)) {
          await humanClick(page, freeSeat);
        }
      }
      const ticketCreateRes = await humanSubmitAndAwait(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: /\/api\/tickets$/,
        method: "POST",
        expectedStatus: 201,
      });
      const ticketJson = await ticketCreateRes.json();
      const createdTicketId = ticketJson?.data?.id || ticketJson?.id;
      expect(createdTicketId).toBeTruthy();

      await humanClick(page, dawInfo.locator(`[data-label="info-pay-ticket-${createdTicketId}"]`));
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${createdTicketId}/pay$`),
        method: "POST",
        expectedStatus: 200,
        afterFillPause: 300,
      });

      // Close Dawarat info dialog
      await humanClick(page, dawInfo.locator('[data-label="dialog-close"]').first());
      await expect(dawInfo).toBeHidden();

      // =====================================================================
      // PHASE 7: E-LEARN PORTAL (WHITEBOARD STUDIO, MEETING LOBBY, COURSE BUILDER & PLAYER)
      // =====================================================================
      await humanClickSidebar(page, "/elearn/dashboard");
      await expect(page.locator('[data-label="elearn-dashboard-page"]')).toBeVisible();

      // Whiteboards: create -> live studio -> lock -> back via UI button -> delete
      await humanClick(page, page.locator('[data-label="elearn-quick-whiteboards"]'));
      await page.waitForURL((u) => u.pathname === "/elearn/whiteboards", { timeout: 25_000 });
      await humanInspectPage(page);

      await humanClick(page, page.locator('[data-label="elearn-create-wb-btn"]'));
      await humanType(
        page,
        page.locator('[data-label="elearn-wb-title-input"]'),
        `Walk Miro Board ${shortStamp}`
      );
      const wbCreateRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="elearn-wb-submit-btn"]'),
        urlPattern: /\/api\/elearn\/whiteboards$/,
        method: "POST",
        expectedStatus: 201,
      });
      const wbJson = await wbCreateRes.json();
      const wbId = wbJson?.id ?? wbJson?.whiteboard?.id ?? wbJson?.data?.id;
      await expect(page.locator('[data-label="whiteboard-studio"]')).toBeVisible();
      await humanClick(page, page.locator('[data-label="wb-toggle-lock-btn"]'));
      await humanClick(page, page.locator('[data-label="wb-studio-back-btn"]'));
      await humanInspectPage(page);
      if (wbId) {
        await humanClick(page, page.locator(`[data-label="delete-whiteboard-${wbId}"]`));
        await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
        await humanSubmitAndAwait(page, {
          button: page.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/elearn/whiteboards/${wbId}$`),
          method: "DELETE",
          expectedStatus: 200,
          afterFillPause: 300,
        });
      }

      // WebRTC Meetings: create -> lobby -> back to meetings via UI button -> delete
      await humanClickSidebar(page, "/elearn/meetings");
      await humanClick(page, page.locator('[data-label="elearn-create-mt-btn"]'));
      await humanType(
        page,
        page.locator('[data-label="elearn-mt-title-input"]'),
        `Walk WebRTC ${shortStamp}`
      );
      const mtCreateRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="elearn-mt-submit-btn"]'),
        urlPattern: /\/api\/elearn\/meetings$/,
        method: "POST",
        expectedStatus: 201,
      });
      const mtJson = await mtCreateRes.json();
      const mtId = mtJson?.id ?? mtJson?.meeting?.id ?? mtJson?.data?.id;
      await expect(page.locator('[data-label="meeting-lobby"]')).toBeVisible();
      await humanPause(page, HUMAN_AFTER_NAV_MS);
      await humanClick(page, page.getByRole("button", { name: /Back to Meetings/i }));
      await humanInspectPage(page);
      if (mtId) {
        await humanClick(page, page.locator(`[data-label="delete-meeting-${mtId}"]`));
        await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
        await humanSubmitAndAwait(page, {
          button: page.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/elearn/meetings/${mtId}$`),
          method: "DELETE",
          expectedStatus: 200,
          afterFillPause: 300,
        });
      }

      // Courses: create -> CourseBuilder -> back -> CoursePlayer -> back -> Payouts dialog -> delete
      await humanClickSidebar(page, "/elearn/courses");
      await humanClick(page, page.locator('[data-label="elearn-create-course-btn"]'));
      await humanType(
        page,
        page.locator('[data-label="elearn-course-title-input"]'),
        `Walk Physics Course ${shortStamp}`
      );
      const courseCreateRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="elearn-course-create-submit"]'),
        urlPattern: /\/api\/elearn\/courses$/,
        method: "POST",
        expectedStatus: 201,
      });
      const courseJson = await courseCreateRes.json();
      const courseId = courseJson?.id ?? courseJson?.course?.id ?? courseJson?.data?.id;
      await expect(page.locator('[data-label="course-builder-page"]')).toBeVisible();
      await humanPause(page, HUMAN_AFTER_NAV_MS);
      await humanClick(page, page.locator('a[href="/elearn/courses"]').first());
      await humanInspectPage(page);

      if (courseId) {
        await humanClick(page, page.locator(`[data-label="play-course-${courseId}"]`));
        await expect(page.locator('[data-label="elearn-course-player"]')).toBeVisible();
        await humanPause(page, HUMAN_AFTER_NAV_MS);
        await humanClick(page, page.locator('a[href="/elearn/courses"]').first());
        await humanInspectPage(page);

        await humanClick(page, page.locator('[data-label="elearn-course-payouts-btn"]'));
        const coursePayoutsDialog = page.locator('[data-label="elearn-course-payouts-dialog"]');
        await expect(coursePayoutsDialog).toBeVisible();
        await humanClick(page, coursePayoutsDialog.locator("button[aria-label]").first());

        await humanClick(page, page.locator(`[data-label="delete-course-${courseId}"]`));
        await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
        await humanSubmitAndAwait(page, {
          button: page.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: new RegExp(`/api/elearn/courses/${courseId}$`),
          method: "DELETE",
          expectedStatus: 200,
          afterFillPause: 300,
        });
      }

      await humanLogout(page);

      // =====================================================================
      // PHASE 8: ONLINE QCM EXAMS (ADMIN -> STUDENT VIA UI LINK -> TEACHER -> PARENT)
      // =====================================================================
      await humanLogin(page, ACTORS.school1Admin.email, ACTORS.school1Admin.password);

      await humanClickSidebar(page, "/exams");
      await humanClick(page, page.locator('[data-label="create-exam-btn"]'));
      await expect(page.locator('[data-label="exam-form-page"]')).toBeVisible();

      const examTitle = `Walk QCM ${shortStamp}`;
      await humanType(page, page.locator("#exam-title"), examTitle);
      await humanType(page, page.locator("#exam-date"), "2026-12-28T10:30");
      await humanType(page, page.locator("#exam-nb-question"), "1");
      await humanType(page, page.locator("#exam-duration"), "20");
      await humanType(
        page,
        page.locator("#question-0-content"),
        "What is the SI unit of electric charge?"
      );
      await humanType(page, page.locator("#question-0-nb-choice"), "2");
      await humanType(page, page.locator('[data-label="question-0-choice-0"]'), "Coulomb");
      await humanType(page, page.locator('[data-label="question-0-choice-1"]'), "Tesla");
      await humanSelect(page, page.locator("#question-0-answer"), "1");

      const createExamRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="exam-form-save"]'),
        urlPattern: /\/api\/exams$/,
        method: "POST",
        expectedStatus: 200,
      });
      const examJson = await createExamRes.json();
      createdExamId = examJson?.id ?? examJson?.exam?.id;
      expect(createdExamId).toBeTruthy();

      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="exam-open-${createdExamId}"]`),
        urlPattern: new RegExp(`/api/exams/${createdExamId}/open$`),
        method: "PUT",
        expectedStatus: 200,
        afterFillPause: 0,
      });

      await humanLogout(page);

      // Student takes the QCM exam via UI (/my-portal -> /my-exams -> Available Exams -> Take)
      await humanLogin(page, ACTORS.student1.email, ACTORS.student1.password);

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
        }
      }

      await humanClickSidebar(page, "/my-exams");
      await humanClick(page, page.locator('[data-label="student-open-exams-btn"]'));
      await page.waitForURL((u) => u.pathname === "/exams", { timeout: 25_000 });
      await humanInspectPage(page);

      await humanClick(page, page.locator(`[data-label="exam-take-${createdExamId}"]`));
      await expect(page.locator('[data-label="take-exam-page"]')).toBeVisible();
      await humanClick(page, page.locator('[data-label="take-exam-choice-0-1"]'));
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="take-exam-finish-btn"]'),
        urlPattern: new RegExp(`/api/exams/${createdExamId}/student-answers$`),
        method: "POST",
        expectedStatus: 200,
      });
      await page.waitForURL(/\/exams$/, { timeout: 25_000 });

      await humanClickSidebar(page, "/my-checkouts");
      await humanClickSidebar(page, "/my-receipts");
      await humanLogout(page);

      // Admin closes & deletes the test QCM exam cleanly
      await humanLogin(page, ACTORS.school1Admin.email, ACTORS.school1Admin.password);
      await humanClickSidebar(page, "/exams");
      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="exam-close-${createdExamId}"]`),
        urlPattern: new RegExp(`/api/exams/${createdExamId}/close$`),
        method: "DELETE",
        expectedStatus: 200,
        afterFillPause: 0,
      });
      await humanClick(page, page.locator(`[data-label="exam-delete-${createdExamId}"]`));
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/exams/${createdExamId}$`),
        method: "DELETE",
        expectedStatus: 200,
        afterFillPause: 300,
      });
      createdExamId = null;
      await humanLogout(page);

      // Teacher flow
      await humanLogin(page, ACTORS.teacher1.email, ACTORS.teacher1.password);
      for (const path of ["/groups", "/sessions", "/attendance", "/exams"]) {
        await humanClickSidebar(page, path);
      }
      await humanLogout(page);

      // Parent flow: Cross-School /parent-portal Global Wallet Top-Up + Child Allocation
      await humanLogin(page, ACTORS.parent1.email, ACTORS.parent1.password);
      await humanClickSidebar(page, "/parent-portal");

      await humanClick(page, page.locator('[data-label="parent-global-topup-btn"]'));
      const topupDialog = page.locator('[data-label="parent-global-topup-dialog"]');
      await expect(topupDialog).toBeVisible();
      await humanType(page, topupDialog.locator('[data-label="parent-global-topup-amount"]'), "100");
      await humanSubmitAndAwait(page, {
        button: topupDialog.locator('[data-label="parent-global-topup-confirm"]'),
        urlPattern: /\/api\/parent\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: 200,
      });

      await humanClick(page, page.locator('button[data-label^="parent-allocate-"]').first());
      const allocDialog = page.locator('[data-label="parent-allocate-dialog"]');
      await expect(allocDialog).toBeVisible();
      await humanType(page, allocDialog.locator('[data-label="parent-allocate-amount"]'), "100");
      await humanSubmitAndAwait(page, {
        button: allocDialog.locator('[data-label="parent-allocate-confirm"]'),
        urlPattern: /\/api\/parent\/wallet\/allocate$/,
        method: "POST",
        expectedStatus: 200,
      });

      await humanLogout(page);

      diag.assertClean();
    } finally {
      diag.dispose();

      // =====================================================================
      // PHASE 9: COMPREHENSIVE CLEANUP SO LIVE DB RETURNS TO CLEAN BASELINE
      // =====================================================================
      const saLoginRes = await request
        .post(`${API_URL}/login`, {
          data: {
            email: ACTORS.superAdmin.email,
            password: ACTORS.superAdmin.password,
          },
        })
        .catch(() => null);
      const saJson = saLoginRes ? await saLoginRes.json().catch(() => null) : null;
      const saToken = saJson?.token || saJson?.access_token;

      if (saToken) {
        const saHeaders = {
          Authorization: `Bearer ${saToken}`,
          Accept: "application/json",
        };
        if (createdExamId) {
          await request
            .delete(`${API_URL}/exams/${createdExamId}`, { headers: saHeaders })
            .catch(() => {});
        }
        if (createdPlatformExpenseId) {
          await request
            .delete(`${API_URL}/saas/platform/expenses/${createdPlatformExpenseId}`, {
              headers: saHeaders,
            })
            .catch(() => {});
        }
        if (createdPlanId) {
          await request
            .delete(`${API_URL}/saas/platform/plans/${createdPlanId}`, {
              headers: saHeaders,
            })
            .catch(() => {});
        }
        if (newSchoolId) {
          await request
            .delete(`${API_URL}/schools/${newSchoolId}`, { headers: saHeaders })
            .catch(() => {});
        }
        for (const uid of [createdStudentUserId, createdTeacherUserId, createdStaffUserId]) {
          if (uid) {
            await request.delete(`${API_URL}/users/${uid}`, { headers: saHeaders }).catch(() => {});
          }
        }
        const schoolsCheck = await request
          .get(`${API_URL}/schools?perPage=all`, { headers: saHeaders })
          .catch(() => null);
        if (schoolsCheck?.ok()) {
          const payload = await schoolsCheck.json().catch(() => null);
          const list = Array.isArray(payload)
            ? payload
            : payload?.data?.data || payload?.data || payload?.schools || [];
          const leftover = list.filter((s) => s.id === newSchoolId || s.name === newSchoolName);
          expect(leftover, "Temporary walkthrough school was not cleaned up").toEqual([]);
        }
      }
    }
  });
});
