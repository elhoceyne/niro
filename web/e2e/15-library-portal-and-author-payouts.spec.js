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

test.describe.serial("Feature 3E: Library Portal (Products, Orders & Author Royalties/Payouts)", () => {
  test.skip(IS_PROD_SAFE, "Mutating suite skipped in prod-safe mode");
  test("Full flow: External-author fixed-cut product CRUD -> order create & pay + receipt -> settle royalty, 409 double-pay guard, CSV export & void", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const productName = `E2E Book ${stamp}`;
    const extAuthorName = `Author E2E ${stamp}`;
    let createdProductId = null;
    let createdClientUserId = null;
    let createdOrderId = null;
    let settledPayoutId = null;
    let settledPayoutVoided = false;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/library/products");
    await waitForAllLoadingDone(page);

    const token = await page.evaluate(() => window.localStorage.getItem("token"));
    const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
    const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
    const apiHeaders = {
      Authorization: `Bearer ${token}`,
      "X-School-Id": schoolId,
      ...(deptId ? { "X-Department-Id": deptId } : {}),
      Accept: "application/json",
    };

    try {
      const productsTable = page.locator('[data-label="library-products-table"]');
      await expect(productsTable).toBeVisible();
      await assertNoVisualOverflow(page);

      // 1. Add external-author product with 300 DZD fixed royalty per unit
      await page.locator('[data-label="add-product-btn"]').click();
      const productDialog = page.locator('[data-label="product-form-dialog"]');
      await expect(productDialog).toBeVisible();

      await page.locator('[data-label="product-name"]').fill(productName);
      await page.locator('[data-label="product-purchase-price"]').fill("400");
      await page.locator('[data-label="product-price"]').fill("1500");
      await page.locator('[data-label="product-qte"]').fill("25");
      await page.locator('[data-label="product-description"]').fill(`E2E textbook ${stamp}`);
      await page.locator('[data-label="ownership-author"]').click();
      await page.locator('[data-label="product-author-name"]').fill(extAuthorName);
      await page.locator('[data-label="author-cut-type-fixed"]').click();
      await page.locator('[data-label="product-author-cut-value"]').fill("300");

      const createProdRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="product-save"]'),
        urlPattern: /\/api\/products$/,
        method: "POST",
        expectedStatus: 201,
      });
      const createProdJson = await createProdRes.json();
      createdProductId = createProdJson?.id || createProdJson?.product?.id;
      expect(createdProductId).toBeTruthy();
      await expect(productDialog).not.toBeVisible();

      // Search & verify product row displays author & cut badges
      await page.locator("#library-products-search").fill(productName);
      await waitForAllLoadingDone(page);
      const productRow = productsTable.locator("tbody tr", { hasText: productName });
      await expect(productRow).toBeVisible();
      await expect(productRow).toContainText(extAuthorName);
      await expect(productRow).toContainText("300");

      // 2. Edit product price to 1600 DZD
      await page.locator(`[data-label="edit-product-${createdProductId}"]`).click();
      await expect(productDialog).toBeVisible();
      await page.locator('[data-label="product-price"]').fill("1600");
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="product-save"]'),
        urlPattern: new RegExp(`/api/products/${createdProductId}$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(productDialog).not.toBeVisible();
      await expect(productRow).toContainText("1,600");

      // 3. Ensure at least one role=client user exists, then create order via UI
      const clientsRes = await request.get(`${API_URL}/clients?role=client&page=1`, {
        headers: apiHeaders,
      });
      expect(clientsRes.status()).toBe(200);
      const clientsJson = await clientsRes.json();
      if ((clientsJson?.data || []).length === 0) {
        const createClientRes = await request.post(`${API_URL}/clients`, {
          headers: apiHeaders,
          data: {
            role: "client",
            firstname: "Kamel",
            lastname: `Reader${stamp}`,
            email: `kamel.reader.${stamp}@niro.test`,
            address: "Algiers",
            birthplace: "Algiers",
            birthdate: "2001-02-14",
            gender: "male",
            phone_numbers: ["0555778899"],
          },
        });
        expect([200, 201]).toContain(createClientRes.status());
        const clientPayload = await createClientRes.json();
        createdClientUserId = clientPayload?.id || clientPayload?.user?.id || null;
      }

      await page.goto("/library/orders");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const ordersTable = page.locator('[data-label="library-orders-table"]');
      await expect(ordersTable).toBeVisible();

      await page.locator('[data-label="add-order-btn"]').click();
      const orderDialog = page.locator('[data-label="order-form-dialog"]');
      await expect(orderDialog).toBeVisible();

      // Select client
      await page.locator('[data-label="order-client-trigger"]').click();
      const clientMenu = page.locator('[data-label="order-client-menu"]');
      await expect(clientMenu).toBeVisible();
      await clientMenu.locator('button[role="option"]').first().click();

      // Select our newly created product (page 1 is newest first)
      await page.locator('[data-label="order-product-1-trigger"]').click();
      const productMenu = page.locator('[data-label="order-product-1-menu"]');
      await expect(productMenu).toBeVisible();
      await productMenu.locator('button[role="option"]', { hasText: productName }).first().click();

      await page.locator('[data-label="order-product-qty-1"]').fill("2");

      const createOrderRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="order-save"]'),
        urlPattern: /\/api\/orders\/clients\//,
        method: "POST",
        expectedStatus: 201,
      });
      const createOrderJson = await createOrderRes.json();
      createdOrderId = createOrderJson?.id || createOrderJson?.order?.id;
      expect(createdOrderId).toBeTruthy();
      await expect(orderDialog).not.toBeVisible();

      // 4. Pay order -> confirmation dialog -> receipt modal
      await page.locator(`[data-label="pay-order-${createdOrderId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/orders/${createdOrderId}/pay$`),
        method: "POST",
        expectedStatus: 200,
      });

      const receiptDialog = page.locator('[data-label="order-receipt-dialog"]');
      await expect(receiptDialog).toBeVisible();
      await receiptDialog.locator('button[aria-label]').first().click();
      await expect(receiptDialog).not.toBeVisible();

      // 5. Navigate to Author Royalties & Payouts tab via nav button
      await page.locator('[data-label="nav-author-payouts"]').first().click();
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const royaltiesTable = page.locator('[data-label="author-royalties-table"]');
      await expect(royaltiesTable).toBeVisible();

      const authorRow = royaltiesTable.locator("tbody tr", { hasText: extAuthorName });
      await expect(authorRow).toBeVisible();
      await expect(authorRow).toContainText("600");

      // Open Settle Author Payout modal (600 DZD = 300/unit * 2)
      await authorRow.locator('[data-label^="settle-author-"]').click();
      const settleDialog = page.locator('[data-label="settle-author-payout-dialog"]');
      await expect(settleDialog).toBeVisible();

      await page.locator('[data-label="payout-method-bank_transfer"]').click();
      await page.locator('[data-label="payout-notes"]').fill(`E2E Royalty ${stamp}`);

      // Capture preview items via API first so we can assert 409 double-pay right after settling
      const previewRes = await request.get(
        `${API_URL}/payouts/preview?category=library_author`,
        { headers: apiHeaders }
      );
      const previewAuthor = ((await previewRes.json())?.data || []).find(
        (r) => r.recipient_name === extAuthorName
      );
      expect(previewAuthor?.unpaid_items?.length).toBeGreaterThan(0);

      const settleRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="confirm-settle-author-payout"]'),
        urlPattern: /\/api\/payouts\/settle$/,
        method: "POST",
        expectedStatus: 201,
      });
      const settleJson = await settleRes.json();
      const payout = settleJson?.payout;
      expect(payout?.id).toBeTruthy();
      expect(payout?.reference_code).toBeTruthy();
      settledPayoutId = payout.id;
      await expect(settleDialog).not.toBeVisible();

      const historyTable = page.locator('[data-label="author-payouts-history-table"]');
      await expect(
        historyTable.locator("tbody tr", { hasText: payout.reference_code })
      ).toBeVisible();

      // 6. Double-pay guard via API -> strictly returns 409 Conflict
      const dupRes = await request.post(`${API_URL}/payouts/settle`, {
        headers: apiHeaders,
        data: {
          category: "library_author",
          recipient_key: previewAuthor.recipient_key,
          recipient_type: "author",
          recipient_name: extAuthorName,
          payment_method: "bank_transfer",
          items: previewAuthor.unpaid_items,
        },
      });
      expect(dupRes.status()).toBe(409);

      // 7. Export Author Payouts CSV
      const exportPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET",
        { timeout: 25_000 }
      );
      await page.locator('[data-label="export-author-payouts-history-csv"]').click();
      const exportRes = await exportPromise;
      expect(exportRes.status()).toBe(200);
      expect(String(exportRes.headers()["content-type"] || "").toLowerCase()).toContain("text/csv");

      // 8. Void the settled author payout -> unlocks item cleanly
      const voidBtn = page.locator(`[data-label="void-author-payout-${settledPayoutId}"]`);
      await expect(voidBtn).toBeVisible();
      await voidBtn.click();

      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/payouts/${settledPayoutId}/void$`),
        method: "POST",
        expectedStatus: 200,
      });
      settledPayoutVoided = true;
      await expect(voidBtn).toHaveCount(0);

      diag.assertClean();
    } finally {
      if (settledPayoutId && !settledPayoutVoided) {
        await request
          .post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers: apiHeaders })
          .catch(() => {});
      }
      if (createdProductId && !createdOrderId) {
        await request
          .delete(`${API_URL}/products/${createdProductId}`, { headers: apiHeaders })
          .catch(() => {});
      }
      if (createdClientUserId) {
        await request
          .delete(`${API_URL}/clients/${createdClientUserId}`, { headers: apiHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });
});
