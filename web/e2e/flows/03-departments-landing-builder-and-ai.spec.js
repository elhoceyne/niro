import {
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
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

test.describe("Flow 03 & 03.1 — Departments, Landing Page Builder & AI Support Studio", () => {
  test("School manages Physical/Virtual departments, builds & publishes a Landing Page, configures AI Studio & tests live Playground + Portal", async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const diag = attachDiagnostics(page, { allowStatuses: [404] });
    const actor = getActiveSchoolActor();
    const stamp = Date.now().toString().slice(-6);
    const deptSlug = `virtual-branch-${stamp}`;
    const pageTitle = `Admissions Showcase ${stamp}`;
    const pageSlug = `admissions-${stamp}`;
    let createdPageId = null;

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      // 1. Departments Management (/saas/departments)
      await humanClickSidebar(page, "/saas/departments");
      await expect(page.locator('[data-label="departments-table"]')).toBeVisible();

      await humanClick(page, page.locator('[data-label="dept-new-btn"]'));
      await expect(page.locator('[data-label="department-form-dialog"]')).toBeVisible();
      await humanType(
        page,
        page.locator('[data-label="dept-name-input"]'),
        `Virtual Hub ${stamp}`
      );
      await humanType(page, page.locator('[data-label="dept-slug-input"]'), deptSlug);
      await humanSelect(page, page.locator('[data-label="dept-type-select"]'), "academy");
      await humanType(
        page,
        page.locator('[data-label="dept-description-input"]'),
        "Remote and hybrid division"
      );
      await humanSelect(page, page.locator('[data-label="dept-location-type-select"]'), "virtual");
      const seedToggle = page.locator('[data-label="dept-seed-landing-toggle"]');
      if (await seedToggle.isChecked()) {
        await humanClick(page, seedToggle);
      }

      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="dept-form-submit-btn"]'),
        urlPattern: /\/api\/schools\/[^/]+\/departments$/,
        method: "POST",
        expectedStatus: 201,
      });

      // Mode filter & Edit
      await humanSelect(page, page.locator('[data-label="dept-mode-filter"]'), "virtual");
      await expect(page.locator('[data-label="departments-table"]')).toContainText(
        `Virtual Hub ${stamp}`
      );
      await humanSelect(page, page.locator('[data-label="dept-mode-filter"]'), "all");

      await humanClick(page, page.locator(`[data-label="dept-edit-${deptSlug}"]`));
      await humanType(
        page,
        page.locator('[data-label="dept-name-input"]'),
        `Hybrid Branch ${stamp}`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="dept-form-submit-btn"]'),
        urlPattern: /\/api\/schools\/[^/]+\/departments\/[^/]+$/,
        method: "PUT",
        expectedStatus: 200,
      });

      // 2. Landing Pages & Builder Studio (/saas/pages -> /builder/:pageId)
      await humanClickSidebar(page, "/saas/pages");
      await humanClick(page, page.locator('[data-label="pages-create-btn"]'));
      const createDialog = page.locator('[data-label="pages-create-dialog"]');
      await expect(createDialog).toBeVisible();

      await humanType(page, page.locator("#page-title"), pageTitle);
      await humanType(page, page.locator("#page-slug"), pageSlug);
      await humanSelect(page, page.locator("#page-department"), "");

      const presetCard = createDialog.locator('[data-label^="page-template-preset:"]').first();
      if (await presetCard.isVisible().catch(() => false)) {
        await humanClick(page, presetCard);
      } else {
        await humanClick(page, page.locator('[data-label="page-template-blank"]'));
      }

      const createPageRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="page-create-submit-btn"]'),
        urlPattern: "/api/landing-pages",
        method: "POST",
        expectedStatus: 201,
      });
      createdPageId = (await createPageRes.json())?.id || null;
      expect(createdPageId).toBeTruthy();
      await humanClick(page, page.locator(`[data-label="page-builder-link-${createdPageId}"]`));
      await page.waitForURL(new RegExp(`/builder/${createdPageId}$`), { timeout: 25_000 });
      await smoothScrollPreview(page);

      // Exercise Studio controls: device switchers, Navigator, Revisions, Save Draft, Publish
      await humanClick(page, page.locator('[data-label="builder-device-tablet"]'));
      await humanClick(page, page.locator('[data-label="builder-device-mobile"]'));
      await humanClick(page, page.locator('[data-label="builder-device-desktop"]'));

      await humanClick(page, page.locator('[data-label="builder-navigator-btn"]'));
      await expect(page.locator('[data-label="builder-navigator-panel"]')).toBeVisible();
      await humanClick(page, page.locator('[data-label="builder-navigator-close"]'));

      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="builder-save-draft-btn"]'),
        urlPattern: `/api/landing-pages/${createdPageId}`,
        method: "PUT",
        expectedStatus: 200,
      });

      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="builder-publish-btn"]'),
        urlPattern: `/api/landing-pages/${createdPageId}/publish`,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(page.locator('[data-label="builder-status-badge"]')).toContainText(/published/i);

      await humanClick(page, page.locator('[data-label="builder-back-btn"]'));
      await page.waitForURL(/\/saas\/pages/, { timeout: 25_000 });
      await smoothScrollPreview(page);

      // 3.1 AI Support Studio (/saas/ai-agent)
      await humanClickSidebar(page, "/saas/ai-agent");
      const targetSchoolId = await page.locator("#ai-school-selector").inputValue();

      await humanClick(page, page.locator('[data-label="ai-domains-select-all"]'));
      await humanClick(page, page.locator('[data-label="ai-widget-pos-bottom-left"]'));
      await humanClick(page, page.locator('[data-label="ai-widget-pos-bottom-right"]'));

      const existingFaqCount = await page.locator('[data-label^="ai-faq-q-"]').count();
      await humanClick(page, page.locator('[data-label="ai-add-faq-btn"]'));
      await humanType(
        page,
        page.locator(`[data-label="ai-faq-q-${existingFaqCount}"]`),
        `What are registration hours ${stamp}?`
      );
      await humanType(
        page,
        page.locator(`[data-label="ai-faq-k-${existingFaqCount}"]`),
        `hours${stamp}`
      );
      await humanType(
        page,
        page.locator(`[data-label="ai-faq-a-${existingFaqCount}"]`),
        "Open Saturday to Thursday 08:30 to 18:00."
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="ai-config-save-btn"]'),
        urlPattern: `/api/schools/${targetSchoolId}/ai-agent`,
        method: "PUT",
        expectedStatus: 200,
      });

      // Test 4-Stage Orchestrator Playground & Analytics
      await humanClick(page, page.locator('[data-label="ai-tab-playground"]'));
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="ai-playground-chip-aiChipGreeting"]'),
        urlPattern: `/api/schools/${targetSchoolId}/ai-agent/test`,
        method: "POST",
        expectedStatus: 200,
        afterFillPause: 0,
      });
      await humanType(page, page.locator('[data-label="ai-playground-input"]'), `hours${stamp}`);
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="ai-playground-send-btn"]'),
        urlPattern: `/api/schools/${targetSchoolId}/ai-agent/test`,
        method: "POST",
        expectedStatus: 200,
      });

      await humanClick(page, page.locator('[data-label="ai-tab-analytics"]'));
      await waitForAllLoadingDone(page);
      await humanPause(page, HUMAN_AFTER_NAV_MS);

      updateFlowState({ createdDeptSlug: deptSlug, createdPageId, createdPageSlug: pageSlug });

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
