import {
  API_URL,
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
  readFlowState,
  smoothScrollPreview,
  test,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 16 — Daily Library Full Flow (Guest Catalog/Cart/Buy, Admin Orders/Receipts & Author Royalties)", () => {
  test("Unauthenticated guest browses & orders via Quick Cart + direct link, then Admin pays order & settles Author Royalties", async ({
    page,
    request,
  }) => {
    test.setTimeout(600_000);
    const diag = attachDiagnostics(page);
    const state = readFlowState();
    const actor = getActiveSchoolActor();
    const stamp = Date.now().toString().slice(-6);

    const extBookName = state.extBookName || state.extAuthorName || "";
    const extBookId = state.extBookId || null;
    const schoolBookName = state.schoolBookName || "";

    try {
      // Activate target school context as guest (defaulting to school1Slug or niro-complex)
      const pubRes = await request.get(`${API_URL}/public/schools?perPage=all`);
      expect(pubRes.ok()).toBe(true);
      const pubJson = await pubRes.json();
      const schools = Array.isArray(pubJson) ? pubJson : pubJson?.data || [];
      const targetSchool =
        (state.school1Id && schools.find((s) => String(s.id) === String(state.school1Id))) ||
        (state.school1Slug && schools.find((s) => s.slug === state.school1Slug)) ||
        schools.find((s) => s.slug === "niro-complex") ||
        schools[0];

      if (targetSchool?.id) {
        await page.addInitScript((sid) => {
          window.localStorage.setItem("active_school_id", String(sid));
        }, targetSchool.id);
      }

      // 1. Unauthenticated Guest opens Public Library storefront for target school
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          await page.goto("/library", { waitUntil: "domcontentloaded", timeout: 60_000 });
          break;
        } catch (err) {
          if (attempt === 2) throw err;
          await page.waitForTimeout(1500);
        }
      }
      await smoothScrollPreview(page);

      if (schoolBookName) {
        await humanType(page, page.locator("#library-search"), schoolBookName);
        await waitForAllLoadingDone(page);
        await expect(page.locator("main").getByText(schoolBookName).first()).toBeVisible();
        await humanClick(page, page.locator('[data-label="clear-search"]').first());
        await waitForAllLoadingDone(page);
      }

      if (extBookId && extBookName) {
        await humanType(page, page.locator("#library-search"), extBookName);
        await waitForAllLoadingDone(page);
        await humanClick(page, page.locator(`[data-label="add-to-cart-${extBookId}"]`));
        await humanClick(page, page.locator('[data-label="library-quick-cart-btn"]'));
        const quickCartDialog = page.locator('[data-label="library-cart-dialog"]');
        await expect(quickCartDialog).toBeVisible();

        await humanType(page, quickCartDialog.locator('[data-label="cart-last-name"]'), `Guest${stamp}`);
        await humanType(page, quickCartDialog.locator('[data-label="cart-first-name"]'), "Nabil");
        await humanType(page, quickCartDialog.locator('[data-label="cart-phone"]'), "0550112233");
        await humanClick(page, quickCartDialog.locator('[data-label="cart-generate-email"]'));
        await humanSelect(page, quickCartDialog.locator('[data-label="cart-gender"]'), "male");
        await humanType(page, quickCartDialog.locator('[data-label="cart-wilaya"]'), "Algiers");
        await humanType(page, quickCartDialog.locator('[data-label="cart-city"]'), "Hydra");
        await humanType(page, quickCartDialog.locator('[data-label="cart-street"]'), "12 Rue Didouche");

        await humanSubmitAndAwait(page, {
          button: quickCartDialog.locator('[data-label="cart-submit-order"]'),
          urlPattern: "/api/guest-order",
          method: "POST",
          expectedStatus: [200, 201],
        });
        await expect(quickCartDialog).not.toBeVisible();
      }

      // Return to Home/Login & sign in as School Admin
      const headerLogin = page.locator('header a[href="/login"]').first();
      if (await headerLogin.isVisible().catch(() => false)) {
        await humanClick(page, headerLogin);
        await page.waitForURL(/\/login/, { timeout: 25_000 });
      } else {
        await openHomeOnce(page);
      }
      await humanLogin(page, actor.email, actor.password);

      // 2. Admin Orders & Pay Order -> Print Receipt
      await humanClickSidebar(page, "/library/dashboard");
      await humanClickSidebar(page, "/library/orders");
      const ordersTable = page.locator('[data-label="library-orders-table"]');
      await expect(ordersTable).toBeVisible();

      let paidOrderId = null;
      await humanClick(page, page.locator('[data-label="add-order-btn"]'));
      const orderDialog = page.locator('[data-label="order-form-dialog"]');
      await expect(orderDialog).toBeVisible();

      const clientLast = `LibOrd${stamp}`;
      await humanClick(page, orderDialog.locator('[data-label="order-add-client-btn"]'));
      const nestedClientDialog = page.locator('[data-label="order-client-dialog"]');
      await expect(nestedClientDialog).toBeVisible();
      await humanType(page, nestedClientDialog.locator('[data-label="client-last-name"]'), clientLast);
      await humanType(page, nestedClientDialog.locator('[data-label="client-first-name"]'), "Karim");
      await humanType(page, nestedClientDialog.locator('[data-label="client-phone"]'), "0557001122");
      await humanClick(page, nestedClientDialog.locator('[data-label="client-generate-email"]'));
      await humanSelect(page, nestedClientDialog.locator('[data-label="client-gender"]'), "male");
      await humanSubmitAndAwait(page, {
        button: nestedClientDialog.locator('[data-label="client-save-btn"]'),
        urlPattern: /\/api\/clients$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      await expect(nestedClientDialog).not.toBeVisible();

      await humanSelectDropdown(page, orderDialog, "order-client", clientLast, clientLast);
      await humanSelectDropdown(
        page,
        orderDialog,
        "order-product-1",
        extBookName || "",
        extBookName || null
      );
      await humanType(page, orderDialog.locator('[data-label="order-product-qty-1"]'), "2");

      const ordRes = await humanSubmitAndAwait(page, {
        button: orderDialog.locator('[data-label="order-save"]'),
        urlPattern: /\/api\/orders\/clients\//,
        method: "POST",
        expectedStatus: 201,
      });
      const ordJson = await ordRes.json();
      paidOrderId = ordJson?.id || ordJson?.order?.id;
      expect(paidOrderId).toBeTruthy();

      await humanType(page, page.locator("#library-orders-search"), clientLast);
      await waitForAllLoadingDone(page);

      await humanClick(page, page.locator(`[data-label="order-details-${paidOrderId}"]`));
      await page.waitForURL(new RegExp(`/library/orders/${paidOrderId}$`), { timeout: 25_000 });
      await waitForAllLoadingDone(page);

      await humanClick(page, page.locator('[data-label="order-pay-btn"]'));
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/orders/${paidOrderId}/pay$`),
        method: "POST",
        expectedStatus: 200,
      });

      const receiptDialog = page.locator('[data-label="order-receipt-dialog"]');
      await expect(receiptDialog).toBeVisible();
      await humanClick(page, receiptDialog.locator('[data-label="dialog-close"]'));
      await expect(receiptDialog).not.toBeVisible();

      await humanClick(page, page.locator('[data-label="order-back-btn"]'));
      await page.waitForURL(/\/library\/orders$/, { timeout: 25_000 });
      await waitForAllLoadingDone(page);

      // 3. Author Royalties Settlement & CSV Export
      await humanClick(page, page.locator('[data-label="nav-author-payouts"]'));
      await page.waitForURL(/\/library\/dashboard\?tab=author-payouts/, { timeout: 25_000 });
      await waitForAllLoadingDone(page);
      await smoothScrollPreview(page);

      const royaltiesTable = page.locator('[data-label="author-royalties-table"]');
      await expect(royaltiesTable).toBeVisible();
      await humanClick(page, page.locator('[data-label="author-filter-unpaid"]'));
      await humanClick(page, page.locator('[data-label="author-filter-all"]'));

      if (state.extAuthorName) {
        await humanType(page, page.locator("#author-payouts-search"), state.extAuthorName);
        const authorRow = royaltiesTable.locator("tbody tr", { hasText: state.extAuthorName }).first();
        if (await authorRow.locator('[data-label^="settle-author-"]').isVisible().catch(() => false)) {
          await humanClick(page, authorRow.locator('[data-label^="settle-author-"]'));
          const settleDialog = page.locator('[data-label="settle-author-payout-dialog"]');
          await expect(settleDialog).toBeVisible();
          await humanClick(page, settleDialog.locator('[data-label="payout-method-bank_transfer"]'));
          await humanType(page, settleDialog.locator('[data-label="payout-notes"]'), `Flow 16 Royalty ${stamp}`);
          await humanSubmitAndAwait(page, {
            button: settleDialog.locator('[data-label="confirm-settle-author-payout"]'),
            urlPattern: /\/api\/payouts\/settle$/,
            method: "POST",
            expectedStatus: 201,
          });
          await expect(settleDialog).not.toBeVisible();
        }
      }

      const exportResPromise = page.waitForResponse(
        (r) => r.url().includes("/api/payouts/export") && r.request().method() === "GET",
        { timeout: 20_000 }
      );
      await humanClick(page, page.locator('[data-label="export-author-payouts-history-csv"]'));
      expect((await exportResPromise).status()).toBe(200);

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
