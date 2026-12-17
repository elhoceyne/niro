import {
  ACTORS,
  API_URL,
  attachDiagnostics,
  clearFlowState,
  expect,
  getBrowserApiHeaders,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanPause,
  humanSelect,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  smoothScrollPreview,
  test,
  updateFlowState,
  waitForAllLoadingDone,
  HUMAN_AFTER_NAV_MS,
} from "./helpers/humanHelpers.js";

test.describe("Flow 02 — Client Registration Cases, Super Admin Validation & Base School Setup", () => {
  test("Register 2 schools (E-Learn + Enterprise), validate/reject/suspend/reactivate, then setup levels, multi-role staff RBAC, and amphitheaters", async ({
    page,
    request,
  }) => {
    test.setTimeout(900_000);
    const diag = attachDiagnostics(page, { allowStatuses: [403, 404] });
    clearFlowState();

    const stamp = Date.now().toString().slice(-6);
    const school1Name = `Flow Academy ${stamp}`;
    const school1Email = `flow.owner1.${stamp}@niro.test`;
    const school1Pass = "FlowOwner123!";
    const school2Name = `Flow Reject ${stamp}`;
    const school2Email = `flow.owner2.${stamp}@niro.test`;
    const school2Pass = "FlowOwner123!";

    let school1Id = null;
    let school1Slug = null;
    let school2Id = null;
    let frontDeskUserId = null;
    let coordinatorUserId = null;
    let createdLevelId = null;
    let amphiMultiId = null;
    let amphi2dId = null;

    try {
      // 1. Guest explores landing plans & submits validation negative cases + 2 registrations
      await openHomeOnce(page);
      await humanClick(page, page.locator('[data-label="landing-billing-monthly"]'));
      await humanClick(page, page.locator('[data-label="landing-currency-usd"]'));
      await humanClick(page, page.locator('[data-label="landing-billing-annual"]'));
      await humanClick(page, page.locator('[data-label="landing-currency-dzd"]'));

      await humanClick(page, page.locator('[data-label="landing-plan-cta-elearn"]'));
      const regForm = page.locator('[data-label="register-school-form"]');
      await expect(regForm).toBeVisible();

      // Test empty & password mismatch validation before valid fill
      await humanClick(page, page.locator('[data-label="register-school-submit"]'));
      await expect(regForm.getByText(/please enter/i).first()).toBeVisible();

      await humanType(page, page.locator('[data-label="register-school-name"]'), school1Name);
      await humanType(page, page.locator('[data-label="register-owner-firstname"]'), "Nassim");
      await humanType(page, page.locator('[data-label="register-owner-lastname"]'), "Khelifi");
      await humanType(page, page.locator('[data-label="register-school-email"]'), school1Email);
      await humanType(page, page.locator('[data-label="register-school-phone"]'), "+213550112233");
      await humanType(page, page.locator('[data-label="register-school-password"]'), school1Pass);
      await humanType(
        page,
        page.locator('[data-label="register-school-password-confirm"]'),
        "Mismatch!"
      );
      await humanClick(page, page.locator('[data-label="register-school-submit"]'));
      await expect(regForm.getByText(/do not match/i)).toBeVisible();

      await humanType(
        page,
        page.locator('[data-label="register-school-password-confirm"]'),
        school1Pass
      );
      await humanType(
        page,
        page.locator('[data-label="register-school-notes"]'),
        "Full multi-dept + E-Learn + Dawarat + Library school"
      );

      const reg1Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="register-school-submit"]'),
        urlPattern: "/api/public/schools/register",
        method: "POST",
        expectedStatus: 201,
      });
      const reg1Json = await reg1Res.json();
      school1Id = reg1Json.school.id;
      school1Slug = reg1Json.school.slug;

      // Register School #2 (Enterprise Custom) to test rejection path
      await humanClick(page, page.locator('[data-label="register-school-another"]'));
      await humanClick(page, page.locator('[data-label="landing-plan-cta-enterprise"]'));
      await expect(page.locator('[data-label="register-pref-departments"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="register-school-name"]'), school2Name);
      await humanType(page, page.locator('[data-label="register-owner-firstname"]'), "Walid");
      await humanType(page, page.locator('[data-label="register-owner-lastname"]'), "Boudiaf");
      await humanType(page, page.locator('[data-label="register-school-email"]'), school2Email);
      await humanType(page, page.locator('[data-label="register-school-phone"]'), "+213550778899");
      await humanType(page, page.locator('[data-label="register-school-password"]'), school2Pass);
      await humanType(
        page,
        page.locator('[data-label="register-school-password-confirm"]'),
        school2Pass
      );
      await humanType(page, page.locator('[data-label="register-pref-departments"]'), "12");
      await humanType(page, page.locator('[data-label="register-pref-students"]'), "5000");

      const reg2Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="register-school-submit"]'),
        urlPattern: "/api/public/schools/register",
        method: "POST",
        expectedStatus: 201,
      });
      school2Id = (await reg2Res.json()).school.id;

      // Verify pending school #1 owner login is blocked with 403
      await humanLogin(page, school1Email, school1Pass, { expectStatus: 403 });
      await expect(page.getByText(/pending Super Admin validation/i).first()).toBeVisible();

      // 2. Super Admin validates: rejects School #2, approves School #1 with payment, suspend -> reactivate
      await humanLogin(page, ACTORS.superAdmin.email, ACTORS.superAdmin.password);
      await humanType(page, page.locator("#global-schools-search"), school1Name);
      await humanClick(page, page.locator(`[data-label="hub-validate-school-${school1Id}"]`));
      await page.waitForURL(/\/saas\/schools\?status=pending/, { timeout: 25_000 });
      await smoothScrollPreview(page);

      // Reject School #2
      await humanClick(page, page.locator(`[data-label="school-validate-btn-${school2Id}"]`));
      await expect(page.locator('[data-label="validate-school-dialog"]')).toBeVisible();
      await humanType(
        page,
        page.locator('[data-label="validate-reason-input"]'),
        "Incomplete accreditation documentation."
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="validate-reject-btn"]'),
        urlPattern: `/api/schools/${school2Id}/validate`,
        method: "POST",
        expectedStatus: 200,
      });
      await humanClick(page, page.locator('[data-label="schools-filter-rejected"]'));
      await expect(page.locator(`[data-label="school-status-badge-${school2Id}"]`)).toContainText(
        /rejected/i
      );

      // Approve School #1 with E-Learn Yearly + Payment
      await humanClick(page, page.locator('[data-label="schools-filter-pending"]'));
      await humanClick(page, page.locator(`[data-label="school-validate-btn-${school1Id}"]`));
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
        "Approved E-Learn Yearly subscription."
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="validate-approve-btn"]'),
        urlPattern: `/api/schools/${school1Id}/validate`,
        method: "POST",
        expectedStatus: 200,
      });

      // Active -> Suspend -> Reactivate check
      await humanClick(page, page.locator('[data-label="schools-filter-active"]'));
      await humanType(page, page.locator('[data-label="schools-search-input"]'), school1Name);
      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="school-suspend-btn-${school1Id}"]`),
        urlPattern: `/api/schools/${school1Id}/validate`,
        method: "POST",
        expectedStatus: 200,
        afterFillPause: 0,
      });
      await humanClick(page, page.locator('[data-label="schools-filter-suspended"]'));
      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="school-reactivate-btn-${school1Id}"]`),
        urlPattern: `/api/schools/${school1Id}/validate`,
        method: "POST",
        expectedStatus: 200,
        afterFillPause: 0,
      });

      await humanLogout(page);

      // Verify Rejected School #2 owner stays 403 blocked
      await humanLogin(page, school2Email, school2Pass, { expectStatus: 403 });

      // 3. Approved School #1 Owner logs in -> Base Setup (Levels + Multi-Role Staff + Amphitheaters)
      await humanLogin(page, school1Email, school1Pass);

      // Base Setup 3A: Academic Levels (/levels)
      await humanClickSidebar(page, "/levels");
      await humanClick(page, page.locator('[data-label="add-level-btn"]'));
      await expect(page.locator('[data-label="level-form-dialog"]')).toBeVisible();
      await humanSelect(page, page.locator('[data-label="level-education-select"]'), "higher education");
      await humanSelect(page, page.locator('[data-label="level-year-select"]'), "5");
      const levelRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="level-form-submit-btn"]'),
        urlPattern: "/api/levels",
        method: "POST",
        expectedStatus: 200,
      });
      createdLevelId = (await levelRes.json())?.id || null;

      // Base Setup 3B: Staff RBAC — Owner immutability + 2 employees with different permission profiles
      await humanClickSidebar(page, "/users");
      await expect(
        page
          .locator('[data-label="school-staff-rbac-table"] [data-label^="owner-perms-locked-"]')
          .first()
      ).toBeDisabled();

      // Verify API rejects mutating owner permissions (403)
      const ownerHeaders = await getBrowserApiHeaders(page);
      const staffListRes = await request.get(`${API_URL}/schools/${school1Id}/staff`, {
        headers: ownerHeaders,
      });
      const ownerMember = ((await staffListRes.json())?.data || []).find(
        (m) => m.school_role === "owner" || m.is_school_owner
      );
      if (ownerMember?.id) {
        const ownerMutateRes = await request.put(
          `${API_URL}/schools/${school1Id}/staff/${ownerMember.id}/permissions`,
          { headers: ownerHeaders, data: { permissions: ["students"] } }
        );
        expect(ownerMutateRes.status()).toBe(403);
      }

      // Employee 1: Front Desk Staff (students, groups, financials)
      const emp1Email = `desk.staff.${stamp}@niro.test`;
      await humanClick(page, page.locator('[data-label="add-user-btn"]'));
      await humanType(page, page.locator('[data-label="user-lastname-input"]'), `Desk${stamp}`);
      await humanType(page, page.locator('[data-label="user-firstname-input"]'), "Yasmine");
      await humanType(page, page.locator('[data-label="user-birthdate-input"]'), "1993-04-12");
      await humanType(page, page.locator('[data-label="user-birthplace-input"]'), "Algiers");
      await humanType(page, page.locator('[data-label="user-address-input"]'), "Hydra Street");
      await humanSelect(page, page.locator('[data-label="user-gender-select"]'), "female");
      await humanType(page, page.locator('[data-label="user-phone-input"]'), "0555123456");
      await humanType(page, page.locator('[data-label="user-email-input"]'), emp1Email);
      const emp1Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="user-form-submit-btn"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const emp1Json = await emp1Res.json();
      frontDeskUserId = emp1Json?.user?.id || emp1Json?.id;

      await humanClick(page, page.locator(`[data-label="edit-staff-perms-${frontDeskUserId}"]`));
      const permDialog = page.locator('[data-label="staff-permissions-dialog"]');
      await expect(permDialog).toBeVisible();
      await humanClick(page, permDialog.locator('[data-label="staff-perm-students"]'));
      await humanClick(page, permDialog.locator('[data-label="staff-perm-groups"]'));
      await humanSubmitAndAwait(page, {
        button: permDialog.locator('[data-label="save-staff-permissions-btn"]'),
        urlPattern: `/api/schools/${school1Id}/staff/${frontDeskUserId}/permissions`,
        method: "PUT",
        expectedStatus: 200,
      });

      // Employee 2: Scoped Academic Coordinator
      const emp2Email = `coord.staff.${stamp}@niro.test`;
      await humanClick(page, page.locator('[data-label="add-user-btn"]'));
      await humanType(page, page.locator('[data-label="user-lastname-input"]'), `Coord${stamp}`);
      await humanType(page, page.locator('[data-label="user-firstname-input"]'), "Karim");
      await humanType(page, page.locator('[data-label="user-birthdate-input"]'), "1991-09-20");
      await humanType(page, page.locator('[data-label="user-birthplace-input"]'), "Oran");
      await humanType(page, page.locator('[data-label="user-address-input"]'), "Centre");
      await humanSelect(page, page.locator('[data-label="user-gender-select"]'), "male");
      await humanType(page, page.locator('[data-label="user-phone-input"]'), "0555654321");
      await humanType(page, page.locator('[data-label="user-email-input"]'), emp2Email);
      const emp2Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="user-form-submit-btn"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const emp2Json = await emp2Res.json();
      coordinatorUserId = emp2Json?.user?.id || emp2Json?.id;

      await humanClick(page, page.locator(`[data-label="edit-staff-perms-${coordinatorUserId}"]`));
      await expect(permDialog).toBeVisible();
      await humanClick(page, permDialog.locator('[data-label="staff-perm-groups"]'));
      await humanSubmitAndAwait(page, {
        button: permDialog.locator('[data-label="save-staff-permissions-btn"]'),
        urlPattern: `/api/schools/${school1Id}/staff/${coordinatorUserId}/permissions`,
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(permDialog).not.toBeVisible({ timeout: 15_000 });

      // Base Setup 3C: Amphitheaters (Multi-Level Rotated Theater + 2D Classroom)
      await humanClickSidebar(page, "/dawarat/dashboard");
      await humanClickSidebar(page, "/dawarat/amphitheaters");

      // Venue 1: Multi-Level Rotated Theater
      await humanClick(page, page.locator('[data-label="add-amphitheater-btn"]'));
      await expect(page.locator('[data-label="amphi-form-dialog"]')).toBeVisible();
      await humanType(
        page,
        page.locator('[data-label="amphi-name-input"]'),
        `Grand Amphitheater ${stamp}`
      );
      await humanType(page, page.locator('[data-label="amphi-location-input"]'), "Wing A Atrium");
      await humanSelect(
        page,
        page.locator('[data-label="amphi-venue-type"]'),
        "multi_level_theater"
      );
      await humanClick(page, page.locator('[data-label="venue-add-level"]'));
      await humanClick(page, page.locator('[data-label="venue-add-block"]'));
      const amphi1Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="amphi-save"]'),
        urlPattern: "/api/amphitheaters",
        method: "POST",
        expectedStatus: 201,
      });
      const amphi1Json = await amphi1Res.json();
      amphiMultiId = amphi1Json?.data?.id || amphi1Json?.id;

      await humanClick(page, page.locator(`[data-label="amphi-preview-${amphiMultiId}"]`));
      const previewDialog = page.locator('[data-label="amphi-preview-dialog"]');
      await expect(previewDialog.locator('[data-label="venue-seat-map"]')).toBeVisible();
      await humanPause(page, HUMAN_AFTER_NAV_MS);
      await humanClick(page, previewDialog.locator("button[aria-label]").first());

      // Venue 2: Simple 2D Classroom
      await humanClick(page, page.locator('[data-label="add-amphitheater-btn"]'));
      await humanType(
        page,
        page.locator('[data-label="amphi-name-input"]'),
        `Workshop Room 2D ${stamp}`
      );
      await humanType(page, page.locator('[data-label="amphi-location-input"]'), "Floor 1");
      await humanSelect(page, page.locator('[data-label="amphi-venue-type"]'), "classroom_2d");
      const amphi2Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="amphi-save"]'),
        urlPattern: "/api/amphitheaters",
        method: "POST",
        expectedStatus: 201,
      });
      const amphi2Json = await amphi2Res.json();
      amphi2dId = amphi2Json?.data?.id || amphi2Json?.id;

      updateFlowState({
        stamp,
        school1Id,
        school1Slug,
        school1Name,
        school1OwnerEmail: school1Email,
        school1OwnerPass: school1Pass,
        school2Id,
        frontDeskUserId,
        coordinatorUserId,
        createdLevelId,
        amphiMultiId,
        amphi2dId,
      });

      await humanLogout(page);
      diag.assertClean();
    } catch (err) {
      updateFlowState({ school1Id, school2Id, frontDeskUserId, coordinatorUserId });
      throw err;
    } finally {
      diag.dispose();
    }
  });
});
