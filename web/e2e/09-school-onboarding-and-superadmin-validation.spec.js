import { test, expect } from "@playwright/test";
import {
  ACTORS,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  logoutViaUI,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

test.describe.serial("09 — School Plan Registration & Super Admin Validation Full Flow", () => {
  test.skip(IS_PROD_SAFE, "Mutating suite skipped in prod-safe mode");
  const stamp = Date.now();
  const school1Name = `Elitist Stem ${stamp}`;
  const school1Email = `owner.elitist.${stamp}@niro.test`;
  const school1Pass = "StrongPass123!";
  let school1Id = null;
  let school1Slug = null;

  const school2Name = `Fake Reject Academy ${stamp}`;
  const school2Email = `owner.reject.${stamp}@niro.test`;
  const school2Pass = "StrongPass123!";
  let school2Id = null;

  test("1. Guest explores plans, validates onboarding form errors, and submits School #1 (E-Learn Yearly) & School #2 (Enterprise Custom)", async ({ page }) => {
    const diag = attachDiagnostics(page);
    try {
      await page.goto("/");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Test Pricing Billing & Currency toggles actually update prices
      const starterCard = page.locator('[data-label="landing-plan-card-starter"]');
      await expect(starterCard).toBeVisible();
      const dzdAnnualText = await starterCard.textContent();

      await page.locator('[data-label="landing-billing-monthly"]').click();
      const dzdMonthlyText = await starterCard.textContent();
      expect(dzdMonthlyText).not.toEqual(dzdAnnualText);

      await page.locator('[data-label="landing-currency-usd"]').click();
      const usdMonthlyText = await starterCard.textContent();
      expect(usdMonthlyText).not.toEqual(dzdMonthlyText);

      // Switch back to DZD + Annual before clicking E-Learn CTA
      await page.locator('[data-label="landing-currency-dzd"]').click();
      await page.locator('[data-label="landing-billing-annual"]').click();

      // Test Hero CTA switches to Register mode or click E-Learn Plan CTA
      await page.locator('[data-label="landing-plan-cta-elearn"]').click();
      const regForm = page.locator('[data-label="register-school-form"]');
      await expect(regForm).toBeVisible();
      await expect(page.locator('[data-label="register-school-plan"]')).toHaveValue("elearn");
      await expect(page.locator('[data-label="register-school-cycle"]')).toHaveValue("yearly");

      // Test client-side validation on empty submission
      await page.locator('[data-label="register-school-submit"]').click();
      await expect(regForm.getByText(/please enter/i).first()).toBeVisible();

      // Test password mismatch validation
      await page.locator('[data-label="register-school-name"]').fill(school1Name);
      await page.locator('[data-label="register-owner-firstname"]').fill("Nassim");
      await page.locator('[data-label="register-owner-lastname"]').fill("Khelifi");
      await page.locator('[data-label="register-school-email"]').fill(school1Email);
      await page.locator('[data-label="register-school-phone"]').fill("+213550112233");
      await page.locator('[data-label="register-school-password"]').fill(school1Pass);
      await page.locator('[data-label="register-school-password-confirm"]').fill("WrongConfirm!");
      await page.locator('[data-label="register-school-submit"]').click();
      await expect(regForm.getByText(/do not match/i)).toBeVisible();

      // Submit valid School #1 (E-Learn Yearly)
      await page.locator('[data-label="register-school-password-confirm"]').fill(school1Pass);
      await page.locator('[data-label="register-school-notes"]').fill("2 physical branches + E-Learn digital classes");

      const reg1Promise = page.waitForResponse(
        (res) => res.url().includes("/api/public/schools/register") && res.request().method() === "POST"
      );
      await page.locator('[data-label="register-school-submit"]').click();
      const reg1Res = await reg1Promise;
      expect(reg1Res.status()).toBe(201);
      const reg1Json = await reg1Res.json();
      school1Id = reg1Json.school.id;
      school1Slug = reg1Json.school.slug;
      expect(reg1Json.school.status).toBe("pending");

      await expect(page.locator('[data-label="register-school-success"]')).toBeVisible();
      await expect(page.locator('[data-label="register-school-success"]')).toContainText(school1Name);

      // Reset form via Register Another School button and register School #2 (Enterprise Custom)
      await page.locator('[data-label="register-school-another"]').click();
      await expect(page.locator('[data-label="register-school-name"]')).toHaveValue("");

      // Click Enterprise Plan CTA -> confirms Enterprise preferences appear cleanly
      await page.locator('[data-label="landing-plan-cta-enterprise"]').click();
      await expect(page.locator('[data-label="register-pref-departments"]')).toBeVisible();

      await page.locator('[data-label="register-school-name"]').fill(school2Name);
      await page.locator('[data-label="register-owner-firstname"]').fill("Walid");
      await page.locator('[data-label="register-owner-lastname"]').fill("Boudiaf");
      await page.locator('[data-label="register-school-email"]').fill(school2Email);
      await page.locator('[data-label="register-school-phone"]').fill("+213550778899");
      await page.locator('[data-label="register-school-password"]').fill(school2Pass);
      await page.locator('[data-label="register-school-password-confirm"]').fill(school2Pass);
      await page.locator('[data-label="register-pref-departments"]').fill("12");
      await page.locator('[data-label="register-pref-students"]').fill("5000");

      const reg2Promise = page.waitForResponse(
        (res) => res.url().includes("/api/public/schools/register") && res.request().method() === "POST"
      );
      await page.locator('[data-label="register-school-submit"]').click();
      const reg2Res = await reg2Promise;
      expect(reg2Res.status()).toBe(201);
      const reg2Json = await reg2Res.json();
      school2Id = reg2Json.school.id;
      expect(reg2Json.school.status).toBe("pending");

      await assertNoVisualOverflow(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("2. Pending school public site returns 404 and owner login is strictly blocked (403 Pending)", async ({ page }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [403, 404] });
    try {
      expect(school1Slug).toBeTruthy();

      // Pending school is NOT exposed on public tenant landing page
      await page.goto(`/s/${school1Slug}`);
      await waitForAllLoadingDone(page);
      await expect(page.getByText(school1Name)).toHaveCount(0);

      // Attempting login before validation fails with 403 and clear pending message
      await page.goto("/login");
      await waitForAllLoadingDone(page);
      await page.locator("#login-email").fill(school1Email);
      await page.locator("#login-password").fill(school1Pass);

      const loginPromise = page.waitForResponse(
        (res) => res.url().includes("/api/login") && res.request().method() === "POST"
      );
      await page.locator('form button[type="submit"]').click();
      const loginRes = await loginPromise;
      expect(loginRes.status()).toBe(403);
      await expect(page.getByText(/pending Super Admin validation/i)).toBeVisible();

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("3. Super Admin validates schools (Reject #2, Approve #1 + payment, Edit Flags, Suspend/Reactivate, Switch, Platform Wallet)", async ({ browser, page }) => {
    const diag = attachDiagnostics(page);
    try {
      await loginViaUI(page, ACTORS.superAdmin);
      await page.goto("/dashboard");
      await waitForAllLoadingDone(page);

      // Global Hub KPI reflects pending schools & Validate CTA appears on pending row
      await expect(page.locator('[data-label="kpi-total-schools"]')).toContainText(/pending/i);
      await page.locator("#global-schools-search").fill(school1Name);
      const hubValidateBtn = page.locator(`[data-label="hub-validate-school-${school1Id}"]`);
      await expect(hubValidateBtn).toBeVisible();
      await hubValidateBtn.click();

      // Lands directly on /saas/schools?status=pending
      await page.waitForURL(/\/saas\/schools\?status=pending/);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Verify both registered schools show in Pending filter
      await expect(page.locator(`[data-label="school-card-${school1Id}"]`)).toBeVisible();
      await expect(page.locator(`[data-label="school-card-${school2Id}"]`)).toBeVisible();

      // Step 3A: Reject School #2 via Validate modal
      await page.locator(`[data-label="school-validate-btn-${school2Id}"]`).click();
      const valDialog = page.locator('[data-label="validate-school-dialog"]');
      await expect(valDialog).toBeVisible();
      await expect(valDialog).toContainText(school2Name);
      await page.locator('[data-label="validate-reason-input"]').fill("Missing accredited ministry document.");

      const rejectPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/schools/${school2Id}/validate`) && res.request().method() === "POST"
      );
      await page.locator('[data-label="validate-reject-btn"]').click();
      expect((await rejectPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Confirm School #2 moved to Rejected filter
      await page.locator('[data-label="schools-filter-rejected"]').click();
      await expect(page.locator(`[data-label="school-card-${school2Id}"]`)).toBeVisible();
      await expect(page.locator(`[data-label="school-status-badge-${school2Id}"]`)).toContainText(/rejected/i);

      // Return to Pending filter and Approve School #1 with payment recorded into Platform Wallet
      await page.locator('[data-label="schools-filter-pending"]').click();
      await page.locator(`[data-label="school-validate-btn-${school1Id}"]`).click();
      await expect(valDialog).toBeVisible();
      await page.locator('[data-label="validate-plan-select"]').selectOption("elearn");
      await page.locator('[data-label="validate-cycle-select"]').selectOption("yearly");
      await page.locator('[data-label="validate-max-depts"]').fill("4");
      await page.locator('[data-label="validate-max-students"]').fill("800");
      await page.locator('[data-label="validate-record-payment"]').check();
      await page.locator('[data-label="validate-payment-amount"]').fill("422400");
      await page.locator('[data-label="validate-payment-method"]').selectOption("bank_transfer");
      await page.locator('[data-label="validate-discount-percent"]').fill("20");
      await page.locator('[data-label="validate-reason-input"]').fill("Approved annual E-Learn subscription.");

      const approvePromise = page.waitForResponse(
        (res) => res.url().includes(`/api/schools/${school1Id}/validate`) && res.request().method() === "POST"
      );
      await page.locator('[data-label="validate-approve-btn"]').click();
      expect((await approvePromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      // Verify School #1 now appears under Active filter
      await page.locator('[data-label="schools-filter-active"]').click();
      await page.locator('[data-label="schools-search-input"]').fill(school1Name);
      await expect(page.locator(`[data-label="school-card-${school1Id}"]`)).toBeVisible();
      await expect(page.locator(`[data-label="school-status-badge-${school1Id}"]`)).toContainText(/active/i);

      // Step 3B: Edit Modal — toggle online_exams feature flag off, save, reopen & re-enable
      await page.locator(`[data-label="school-edit-btn-${school1Id}"]`).click();
      const onlineExamsFlag = page.locator('[data-label="school-flag-online_exams"]');
      await expect(onlineExamsFlag).toBeChecked();
      await onlineExamsFlag.uncheck();

      const updatePromise = page.waitForResponse(
        (res) => res.url().includes(`/api/schools/${school1Id}`) && res.request().method() === "PUT"
      );
      await page.locator('[data-label="school-form-submit"]').click();
      expect((await updatePromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="school-edit-btn-${school1Id}"]`).click();
      await expect(page.locator('[data-label="school-flag-online_exams"]')).not.toBeChecked();
      await page.locator('[data-label="school-flag-online_exams"]').check();
      await page.locator('[data-label="school-form-submit"]').click();
      await waitForAllLoadingDone(page);

      // Step 3C: Suspend School #1 -> test suspended owner login (403) -> Reactivate School #1
      const suspendPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/schools/${school1Id}/validate`) && res.request().method() === "POST"
      );
      await page.locator(`[data-label="school-suspend-btn-${school1Id}"]`).click();
      expect((await suspendPromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="schools-filter-suspended"]').click();
      await expect(page.locator(`[data-label="school-status-badge-${school1Id}"]`)).toContainText(/suspended/i);

      // Separate incognito context verifies suspended login gets 403
      const guestCtx = await browser.newContext();
      const guestPage = await guestCtx.newPage();
      const guestDiag = attachDiagnostics(guestPage, { allowStatuses: [403] });
      try {
        await guestPage.goto(`${process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:5174"}/login`);
        await waitForAllLoadingDone(guestPage);
        await guestPage.locator("#login-email").fill(school1Email);
        await guestPage.locator("#login-password").fill(school1Pass);
        const suspLogin = guestPage.waitForResponse(
          (res) => res.url().includes("/api/login") && res.request().method() === "POST"
        );
        await guestPage.locator('form button[type="submit"]').click();
        expect((await suspLogin).status()).toBe(403);
        await expect(guestPage.getByText(/suspended/i)).toBeVisible();
        guestDiag.assertClean();
      } finally {
        guestDiag.dispose();
        await guestCtx.close();
      }

      // Reactivate School #1
      const reactivatePromise = page.waitForResponse(
        (res) => res.url().includes(`/api/schools/${school1Id}/validate`) && res.request().method() === "POST"
      );
      await page.locator(`[data-label="school-reactivate-btn-${school1Id}"]`).click();
      expect((await reactivatePromise).status()).toBe(200);
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="schools-filter-active"]').click();
      await page.locator('[data-label="schools-search-input"]').fill(school1Name);
      await expect(page.locator(`[data-label="school-status-badge-${school1Id}"]`)).toContainText(/active/i);

      // Step 3D: Switch active school & test Departments / Pages links
      await page.locator(`[data-label="school-switch-btn-${school1Id}"]`).click();
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="school-departments-link-${school1Id}"]`).click();
      await page.waitForURL(new RegExp(`/saas/schools/${school1Id}/departments`));
      await waitForAllLoadingDone(page);

      // Step 3E: Check Niro Platform ERP shows Platform Wallet & recorded subscription
      await page.goto("/saas/platform");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="niro-platform-wallet-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-platform-ledger-table"]')).toContainText(school1Name);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("4. Rejected owner stays blocked (403) while Approved owner logs in, opens workspace & public landing works", async ({ page }) => {
    // Rejected School #2 owner still blocked
    const diagDenied = attachDiagnostics(page, { allowStatuses: [403] });
    try {
      await page.goto("/login");
      await waitForAllLoadingDone(page);
      await page.locator("#login-email").fill(school2Email);
      await page.locator("#login-password").fill(school2Pass);
      const rejLogin = page.waitForResponse(
        (res) => res.url().includes("/api/login") && res.request().method() === "POST"
      );
      await page.locator('form button[type="submit"]').click();
      expect((await rejLogin).status()).toBe(403);
      await expect(page.getByText(/rejected/i)).toBeVisible();
      diagDenied.assertClean();
    } finally {
      diagDenied.dispose();
    }

    // Approved School #1 owner signs in cleanly, opens Principal Desk, E-Learn, and Public Landing
    const diagOk = attachDiagnostics(page);
    try {
      await loginViaUI(page, { email: school1Email, password: school1Pass });
      await page.goto("/principal-desk");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="principal-desk-shell"]')).toBeVisible();

      await page.goto("/elearn/dashboard");
      await waitForAllLoadingDone(page);

      await logoutViaUI(page);
      await page.goto(`/s/${school1Slug}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      diagOk.assertClean();
    } finally {
      diagOk.dispose();
    }
  });
});
