import {
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanSelect,
  humanSelectDropdown,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  test,
  updateFlowState,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 05 — Dawarat Portal Setup (Workshops, Venues, Teacher Cuts & Registration Link)", () => {
  test("Setup Dawarat workshop linked to Amphitheater, Level, Teacher, fixed/percentage cuts, and inspect Info tabs", async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const diag = attachDiagnostics(page);
    const actor = getActiveSchoolActor();
    const stamp = Date.now().toString().slice(-6);
    const dawaratName = `Flow Bootcamp ${stamp}`;

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      await humanClickSidebar(page, "/dawarat/dashboard");
      await humanClickSidebar(page, "/dawarat/groups");

      const deptCombo = page.getByRole("combobox", { name: /All Departments/i }).first();
      if (await deptCombo.isVisible().catch(() => false)) {
        await humanSelect(page, deptCombo, "");
        await waitForAllLoadingDone(page);
      }

      await humanClick(page, page.locator('[data-label="add-dawarat-btn"]'));
      const formDialog = page.locator('[data-label="dawarat-form-dialog"]');
      await expect(formDialog).toBeVisible();

      await humanType(page, formDialog.locator('[data-label="dawarat-name-input"]'), dawaratName);
      await humanType(page, formDialog.locator("#dawarat-annex"), "city center");
      await humanSelectDropdown(page, formDialog, "dawarat-amphi", "", null);
      await humanSelectDropdown(page, formDialog, "dawarat-level", "", null);
      await waitForAllLoadingDone(page);
      await humanSelectDropdown(page, formDialog, "dawarat-teacher", "", null);
      await humanSelectDropdown(page, formDialog, "dawarat-module", "", null);

      // Verify Fixed Cut -> Percentage Cut controls
      await humanSelect(page, formDialog.locator('[data-label="dawarat-cut-type"]'), "fixed");
      await expect(formDialog.locator('[data-label="dawarat-fixed-cut"]')).toBeVisible();
      await humanType(page, formDialog.locator('[data-label="dawarat-fixed-cut"]'), "500");

      await humanSelect(page, formDialog.locator('[data-label="dawarat-cut-type"]'), "percentage");
      await expect(formDialog.locator('[data-label="dawarat-percentage"]')).toBeVisible();
      await humanType(page, formDialog.locator('[data-label="dawarat-percentage"]'), "60");

      await humanType(page, formDialog.locator('[data-label="dawarat-sessions-input"]'), "4");
      await humanType(page, formDialog.locator('[data-label="dawarat-capacity-input"]'), "20");
      await humanType(page, formDialog.locator('[data-label="dawarat-price-input"]'), "4000");

      const createRes = await humanSubmitAndAwait(page, {
        button: formDialog.locator('[data-label="dawarat-next"]'),
        urlPattern: /\/api\/dawarat$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createJson = await createRes.json();
      const createdDawaratId = createJson?.id || createJson?.data?.id;
      expect(createdDawaratId).toBeTruthy();

      await humanClick(page, formDialog.locator('[data-label="dawarat-save"]'));
      await expect(formDialog).toBeHidden();

      if (await deptCombo.isVisible().catch(() => false)) {
        await humanSelect(page, deptCombo, "");
        await waitForAllLoadingDone(page);
      }

      await expect(page.locator(`a[href="/dawarat/${createdDawaratId}/register"]`)).toBeVisible();
      await humanClick(page, page.locator(`[data-label="dawarat-info-${createdDawaratId}"]`));
      const infoDialog = page.locator('[data-label="dawarat-info-dialog"]');
      await expect(infoDialog).toBeVisible();

      await humanClick(page, infoDialog.locator('[data-label="dawarat-tab-sessions"]'));
      await humanClick(page, infoDialog.locator('[data-label="dawarat-tab-tickets"]'));
      await humanClick(page, infoDialog.locator('[data-label="dialog-close"]').first());

      updateFlowState({ createdDawaratId, createdDawaratName: dawaratName });

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
