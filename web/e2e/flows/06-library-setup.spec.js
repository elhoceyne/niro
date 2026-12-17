import {
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanSelectDropdown,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  smoothScrollPreview,
  test,
  updateFlowState,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 06 — Library Setup (School-Owned, Teacher Author & External Author Products + Clients)", () => {
  test("Create School-Owned, School Teacher Author (%), and External Author (fixed) products, edit stock/price & verify clients", async ({
    page,
  }) => {
    test.setTimeout(480_000);
    const diag = attachDiagnostics(page);
    const actor = getActiveSchoolActor();
    const stamp = Date.now().toString().slice(-6);

    const schoolBook = `School Guide ${stamp}`;
    const teacherBook = `Teacher Workbook ${stamp}`;
    const extBook = `External Textbook ${stamp}`;
    const extAuthor = `Author ${stamp}`;

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      await humanClickSidebar(page, "/library/dashboard");
      await humanClickSidebar(page, "/library/products");

      // 1. School-Owned Product (0% external royalty, 100% school)
      await humanClick(page, page.locator('[data-label="add-product-btn"]'));
      await expect(page.locator('[data-label="product-form-dialog"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="product-name"]'), schoolBook);
      await humanType(page, page.locator('[data-label="product-purchase-price"]'), "300");
      await humanType(page, page.locator('[data-label="product-price"]'), "1200");
      await humanType(page, page.locator('[data-label="product-qte"]'), "30");
      await humanType(page, page.locator('[data-label="product-description"]'), "School-owned manual");
      await humanClick(page, page.locator('[data-label="ownership-school"]'));
      const p1Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="product-save"]'),
        urlPattern: /\/api\/products$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const schoolBookId = (await p1Res.json())?.id || (await p1Res.json())?.product?.id;

      // 2. School Teacher Author Product (25% percentage cut)
      await humanClick(page, page.locator('[data-label="add-product-btn"]'));
      const prodDialog = page.locator('[data-label="product-form-dialog"]');
      await expect(prodDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="product-name"]'), teacherBook);
      await humanType(page, page.locator('[data-label="product-purchase-price"]'), "350");
      await humanType(page, page.locator('[data-label="product-price"]'), "1400");
      await humanType(page, page.locator('[data-label="product-qte"]'), "20");
      await humanType(page, page.locator('[data-label="product-description"]'), "Teacher authored edition");
      await humanClick(page, page.locator('[data-label="ownership-teacher"]'));
      await humanSelectDropdown(page, prodDialog, "product-author-teacher", "", null);
      await humanClick(page, page.locator('[data-label="author-cut-type-percentage"]'));
      await humanType(page, page.locator('[data-label="product-author-cut-value"]'), "25");
      const p2Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="product-save"]'),
        urlPattern: /\/api\/products$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const teacherBookId = (await p2Res.json())?.id || (await p2Res.json())?.product?.id;

      // 3. External Author Product (300 DZD fixed royalty per sale) -> Edit Price 1500 -> 1600
      await humanClick(page, page.locator('[data-label="add-product-btn"]'));
      await expect(prodDialog).toBeVisible();
      await humanType(page, page.locator('[data-label="product-name"]'), extBook);
      await humanType(page, page.locator('[data-label="product-purchase-price"]'), "400");
      await humanType(page, page.locator('[data-label="product-price"]'), "1500");
      await humanType(page, page.locator('[data-label="product-qte"]'), "25");
      await humanType(page, page.locator('[data-label="product-description"]'), "External author edition");
      await humanClick(page, page.locator('[data-label="ownership-author"]'));
      await humanType(page, page.locator('[data-label="product-author-name"]'), extAuthor);
      await humanClick(page, page.locator('[data-label="author-cut-type-fixed"]'));
      await humanType(page, page.locator('[data-label="product-author-cut-value"]'), "300");
      const p3Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="product-save"]'),
        urlPattern: /\/api\/products$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const extBookId = (await p3Res.json())?.id || (await p3Res.json())?.product?.id;

      await humanType(page, page.locator("#library-products-search"), extBook);
      await waitForAllLoadingDone(page);
      await humanClick(page, page.locator(`[data-label="edit-product-${extBookId}"]`));
      await humanType(page, page.locator('[data-label="product-price"]'), "1600");
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="product-save"]'),
        urlPattern: `/api/products/${extBookId}`,
        method: "POST",
        expectedStatus: 200,
      });

      // Verify Clients view loads cleanly
      await humanClickSidebar(page, "/library/clients");
      await expect(page.locator('[data-label="library-clients-table"]')).toBeVisible();
      await smoothScrollPreview(page);

      updateFlowState({
        schoolBookId,
        schoolBookName: schoolBook,
        teacherBookId,
        teacherBookName: teacherBook,
        extBookId,
        extBookName: extBook,
        extAuthorName: extAuthor,
      });

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
