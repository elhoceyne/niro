import { test, expect } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

test.describe.serial("Feature 3A: School Multi-Department Setup & Staff RBAC", () => {
  test.skip(IS_PROD_SAFE, "Mutating suite skipped in prod-safe mode");
  test("Multi-department physical/virtual setup, filters, reorder, edit, and delete on /saas/departments", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const deptName = `E2E Virtual Hub ${stamp}`;
    const deptSlug = `e2e-virtual-${stamp}`;
    const updatedName = `E2E Campus Branch ${stamp}`;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/saas/departments");
    await waitForAllLoadingDone(page);

    const table = page.locator('[data-label="departments-table"]');
    await expect(table).toBeVisible();
    await expect(page.locator('[data-label="dept-quota-badge"]')).toBeVisible();
    await assertNoVisualOverflow(page);

    // 1. Open create dialog and create Virtual Division department (default unchecked, seed_landing unchecked)
    await page.locator('[data-label="dept-new-btn"]').click();
    const dialog = page.locator('[data-label="department-form-dialog"]');
    await expect(dialog).toBeVisible();

    await page.locator('[data-label="dept-name-input"]').fill(deptName);
    await page.locator('[data-label="dept-slug-input"]').fill(deptSlug);
    await page.locator('[data-label="dept-type-select"]').selectOption("academy");
    await page
      .locator('[data-label="dept-description-input"]')
      .fill("Automated E2E virtual department");
    await page.locator('[data-label="dept-location-type-select"]').selectOption("virtual");

    const seedToggle = page.locator('[data-label="dept-seed-landing-toggle"]');
    if (await seedToggle.isChecked()) {
      await seedToggle.uncheck();
    }

    await submitAndAwaitResponse(page, {
      button: page.locator('[data-label="dept-form-submit-btn"]'),
      urlPattern: /\/api\/schools\/[^/]+\/departments$/,
      method: "POST",
      expectedStatus: 201,
    });
    await expect(dialog).not.toBeVisible();

    // Verify new department row + Virtual Division mode badge
    const newRow = table.locator("tbody tr", { hasText: deptName });
    await expect(newRow).toBeVisible();
    await expect(
      newRow.locator(`[data-label="dept-mode-badge-${deptSlug}"]`)
    ).toContainText(/virtual/i);

    // 2. Test mode, type, status, and search filters
    await page.locator('[data-label="dept-mode-filter"]').selectOption("virtual");
    await expect(table.locator("tbody tr", { hasText: deptName })).toBeVisible();

    await page.locator('[data-label="dept-mode-filter"]').selectOption("physical");
    await expect(table.locator("tbody tr", { hasText: deptName })).toHaveCount(0);

    await page.locator('[data-label="dept-mode-filter"]').selectOption("all");
    await page.locator("#departments-search").fill(deptSlug);
    await expect(table.locator("tbody tr", { hasText: deptName })).toBeVisible();
    await page.locator("#departments-search").fill("");

    // 3. Edit department -> switch to Physical Branch + inactive
    await page.locator(`[data-label="dept-edit-${deptSlug}"]`).click();
    await expect(dialog).toBeVisible();
    await page.locator('[data-label="dept-name-input"]').fill(updatedName);
    await page.locator('[data-label="dept-location-type-select"]').selectOption("physical");
    await page.locator('[data-label="dept-is-active-toggle"]').uncheck();

    await submitAndAwaitResponse(page, {
      button: page.locator('[data-label="dept-form-submit-btn"]'),
      urlPattern: /\/api\/schools\/[^/]+\/departments\/[^/]+$/,
      method: "PUT",
      expectedStatus: 200,
    });

    const editedRow = table.locator("tbody tr", { hasText: updatedName });
    await expect(editedRow).toBeVisible();
    await expect(
      editedRow.locator(`[data-label="dept-mode-badge-${deptSlug}"]`)
    ).toContainText(/physical/i);
    await expect(
      editedRow.locator(`[data-label="dept-status-badge-${deptSlug}"]`)
    ).toContainText(/inactive/i);

    // Filter by inactive status then restore
    await page.locator('[data-label="dept-status-filter"]').selectOption("inactive");
    await expect(editedRow).toBeVisible();
    await page.locator('[data-label="dept-status-filter"]').selectOption("all");

    // 4. Test reorder move up button
    const moveUpBtn = page.locator(`[data-label="dept-move-up-${deptSlug}"]`);
    if (await moveUpBtn.isEnabled()) {
      await submitAndAwaitResponse(page, {
        button: moveUpBtn,
        urlPattern: /\/api\/schools\/[^/]+\/departments\/reorder$/,
        method: "POST",
        expectedStatus: 200,
      });
    }

    // 5. Delete temporary department and confirm dialog
    await page.locator(`[data-label="dept-delete-${deptSlug}"]`).click();
    const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
    await expect(alertDialog).toBeVisible();
    await submitAndAwaitResponse(page, {
      button: alertDialog.locator('[data-label="niro-alert-confirm"]'),
      urlPattern: /\/api\/schools\/[^/]+\/departments\/[^/]+$/,
      method: "DELETE",
      expectedStatus: 200,
    });

    await expect(table.locator("tbody tr", { hasText: updatedName })).toHaveCount(0);
    await assertNoVisualOverflow(page);
    diag.assertClean();
    diag.dispose();
  });

  test("School staff creation, department scope assignment, permission sync, and owner immutability on /users", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const staffEmail = `e2e.staff.${stamp}@niro.test`;
    const staffFirst = "Yasmine";
    const staffLast = `Staff${stamp}`;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/users");
    await waitForAllLoadingDone(page);

    const usersTable = page.locator('[data-label="users-table"]');
    const staffTable = page.locator('[data-label="school-staff-rbac-table"]');
    await expect(usersTable).toBeVisible();
    await expect(staffTable).toBeVisible();
    await assertNoVisualOverflow(page);

    // 1. Verify owner row in school-staff-rbac-table displays immutable badges/locked button
    const ownerFullBadge = staffTable.locator('[data-label^="staff-owner-full-access-"]').first();
    const ownerLockedBtn = staffTable.locator('[data-label^="owner-perms-locked-"]').first();
    await expect(ownerFullBadge).toBeVisible();
    await expect(ownerLockedBtn).toBeDisabled();

    // Also verify backend returns 403 when attempting to mutate school owner's permissions via API
    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    expect(token).toBeTruthy();
    expect(schoolId).toBeTruthy();

    const staffRes = await request.get(`${API_URL}/schools/${schoolId}/staff`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-School-Id": schoolId,
        Accept: "application/json",
      },
    });
    expect(staffRes.status()).toBe(200);
    const staffPayload = await staffRes.json();
    const ownerMember = (staffPayload.data || []).find(
      (m) => m.school_role === "owner" || m.is_school_owner
    );
    expect(ownerMember).toBeTruthy();

    const ownerMutateRes = await request.put(
      `${API_URL}/schools/${schoolId}/staff/${ownerMember.id}/permissions`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "X-School-Id": schoolId,
          Accept: "application/json",
        },
        data: { permissions: ["students"] },
      }
    );
    expect(ownerMutateRes.status()).toBe(403);

    // 2. Create a temporary school employee via UserForm
    await page.locator('[data-label="add-user-btn"]').click();
    const userDialog = page.locator('[data-label="user-form-dialog"]');
    await expect(userDialog).toBeVisible();

    await page.locator('[data-label="user-lastname-input"]').fill(staffLast);
    await page.locator('[data-label="user-firstname-input"]').fill(staffFirst);
    await page.locator('[data-label="user-birthdate-input"]').fill("1993-04-12");
    await page.locator('[data-label="user-birthplace-input"]').fill("Algiers");
    await page.locator('[data-label="user-address-input"]').fill("Hydra Street");
    await page.locator('[data-label="user-gender-select"]').selectOption("female");
    await page.locator('[data-label="user-phone-input"]').fill("0555123456");
    await page.locator('[data-label="user-email-input"]').fill(staffEmail);

    const createRes = await submitAndAwaitResponse(page, {
      button: page.locator('[data-label="user-form-submit-btn"]'),
      urlPattern: /\/api\/users$/,
      method: "POST",
      expectedStatus: 201,
    });
    const createdPayload = await createRes.json();
    const createdUserId = createdPayload?.user?.id || createdPayload?.id;
    expect(createdUserId).toBeTruthy();
    await expect(userDialog).not.toBeVisible();

    // Find new employee in staff RBAC table via search
    await page.locator("#school-staff-rbac-search").fill(staffEmail);
    const empRow = staffTable.locator("tbody tr", { hasText: staffEmail });
    await expect(empRow).toBeVisible();

    // 3. Open staff permissions & department scope modal
    await page.locator(`[data-label="edit-staff-perms-${createdUserId}"]`).click();
    const permDialog = page.locator('[data-label="staff-permissions-dialog"]');
    await expect(permDialog).toBeVisible();

    // Test select-all and clear-all controls
    await page.locator('[data-label="select-all-perms-btn"]').click();
    await page.locator('[data-label="clear-all-perms-btn"]').click();

    // Search and assign students & groups permissions + assign first specific department
    await page.locator("#staff-perm-search").fill("students");
    await page.locator('[data-label="staff-perm-students"] input[type="checkbox"]').check();
    await page.locator("#staff-perm-search").fill("groups");
    await page.locator('[data-label="staff-perm-groups"] input[type="checkbox"]').check();
    await page.locator("#staff-perm-search").fill("");

    const deptSelect = page.locator('[data-label="staff-department-select"]');
    const deptOptions = deptSelect.locator("option");
    const optCount = await deptOptions.count();
    let chosenDeptName = null;
    if (optCount > 1) {
      const val = await deptOptions.nth(1).getAttribute("value");
      chosenDeptName = (await deptOptions.nth(1).innerText()).trim();
      await deptSelect.selectOption(val);
    }

    await page.locator('[data-label="staff-role-select"]').selectOption("employee");

    await submitAndAwaitResponse(page, {
      button: page.locator('[data-label="save-staff-permissions-btn"]'),
      urlPattern: new RegExp(`/api/schools/${schoolId}/staff/${createdUserId}/permissions$`),
      method: "PUT",
      expectedStatus: 200,
    });
    await expect(permDialog).not.toBeVisible();

    // Verify updated row shows selected department and permissions
    if (chosenDeptName) {
      await expect(
        empRow.locator(`[data-label="staff-dept-badge-${createdUserId}"]`)
      ).toContainText(chosenDeptName);
    }
    await expect(empRow).toContainText(/students/i);

    // Reload page and confirm persistence from backend
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForAllLoadingDone(page);
    await page.locator("#school-staff-rbac-search").fill(staffEmail);
    const reloadedEmpRow = staffTable.locator("tbody tr", { hasText: staffEmail });
    await expect(reloadedEmpRow).toBeVisible();
    if (chosenDeptName) {
      await expect(
        reloadedEmpRow.locator(`[data-label="staff-dept-badge-${createdUserId}"]`)
      ).toContainText(chosenDeptName);
    }

    // 4. Clean up temporary employee via delete-user button
    await page.locator("#users-search").fill(staffEmail);
    const userRow = usersTable.locator("tbody tr", { hasText: staffEmail });
    await expect(userRow).toBeVisible();

    await page.locator(`[data-label="delete-user-${createdUserId}"]`).click();
    const deleteConfirm = page.locator('[data-label="niro-alert-dialog"]');
    await expect(deleteConfirm).toBeVisible();
    await submitAndAwaitResponse(page, {
      button: deleteConfirm.locator('[data-label="niro-alert-confirm"]'),
      urlPattern: new RegExp(`/api/users/${createdUserId}$`),
      method: "DELETE",
      expectedStatus: 200,
    });

    await expect(usersTable.locator("tbody tr", { hasText: staffEmail })).toHaveCount(0);
    await assertNoVisualOverflow(page);
    diag.assertClean();
    diag.dispose();
  });
});
