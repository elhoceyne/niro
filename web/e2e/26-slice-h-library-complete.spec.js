import { Buffer } from "node:buffer";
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

// Valid 1x1 PNG binary (89 50 4E 47 ...) for multipart photo upload & browser-image-compression
const TINY_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAADklEQVQI12P4z8DAwMAAAxIBAQE9S30AAAAASUVORK5CYII=",
  "base64"
);

async function activatePublicSchool(page, request, slug = "niro-complex") {
  const res = await request.get(`${API_URL}/public/schools?perPage=all`);
  if (!res.ok()) return null;
  const json = await res.json().catch(() => null);
  const schools = Array.isArray(json) ? json : json?.data || [];
  const school = schools.find((s) => s.slug === slug) || schools[0];
  if (!school?.id) return null;
  await page.addInitScript((sid) => {
    window.localStorage.setItem("active_school_id", String(sid));
  }, school.id);
  return school;
}

async function getApiContext(request, actor = ACTORS.school1Admin) {
  const res = await request.post(`${API_URL}/login`, {
    data: {
      email: actor.email,
      password: actor.password,
    },
  });
  expect(res.status(), `API login failed for ${actor.email}`).toBe(200);
  const body = await res.json();
  const token = body?.token || body?.access_token || body?.data?.token;
  const user = body?.user || body?.data?.user || {};
  const schoolId =
    user?.active_school_id ||
    user?.school_id ||
    body?.active_school_id ||
    body?.schools?.[0]?.id ||
    "";
  const deptId = user?.active_department_id || user?.department_id || "";

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    ...(schoolId ? { "X-School-Id": String(schoolId) } : {}),
    ...(deptId ? { "X-Department-Id": String(deptId) } : {}),
  };
  return { token, schoolId, deptId, headers };
}

async function readStoredApiHeaders(page) {
  const { token, schoolId, deptId } = await page.evaluate(() => ({
    token: window.localStorage.getItem("token"),
    schoolId: window.localStorage.getItem("active_school_id"),
    deptId: window.localStorage.getItem("active_department_id"),
  }));
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    ...(schoolId ? { "X-School-Id": schoolId } : {}),
    ...(deptId ? { "X-Department-Id": deptId } : {}),
  };
}

async function createProductViaApi(
  request,
  headers,
  {
    name,
    price = 1200,
    purchasePrice = 500,
    qte = 20,
    level = "High School",
    tags = "e2e-test",
    description = "Synthetic E2E test product",
    ownershipType = "school",
    authorName = "",
    authorCutType = "percentage",
    authorCutValue = "",
    withPhotos = 0,
  }
) {
  const multipart = {
    name,
    price: String(price),
    purchase_price: String(purchasePrice),
    qte: String(qte),
    level,
    tags,
    description,
    purchase_date: "2026-12-01",
    ownership_type: ownershipType,
  };
  if (ownershipType === "author") {
    multipart.author_name = authorName;
    multipart.author_cut_type = authorCutType;
    multipart.author_cut_value = String(authorCutValue);
  }
  if (withPhotos > 0) {
    // Playwright multipart accepts multiple entries via array for same field if needed;
    // send first photo and attach additional photos in update if > 1.
    multipart["pictures[0]"] = {
      name: "photo-1.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    };
    if (withPhotos > 1) {
      multipart["pictures[1]"] = {
        name: "photo-2.png",
        mimeType: "image/png",
        buffer: TINY_PNG_BUFFER,
      };
    }
  }

  const res = await request.post(`${API_URL}/products`, {
    headers,
    multipart,
  });
  expect(res.status(), `Failed to create product ${name}`).toBe(201);
  const json = await res.json();
  return json?.product || json;
}

async function cleanupOrder(request, headers, orderId) {
  if (!orderId) return;
  await request
    .delete(`${API_URL}/orders/${orderId}`, { headers })
    .catch(() => {});
}

async function cleanupProduct(request, headers, productId) {
  if (!productId) return;
  await request
    .delete(`${API_URL}/products/${productId}`, { headers })
    .catch(() => {});
}

async function cleanupClient(request, headers, userId) {
  if (!userId) return;
  await request
    .delete(`${API_URL}/clients/${userId}`, { headers })
    .catch(() => {});
}

test.describe.serial("Slice H: Library Public Storefront, Cart, Direct Buy & Admin Orders/Clients/Products", () => {
  test("1. Read-only public storefront & navigation across /library, /library/cart, /library/cart/:productId, /library/buy/products/:productId, /products/:id (desktop, mobile drawer, i18n, theme, BrandKitModal)", async ({
    page,
    request,
    context,
  }) => {
    const diag = attachDiagnostics(page);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});

    try {
      const school = await activatePublicSchool(page, request, "niro-complex");
      expect(school?.id).toBeTruthy();

      // Fetch first two products for deterministic route & link assertions
      const prodListRes = await request.get(`${API_URL}/products?page=1`, {
        headers: { "X-School-Id": String(school.id), Accept: "application/json" },
      });
      expect(prodListRes.status()).toBe(200);
      const prodListJson = await prodListRes.json();
      const seededProducts = prodListJson?.data ?? [];
      expect(seededProducts.length).toBeGreaterThan(0);
      const firstProduct = seededProducts[0];
      const secondProduct = seededProducts[1] || seededProducts[0];

      // 1A. Visit /library on Desktop (1440x900)
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/library");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Hero links: 'View Cart & Checkout' (/library/cart) and 'Browse Programs' (/program)
      const viewCartHeroLink = page.locator('main a[href="/library/cart"], section a[href="/library/cart"]').first();
      await expect(viewCartHeroLink).toBeVisible();
      await viewCartHeroLink.click();
      await page.waitForURL(/\/library\/cart$/);
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="cart-back-to-library"]').click();
      await page.waitForURL(/\/library$/);
      await waitForAllLoadingDone(page);

      const browseProgramsLink = page.locator('a[href="/program"]').first();
      await expect(browseProgramsLink).toBeVisible();
      await browseProgramsLink.click();
      await page.waitForURL(/\/program$/);
      await waitForAllLoadingDone(page);

      await page.goto("/library");
      await waitForAllLoadingDone(page);

      // Sticky search bar & clear-search
      const librarySearch = page.locator("#library-search");
      await librarySearch.fill(firstProduct.name);
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);
      await expect(page.locator(`a[href="/products/${firstProduct.id}"]`).first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await expect(librarySearch).toHaveValue("");
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);

      // Add to cart -> badge increments -> Quick Cart modal -> edit qty, remove item, empty validation
      const quickCartBtn = page.locator('[data-label="library-quick-cart-btn"]');
      await page.locator(`[data-label="add-to-cart-${firstProduct.id}"]`).first().click();
      await expect(quickCartBtn).toContainText("1");
      await page.locator(`[data-label="add-to-cart-${firstProduct.id}"]`).first().click();
      await expect(quickCartBtn).toContainText("2");

      await quickCartBtn.click();
      const quickCartDialog = page.locator('[data-label="library-cart-dialog"]');
      await expect(quickCartDialog).toBeVisible();

      const modalQty = quickCartDialog.locator(`[data-label="cart-qty-${firstProduct.id}"]`);
      await expect(modalQty).toHaveValue("2");
      await modalQty.fill("3");
      await expect(quickCartBtn).toContainText("3");

      // Test empty checkout validation inside CartForm
      await quickCartDialog.locator('[data-label="cart-submit-order"]').click();
      await expect(quickCartDialog.locator('div[role="alert"]').first()).toBeVisible();
      await expect(quickCartDialog.locator('p[role="alert"]').first()).toBeVisible();

      // Remove item -> empty state
      await quickCartDialog.locator(`[data-label="cart-remove-product-${firstProduct.id}"]`).click();
      await expect(quickCartDialog.getByText(/your cart is empty/i)).toBeVisible();
      await quickCartDialog.locator('[data-label="dialog-close"]').click();
      await expect(quickCartDialog).not.toBeVisible();

      // Footer BrandKitModal: open -> Copy SVG -> Download SVG -> dialog-close
      const brandKitBtn = page.locator("footer").getByRole("button", { name: /brand kit/i });
      await brandKitBtn.scrollIntoViewIfNeeded();
      await brandKitBtn.click();
      const brandKitDialog = page.locator('[role="dialog"]').filter({ hasText: /pure-path svg brand kit/i });
      await expect(brandKitDialog).toBeVisible();
      await brandKitDialog.getByRole("button", { name: /^SVG$/ }).first().click();
      const [svgDownload] = await Promise.all([
        page.waitForEvent("download"),
        brandKitDialog.getByRole("button", { name: /download niro-wordmark\.svg/i }).click(),
      ]);
      expect(svgDownload.suggestedFilename()).toBe("niro-wordmark.svg");
      await brandKitDialog.locator('[data-label="dialog-close"]').click();
      await expect(brandKitDialog).not.toBeVisible();

      // Translate (EN -> FR -> AR -> EN) and ThemeSwitcher (Light -> Dark -> Light)
      const navbarTranslate = page.locator("header").getByRole("button", { name: /language|langue|اللغة/i });
      await navbarTranslate.click();
      await page.getByRole("menuitemradio", { name: /français/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "fr");
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

      await navbarTranslate.click();
      await page.getByRole("menuitemradio", { name: /العربية/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "ar");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await assertNoVisualOverflow(page);

      await navbarTranslate.click();
      await page.getByRole("menuitemradio", { name: /english/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

      const themeBtn = page.locator("header").getByRole("button", { name: /^(Dark|Sombre|داكن)$/i });
      await themeBtn.click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      await assertNoVisualOverflow(page);
      await page.locator("header").getByRole("button", { name: /^(Light|Clair|فاتح)$/i }).click();
      await expect(page.locator("html")).not.toHaveClass(/dark/);

      // Mobile viewport 360px: open mobile menu drawer & verify no overflow
      await page.setViewportSize({ width: 360, height: 844 });
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await page.getByRole("button", { name: /open navigation menu/i }).click();
      const mobileDrawer = page.locator('[role="dialog"][data-variant="drawer"]');
      await expect(mobileDrawer).toBeVisible();
      await expect(mobileDrawer.locator('a[href="/about"]')).toBeVisible();
      await mobileDrawer.locator('[data-label="dialog-close"]').click();
      await expect(mobileDrawer).not.toBeVisible();
      await page.setViewportSize({ width: 1440, height: 900 });

      // Sticky bar 'Go to Cart' -> /library/cart
      await page.locator('[data-label="library-go-to-cart"]').click();
      await page.waitForURL(/\/library\/cart$/);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // 1B. /library/cart: empty state + catalog search + add to cart + remove
      await expect(page.getByText(/your cart is empty/i)).toBeVisible();
      const cartCatalogSearch = page.locator("#cart-catalog-search");
      await cartCatalogSearch.fill(firstProduct.name);
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);
      await page.locator(`[data-label="add-to-cart-${firstProduct.id}"]`).first().click();
      await expect(page.locator(`[data-label="cart-page-qty-${firstProduct.id}"]`)).toHaveValue("1");
      await page.locator(`[data-label="cart-page-remove-product-${firstProduct.id}"]`).click();
      await expect(page.getByText(/your cart is empty/i)).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);

      // 1C. /library/cart/:productId: auto-adds product on mount
      await page.goto(`/library/cart/${firstProduct.id}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      const autoAddedQty = page.locator(`[data-label="cart-page-qty-${firstProduct.id}"]`);
      await expect(autoAddedQty).toHaveValue("1");
      await autoAddedQty.fill("2");
      await page.locator(`[data-label="cart-page-remove-product-${firstProduct.id}"]`).click();
      await expect(page.getByText(/your cart is empty/i)).toBeVisible();

      // 1D. /products/:id: sticky bar, qty <= 0 validation, Add to Cart, related catalog search & navigation
      await page.goto("/library");
      await waitForAllLoadingDone(page);
      await page.locator(`a[href="/products/${firstProduct.id}"]`).first().click();
      await page.waitForURL(new RegExp(`/products/${firstProduct.id}$`));
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      await expect(page.locator('[data-label="product-detail-back"]')).toBeVisible();
      await expect(page.locator('[data-label="product-detail-go-to-cart"]')).toBeVisible();

      // Open and close quick cart on ProductDetails
      await page.locator('[data-label="product-detail-quick-cart"]').click();
      const detailCartDialog = page.locator('[data-label="product-detail-cart-dialog"]');
      await expect(detailCartDialog).toBeVisible();
      await detailCartDialog.locator('[data-label="dialog-close"]').click();
      await expect(detailCartDialog).not.toBeVisible();

      // Invalid qty <= 0 check
      const detailQtyInput = page.locator('[data-label="product-detail-qte"]');
      await detailQtyInput.fill("0");
      await page.locator('[data-label="buy-add-to-cart"]').click();
      await expect(page.locator('p[role="alert"]').filter({ hasText: /greater than 0/i })).toBeVisible();

      // Valid Add to Cart
      await detailQtyInput.fill("2");
      await page.locator('[data-label="buy-add-to-cart"]').click();
      await expect(page.locator('[data-label="product-detail-quick-cart"]')).toContainText("2");

      // Related catalog search & navigation
      const relatedSearch = page.locator("#related-products-search");
      await relatedSearch.fill(secondProduct.name);
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);
      await expect(page.locator(`a[href="/products/${secondProduct.id}"]`).first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);

      // 1E. /library/buy/products/:productId: quantity +/- & estimated total + empty form validation
      await page.goto(`/library/buy/products/${firstProduct.id}`);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);
      await expect(page.locator('[data-label="buy-back-to-library"]')).toBeVisible();

      const buyQtyInput = page.locator('[data-label="buy-product-qte"]');
      await expect(buyQtyInput).toHaveValue("1");
      await page.locator('[data-label="buy-product-qte-inc"]').click();
      await expect(buyQtyInput).toHaveValue("2");
      await page.locator('[data-label="buy-product-qte-dec"]').click();
      await expect(buyQtyInput).toHaveValue("1");
      await buyQtyInput.fill("3");
      await expect(page.getByText("× 3")).toBeVisible();

      // Empty form validation
      await page.locator('[data-label="buy-submit-order"]').click();
      await expect(page.locator('form div[role="alert"]').first()).toBeVisible();
      await expect(page.locator('form p[role="alert"]').first()).toBeVisible();

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  test("2. Public multi-photo carousel, pagination & guest-order checkout across /library, /library/cart, /library/cart/:productId, /library/buy/products/:productId, /products/:id", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const { headers: apiHeaders } = await getApiContext(request, ACTORS.school1Admin);

    const createdProductIds = [];
    const createdOrdersToCleanup = [];
    const createdGuestUserIds = [];

    try {
      const school = await activatePublicSchool(page, request, "niro-complex");
      expect(school?.id).toBeTruthy();

      // Create 1 multi-photo product (2 PNGs) so ProductPhotos prev/next/dots render on all public views
      const multiPhotoName = `000 E2E MultiPhoto ${stamp}`;
      const multiProd = await createProductViaApi(request, apiHeaders, {
        name: multiPhotoName,
        price: 1500,
        purchasePrice: 600,
        qte: 30,
        tags: "e2e-carousel",
        withPhotos: 2,
      });
      createdProductIds.push(multiProd.id);

      // Ensure > 1 page on public /library (perPage=10 default) so Previous/Next pagination is tested
      const checkRes = await request.get(`${API_URL}/products?page=1`, { headers: apiHeaders });
      const checkJson = await checkRes.json();
      const totalNow = Number(checkJson?.total ?? 0);
      const neededForPage2 = Math.max(0, 11 - totalNow);
      for (let i = 0; i < neededForPage2; i += 1) {
        const extra = await createProductViaApi(request, apiHeaders, {
          name: `ZZZ E2E PageFiller ${stamp}-${i}`,
          price: 800,
          qte: 10,
        });
        createdProductIds.push(extra.id);
      }

      // 2A. /library: carousel prev/next/dots + pagination + Quick Cart full checkout
      await page.goto("/library");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Pagination Previous / Next
      const nextPageBtn = page.locator('[data-label="products-next-page"]');
      const prevPageBtn = page.locator('[data-label="products-prev-page"]');
      await expect(nextPageBtn).toBeVisible();
      await expect(prevPageBtn).toBeDisabled();
      await nextPageBtn.click();
      await waitForAllLoadingDone(page);
      await expect(prevPageBtn).toBeEnabled();
      await prevPageBtn.click();
      await waitForAllLoadingDone(page);

      // Filter to multi-photo product so carousel is unambiguous
      await page.locator("#library-search").fill(multiPhotoName);
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);

      const multiCard = page.locator("main article").filter({ hasText: multiPhotoName }).first();
      await expect(multiCard).toBeVisible();
      await multiCard.locator('button[aria-label="Next photo"]').click({ force: true });
      await expect(multiCard.locator('button[aria-label="View photo 2"]')).toHaveAttribute("aria-pressed", "true");
      await multiCard.locator('button[aria-label="Previous photo"]').click({ force: true });
      await expect(multiCard.locator('button[aria-label="View photo 1"]')).toHaveAttribute("aria-pressed", "true");
      await multiCard.locator('button[aria-label="View photo 2"]').click({ force: true });
      await expect(multiCard.locator('button[aria-label="View photo 2"]')).toHaveAttribute("aria-pressed", "true");

      // Add multi-photo product to Quick Cart, test Generate Email + address fields + valid guest order
      await page.locator(`[data-label="add-to-cart-${multiProd.id}"]`).click();
      await page.locator('[data-label="library-quick-cart-btn"]').click();
      const quickCartDialog = page.locator('[data-label="library-cart-dialog"]');
      await expect(quickCartDialog).toBeVisible();

      await quickCartDialog.locator('[data-label="cart-last-name"]').fill("Khelifi");
      await quickCartDialog.locator('[data-label="cart-first-name"]').fill("Nabil");
      await quickCartDialog.locator('[data-label="cart-phone"]').fill("0550112233");
      await quickCartDialog.locator('[data-label="cart-generate-email"]').click();
      await expect(quickCartDialog.locator('[data-label="cart-email"]')).toHaveValue(/@niro\.edu$/);
      await quickCartDialog.locator('[data-label="cart-gender"]').selectOption("male");
      await quickCartDialog.locator('[data-label="cart-wilaya"]').fill("Algiers");
      await quickCartDialog.locator('[data-label="cart-city"]').fill("Hydra");
      await quickCartDialog.locator('[data-label="cart-street"]').fill("12 Rue Didouche");

      const quickOrderRes = await submitAndAwaitResponse(page, {
        button: quickCartDialog.locator('[data-label="cart-submit-order"]'),
        urlPattern: "/api/guest-order",
        method: "POST",
        expectedStatus: [200, 201],
      });
      const quickOrderJson = await quickOrderRes.json();
      if (quickOrderJson?.order?.id) createdOrdersToCleanup.push(quickOrderJson.order.id);
      if (quickOrderJson?.id) createdGuestUserIds.push(quickOrderJson.id);
      await expect(quickCartDialog).not.toBeVisible();

      // 2B. /library/cart: catalog pagination + search + add to cart + checkout
      await page.goto("/library/cart");
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="products-next-page"]')).toBeVisible();
      await page.locator('[data-label="products-next-page"]').click();
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="products-prev-page"]').click();
      await waitForAllLoadingDone(page);

      await page.locator("#cart-catalog-search").fill(multiPhotoName);
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);
      await page.locator(`[data-label="add-to-cart-${multiProd.id}"]`).click();

      // Submit empty to verify Zod validation on CartPageForm
      await page.locator('[data-label="cart-submit-order"]').click();
      await expect(page.locator('form p[role="alert"]').first()).toBeVisible();

      await page.locator('[data-label="cart-page-last-name"]').fill("Boudiaf");
      await page.locator('[data-label="cart-page-first-name"]').fill("Sami");
      await page.locator('[data-label="cart-page-phone"]').fill("0551223344");
      await page.locator('[data-label="cart-page-email"]').fill(`e2e-cart-${stamp}@niro.test`);
      await page.locator('[data-label="cart-page-gender"]').selectOption("male");

      const cartPageRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="cart-submit-order"]'),
        urlPattern: "/api/guest-order",
        method: "POST",
        expectedStatus: [200, 201],
      });
      const cartPageJson = await cartPageRes.json();
      if (cartPageJson?.order?.id) createdOrdersToCleanup.push(cartPageJson.order.id);
      if (cartPageJson?.id) createdGuestUserIds.push(cartPageJson.id);
      await page.waitForURL(/\/library$/);
      await waitForAllLoadingDone(page);

      // 2C. /library/cart/:productId: auto-added item + checkout
      await page.goto(`/library/cart/${multiProd.id}`);
      await waitForAllLoadingDone(page);
      await expect(page.locator(`[data-label="cart-page-qty-${multiProd.id}"]`)).toHaveValue("1");
      await page.locator(`[data-label="cart-page-qty-${multiProd.id}"]`).fill("2");
      await page.locator('[data-label="cart-page-last-name"]').fill("Mansour");
      await page.locator('[data-label="cart-page-first-name"]').fill("Yasmine");
      await page.locator('[data-label="cart-page-phone"]').fill("0552334455");
      await page.locator('[data-label="cart-page-email"]').fill(`e2e-cartid-${stamp}@niro.test`);
      await page.locator('[data-label="cart-page-gender"]').selectOption("female");

      const cartIdRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="cart-submit-order"]'),
        urlPattern: "/api/guest-order",
        method: "POST",
        expectedStatus: [200, 201],
      });
      const cartIdJson = await cartIdRes.json();
      if (cartIdJson?.order?.id) createdOrdersToCleanup.push(cartIdJson.order.id);
      if (cartIdJson?.id) createdGuestUserIds.push(cartIdJson.id);
      await page.waitForURL(/\/library$/);
      await waitForAllLoadingDone(page);

      // 2D. /library/buy/products/:productId: multi-photo carousel + qty +/- + direct checkout
      await page.goto(`/library/buy/products/${multiProd.id}`);
      await waitForAllLoadingDone(page);
      await page.locator('button[aria-label="Next photo"]').click({ force: true });
      await expect(page.locator('button[aria-label="View photo 2"]')).toHaveAttribute("aria-pressed", "true");
      await page.locator('button[aria-label="Previous photo"]').click({ force: true });

      await page.locator('[data-label="buy-product-qte-inc"]').click();
      await expect(page.locator('[data-label="buy-product-qte"]')).toHaveValue("2");
      await page.locator('[data-label="buy-product-lastname"]').fill("Ziane");
      await page.locator('[data-label="buy-product-firstname"]').fill("Adel");
      await page.locator('[data-label="buy-product-phone"]').fill("0553445566");
      await page.locator('[data-label="buy-product-email"]').fill(`e2e-buy-${stamp}@niro.test`);
      await page.locator('[data-label="buy-product-gender"]').selectOption("male");

      const buyRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="buy-submit-order"]'),
        urlPattern: "/api/guest-order",
        method: "POST",
        expectedStatus: [200, 201],
      });
      const buyJson = await buyRes.json();
      if (buyJson?.order?.id) createdOrdersToCleanup.push(buyJson.order.id);
      if (buyJson?.id) createdGuestUserIds.push(buyJson.id);
      await page.waitForURL(/\/library$/);
      await waitForAllLoadingDone(page);

      // 2E. /products/:id: multi-photo carousel + related catalog pagination + Express Direct Order
      await page.goto(`/products/${multiProd.id}`);
      await waitForAllLoadingDone(page);
      await page.locator('button[aria-label="View photo 2"]').first().click({ force: true });
      await expect(page.locator('button[aria-label="View photo 2"]').first()).toHaveAttribute("aria-pressed", "true");

      await page.locator('[data-label="products-next-page"]').click();
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="products-prev-page"]').click();
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="product-detail-qte"]').fill("2");
      await page.locator('[data-label="product-detail-lastname"]').fill("Haddad");
      await page.locator('[data-label="product-detail-firstname"]').fill("Lina");
      await page.locator('[data-label="product-detail-phone"]').fill("0554556677");
      await page.locator('[data-label="product-detail-email"]').fill(`e2e-detail-${stamp}@niro.test`);
      await page.locator('[data-label="product-detail-gender"]').selectOption("female");

      const detailOrderRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="buy-submit-order"]'),
        urlPattern: "/api/guest-order",
        method: "POST",
        expectedStatus: [200, 201],
      });
      const detailOrderJson = await detailOrderRes.json();
      if (detailOrderJson?.order?.id) createdOrdersToCleanup.push(detailOrderJson.order.id);
      if (detailOrderJson?.id) createdGuestUserIds.push(detailOrderJson.id);
      await page.waitForURL(/\/library$/);
      await waitForAllLoadingDone(page);

      diag.assertClean();
    } finally {
      diag.dispose();
      for (const orderId of createdOrdersToCleanup) {
        await cleanupOrder(request, apiHeaders, orderId);
      }
      for (const userId of createdGuestUserIds) {
        await cleanupClient(request, apiHeaders, userId);
      }
      for (const pid of createdProductIds) {
        await cleanupProduct(request, apiHeaders, pid);
      }
    }
  });

  test("3. Admin Products & Product Details (/library/products, /library/products/:id) — CRUD, photo upload/remove, ownership modes, sort, per-page, pagination & delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const prodName = `E2E AdminProd ${stamp}`;
    const updatedName = `E2E AdminProd Updated ${stamp}`;
    let createdProductId = null;
    let extraPageProdId = null;
    let apiHeaders = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      apiHeaders = await readStoredApiHeaders(page);

      // Ensure at least 6 products exist so perPage=5 triggers 2 pages
      const extraProd = await createProductViaApi(request, apiHeaders, {
        name: `E2E PageHelper ${stamp}`,
        price: 900,
        qte: 12,
      });
      extraPageProdId = extraProd.id;

      await page.goto("/library/products");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const productsTable = page.locator('[data-label="library-products-table"]');
      await expect(productsTable).toBeVisible();

      // Header Author Royalties button -> /library/dashboard?tab=author-payouts -> back
      await page.locator('[data-label="nav-author-payouts"]').click();
      await page.waitForURL(/\/library\/dashboard\?tab=author-payouts/);
      await waitForAllLoadingDone(page);
      await page.goto("/library/products");
      await waitForAllLoadingDone(page);

      // Change #products-per-page across 5/10/20/50 and verify pagination on 5
      const perPageSelect = page.locator("#products-per-page");
      await perPageSelect.selectOption("20");
      await waitForAllLoadingDone(page);
      await perPageSelect.selectOption("50");
      await waitForAllLoadingDone(page);
      await perPageSelect.selectOption("5");
      await waitForAllLoadingDone(page);

      const nextPageBtn = productsTable.getByRole("button", { name: /next/i });
      const prevPageBtn = productsTable.getByRole("button", { name: /previous/i });
      await expect(nextPageBtn).toBeEnabled();
      await nextPageBtn.click();
      await waitForAllLoadingDone(page);
      await expect(prevPageBtn).toBeEnabled();
      await prevPageBtn.click();
      await waitForAllLoadingDone(page);

      // Test all 7 sortable column headers
      for (const headerLabel of [
        "Name",
        "Purchase Price",
        "Price",
        "Quantity",
        "Ownership & Cut",
        "Level",
        "Purchase Date",
      ]) {
        await productsTable.locator("thead th button", { hasText: headerLabel }).first().click();
        await waitForAllLoadingDone(page);
      }

      // Open Add Product dialog -> test empty validation -> test ownership tabs -> upload 2 photos & remove 1 -> save
      await page.locator('[data-label="add-product-btn"]').click();
      const dialog = page.locator('[data-label="product-form-dialog"]');
      await expect(dialog).toBeVisible();

      await dialog.locator('[data-label="product-save"]').click();
      await expect(dialog.locator('p[role="alert"]').first()).toBeVisible();

      await dialog.locator('[data-label="product-name"]').fill(prodName);
      await dialog.locator('[data-label="product-purchase-price"]').fill("450");
      await dialog.locator('[data-label="product-purchase-date"]').fill("2026-12-05");
      await dialog.locator('[data-label="product-price"]').fill("1500");
      await dialog.locator('[data-label="product-qte"]').fill("20");
      await dialog.locator('input[id$="-level"]').fill("High School");
      await dialog.locator('input[id$="-tags"]').fill("math-e2e");
      await dialog.locator('[data-label="product-description"]').fill("Created in Slice H E2E");

      // Switch ownership tabs: school -> teacher -> author -> teacher
      await dialog.locator('[data-label="ownership-school"]').click();
      await dialog.locator('[data-label="ownership-teacher"]').click();
      await dialog.locator('[data-label="product-author-teacher-trigger"]').click();
      const teacherMenu = dialog.locator('[data-label="product-author-teacher-menu"]');
      await expect(teacherMenu).toBeVisible();
      await teacherMenu.locator('button[role="option"]').first().click();
      await dialog.locator('[data-label="author-cut-type-percentage"]').click();
      await dialog.locator('[data-label="product-author-cut-value"]').fill("15");

      // Upload 2 PNG photos -> wait for previews -> remove 1 preview
      await dialog.locator('input[type="file"]').setInputFiles([
        { name: "p1.png", mimeType: "image/png", buffer: TINY_PNG_BUFFER },
        { name: "p2.png", mimeType: "image/png", buffer: TINY_PNG_BUFFER },
      ]);
      await expect(dialog.locator('img[alt^="Uploaded image"]')).toHaveCount(2, { timeout: 15_000 });
      await dialog.locator('button[aria-label="Remove image"]').first().click();
      await expect(dialog.locator('img[alt^="Uploaded image"]')).toHaveCount(1);

      const createRes = await submitAndAwaitResponse(page, {
        button: dialog.locator('[data-label="product-save"]'),
        urlPattern: /\/api\/products$/,
        method: "POST",
        expectedStatus: 201,
      });
      const createJson = await createRes.json();
      createdProductId = createJson?.id || createJson?.product?.id;
      expect(createdProductId).toBeTruthy();
      await expect(dialog).not.toBeVisible();

      // Search & clear search
      await page.locator("#library-products-search").fill(prodName);
      await waitForAllLoadingDone(page);
      await expect(productsTable.locator("tbody tr", { hasText: prodName })).toBeVisible();

      // Row action: buy link -> /library/buy/products/:id -> back
      await page.locator(`[data-label="product-buy-link-${createdProductId}"]`).click();
      await page.waitForURL(new RegExp(`/library/buy/products/${createdProductId}$`));
      await waitForAllLoadingDone(page);
      await page.goto("/library/products");
      await waitForAllLoadingDone(page);

      // Search again & Edit product: remove existing photo, upload 2 new photos, switch to External Author fixed cut
      await page.locator("#library-products-search").fill(prodName);
      await waitForAllLoadingDone(page);
      await page.locator(`[data-label="edit-product-${createdProductId}"]`).click();
      await expect(dialog).toBeVisible();

      await expect(dialog.locator('img[alt^="Existing product photo"]')).toHaveCount(1);
      await dialog.locator('button[aria-label="Remove image"]').first().click();
      await expect(dialog.locator('img[alt^="Existing product photo"]')).toHaveCount(0);

      await dialog.locator('input[type="file"]').setInputFiles([
        { name: "p3.png", mimeType: "image/png", buffer: TINY_PNG_BUFFER },
        { name: "p4.png", mimeType: "image/png", buffer: TINY_PNG_BUFFER },
      ]);
      await expect(dialog.locator('img[alt^="Uploaded image"]')).toHaveCount(2, { timeout: 15_000 });

      await dialog.locator('[data-label="product-name"]').fill(updatedName);
      await dialog.locator('[data-label="ownership-author"]').click();
      await dialog.locator('[data-label="product-author-name"]').fill(`ExtAuthor ${stamp}`);
      await dialog.locator('[data-label="author-cut-type-fixed"]').click();
      await dialog.locator('[data-label="product-author-cut-value"]').fill("250");

      await submitAndAwaitResponse(page, {
        button: dialog.locator('[data-label="product-save"]'),
        urlPattern: new RegExp(`/api/products/${createdProductId}$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(dialog).not.toBeVisible();

      await page.locator('[data-label="clear-search"]').click();
      await page.locator("#library-products-search").fill(updatedName);
      await waitForAllLoadingDone(page);

      // Navigate to /library/products/:id via row info button
      await page.locator(`[data-label="product-details-${createdProductId}"]`).click();
      await page.waitForURL(new RegExp(`/library/products/${createdProductId}$`));
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // On /library/products/:id: cycle ProductPhotos, test title & checkout links, edit dialog, back button, then delete
      await page.locator('button[aria-label="Next photo"]').click({ force: true });
      await expect(page.locator('button[aria-label="View photo 2"]')).toHaveAttribute("aria-pressed", "true");
      await page.locator('button[aria-label="Previous photo"]').click({ force: true });

      await expect(page.locator('[data-label="product-checkout-link"]')).toHaveAttribute(
        "href",
        `/library/buy/products/${createdProductId}`
      );
      await page.locator('[data-label="product-checkout-link"]').click();
      await page.waitForURL(new RegExp(`/library/buy/products/${createdProductId}$`));
      await page.goto(`/library/products/${createdProductId}`);
      await waitForAllLoadingDone(page);

      // Edit on Product detail page
      await page.locator('[data-label="product-edit-btn"]').click();
      const editDialog = page.locator('[data-label="product-edit-dialog"]');
      await expect(editDialog).toBeVisible();
      await editDialog.locator('[data-label="product-price"]').fill("1750");
      await submitAndAwaitResponse(page, {
        button: editDialog.locator('[data-label="product-save"]'),
        urlPattern: new RegExp(`/api/products/${createdProductId}$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(editDialog).not.toBeVisible();
      await expect(page.getByText(/1,750/).first()).toBeVisible();

      // Back to Products button -> return -> Delete from Product detail page
      await page.locator('[data-label="product-back-btn"]').click();
      await page.waitForURL(/\/library\/products$/);
      await page.goto(`/library/products/${createdProductId}`);
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="product-delete-btn"]').click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/products/${createdProductId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      createdProductId = null;
      await page.waitForURL(/\/library\/products$/);
      await waitForAllLoadingDone(page);

      diag.assertClean();
    } finally {
      diag.dispose();
      if (apiHeaders) {
        if (createdProductId) await cleanupProduct(request, apiHeaders, createdProductId);
        if (extraPageProdId) await cleanupProduct(request, apiHeaders, extraPageProdId);
      }
    }
  });

  test("4. Admin Clients & Client Details (/library/clients, /library/clients/:id) — Add, Edit, Per-page, Sort, Search, Pagination & Print Badge", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const lastName = `E2EClient${stamp}`;
    const firstName = "Amira";
    let createdClientId = null;
    const extraClientIds = [];
    let apiHeaders = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      apiHeaders = await readStoredApiHeaders(page);

      // Ensure at least 6 clients exist so perPage=5 has >1 page
      const listRes = await request.get(`${API_URL}/clients?role=client&perPage=5&page=1`, {
        headers: apiHeaders,
      });
      const listJson = await listRes.json();
      const needed = Math.max(0, 6 - Number(listJson?.total ?? 0));
      for (let i = 0; i < needed; i += 1) {
        const res = await request.post(`${API_URL}/clients`, {
          headers: apiHeaders,
          data: {
            role: "client",
            firstname: "PageClient",
            lastname: `Helper${stamp}${i}`,
            email: `e2e-pageclient-${stamp}-${i}@niro.test`,
            address: "Algiers",
            birthplace: "Algiers",
            birthdate: "2000-01-01",
            gender: "male",
            phone_numbers: ["0550998877"],
          },
        });
        if (res.ok()) {
          const j = await res.json();
          const uid = j?.id || j?.user?.id;
          if (uid) extraClientIds.push(uid);
        }
      }

      await page.goto("/library/clients");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const clientsTable = page.locator('[data-label="library-clients-table"]');
      await expect(clientsTable).toBeVisible();

      // Add Client modal -> empty validation -> fill & Generate Email -> save
      await page.locator('[data-label="add-client-btn"]').click();
      const clientDialog = page.locator('[data-label="client-form-dialog"]');
      await expect(clientDialog).toBeVisible();

      await clientDialog.locator('[data-label="client-save-btn"]').click();
      await expect(clientDialog.locator('p[role="alert"]').first()).toBeVisible();

      await clientDialog.locator('[data-label="client-last-name"]').fill(lastName);
      await clientDialog.locator('[data-label="client-first-name"]').fill(firstName);
      await clientDialog.locator('[data-label="client-phone"]').fill("0556112233");
      await clientDialog.locator('[data-label="client-generate-email"]').click();
      await expect(clientDialog.locator('[data-label="client-email"]')).toHaveValue(/@niro\.edu$/);
      await clientDialog.locator('[data-label="client-gender"]').selectOption("female");
      await clientDialog.locator('[data-label="client-wilaya"]').fill("Algiers");
      await clientDialog.locator('[data-label="client-city"]').fill("Kouba");

      const createClientRes = await submitAndAwaitResponse(page, {
        button: clientDialog.locator('[data-label="client-save-btn"]'),
        urlPattern: /\/api\/clients$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createClientJson = await createClientRes.json();
      createdClientId = createClientJson?.id || createClientJson?.user?.id;
      expect(createdClientId).toBeTruthy();
      await expect(clientDialog).not.toBeVisible();

      // Toolbar: change #clients-per-page across all/10/20/50/5
      const perPageSelect = page.locator('[data-label="clients-per-page"]');
      for (const opt of ["all", "10", "20", "50", "5"]) {
        await perPageSelect.selectOption(opt);
        await waitForAllLoadingDone(page);
      }

      // Pagination Previous/Next on perPage=5
      const nextBtn = clientsTable.getByRole("button", { name: /next/i });
      const prevBtn = clientsTable.getByRole("button", { name: /previous/i });
      if (await nextBtn.isEnabled()) {
        await nextBtn.click();
        await waitForAllLoadingDone(page);
        await expect(prevBtn).toBeEnabled();
        await prevBtn.click();
        await waitForAllLoadingDone(page);
      }

      // Sortable headers (Name, Email)
      await clientsTable.locator("thead th button", { hasText: "Name" }).click();
      await waitForAllLoadingDone(page);
      await clientsTable.locator("thead th button", { hasText: "Email" }).click();
      await waitForAllLoadingDone(page);

      // Search & clear search
      await page.locator("#library-clients-search").fill(lastName);
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);
      await expect(clientsTable.locator("tbody tr", { hasText: lastName })).toBeVisible();

      // Edit client via row Pencil button
      await page.locator(`[data-label="edit-client-${createdClientId}"]`).click();
      await expect(clientDialog).toBeVisible();
      await clientDialog.locator('[data-label="client-name"]').fill(`${firstName} ${lastName} Edited`);
      await clientDialog.locator('[data-label="client-city"]').fill("Bab Ezzouar");
      await submitAndAwaitResponse(page, {
        button: clientDialog.locator('[data-label="client-save-btn"]'),
        urlPattern: new RegExp(`/api/clients/${createdClientId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(clientDialog).not.toBeVisible();

      await page.locator('[data-label="clear-search"]').click();
      await page.locator("#library-clients-search").fill(lastName);
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);

      // Navigate to /library/clients/:id
      await page.locator(`[data-label="client-details-${createdClientId}"]`).click();
      await page.waitForURL(new RegExp(`/library/clients/${createdClientId}$`));
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Verify Client profile & Orders section
      await expect(page.getByText(`${firstName} ${lastName} Edited`)).toBeVisible();
      await expect(page.locator('[data-label="library-orders-table"]')).toBeVisible();

      // Edit Client from detail page -> triggers reload
      await page.locator('[data-label="client-edit-btn"]').click();
      const editDialog = page.locator('[data-label="client-edit-dialog"]');
      await expect(editDialog).toBeVisible();
      await editDialog.locator('[data-label="client-city"]').fill("Hydra");
      await submitAndAwaitResponse(page, {
        button: editDialog.locator('[data-label="client-save-btn"]'),
        urlPattern: new RegExp(`/api/clients/${createdClientId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(editDialog).not.toBeVisible();
      await expect(page.getByText("Hydra")).toBeVisible();

      // Print Badge button (UserPrint via ReactToPrint)
      await page.locator('[data-label="client-print-badge-btn"]').click();
      await page.waitForTimeout(250);

      // Back to Clients
      await page.locator('[data-label="client-back-btn"]').click();
      await page.waitForURL(/\/library\/clients$/);
      await waitForAllLoadingDone(page);

      diag.assertClean();
    } finally {
      diag.dispose();
      if (apiHeaders) {
        if (createdClientId) await cleanupClient(request, apiHeaders, createdClientId);
        for (const uid of extraClientIds) await cleanupClient(request, apiHeaders, uid);
      }
    }
  });

  test("5. Admin Orders, Order Details & Library Dashboard + Author Royalties (/library/orders, /library/orders/:id, /library/dashboard)", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const authorBookName = `E2E Royalty Book ${stamp}`;
    const extAuthorName = `E2E Author ${stamp}`;
    const clientLastName = `OrderClient${stamp}`;
    const standaloneName = `E2E DashboardTemp ${stamp}`;

    let apiHeaders = null;
    let authorProductId = null;
    let standaloneProductId = null;
    let createdClientUserId = null;
    let paidOrderId = null;
    let canceledOrderId = null;
    let cancelOnDetailOrderId = null;
    let deletedOrderId = null;
    let settledPayoutId = null;
    let payoutVoided = false;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      apiHeaders = await readStoredApiHeaders(page);

      // 5A. /library/dashboard: Add Product modal, Tabs (?tab=author-payouts), Catalog grid search/edit/delete
      await page.goto("/library/dashboard");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Create external-author fixed-cut product via Dashboard 'Add Product' button
      await page.locator('[data-label="library-add-product-btn"]').click();
      const dashProductDialog = page.locator('[data-label="library-product-form-dialog"]');
      await expect(dashProductDialog).toBeVisible();

      await dashProductDialog.locator('[data-label="product-name"]').fill(authorBookName);
      await dashProductDialog.locator('[data-label="product-purchase-price"]').fill("400");
      await dashProductDialog.locator('[data-label="product-price"]').fill("1500");
      await dashProductDialog.locator('[data-label="product-qte"]').fill("25");
      await dashProductDialog.locator('[data-label="ownership-author"]').click();
      await dashProductDialog.locator('[data-label="product-author-name"]').fill(extAuthorName);
      await dashProductDialog.locator('[data-label="author-cut-type-fixed"]').click();
      await dashProductDialog.locator('[data-label="product-author-cut-value"]').fill("300");

      const prodRes1 = await submitAndAwaitResponse(page, {
        button: dashProductDialog.locator('[data-label="product-save"]'),
        urlPattern: /\/api\/products$/,
        method: "POST",
        expectedStatus: 201,
      });
      const prodJson1 = await prodRes1.json();
      authorProductId = prodJson1?.id || prodJson1?.product?.id;
      expect(authorProductId).toBeTruthy();
      await expect(dashProductDialog).not.toBeVisible();

      // Create a standalone product via API so we can test Dashboard Catalog grid Edit + Delete
      const standaloneProd = await createProductViaApi(request, apiHeaders, {
        name: standaloneName,
        price: 700,
        qte: 10,
      });
      standaloneProductId = standaloneProd.id;

      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForAllLoadingDone(page);

      // Dashboard Catalog grid search + edit + delete
      const dashProdSearch = page.locator("#library-dashboard-products-search");
      await dashProdSearch.fill(standaloneName);
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="edit-product-${standaloneProductId}"]`).click();
      await expect(dashProductDialog).toBeVisible();
      await dashProductDialog.locator('[data-label="product-price"]').fill("750");
      await submitAndAwaitResponse(page, {
        button: dashProductDialog.locator('[data-label="product-save"]'),
        urlPattern: new RegExp(`/api/products/${standaloneProductId}$`),
        method: "POST",
        expectedStatus: 200,
      });
      await expect(dashProductDialog).not.toBeVisible();

      // Delete standalone product from dashboard catalog grid
      await page.locator(`[data-label="delete-product-${standaloneProductId}"]`).click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/products/${standaloneProductId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      standaloneProductId = null;
      await page.locator('[data-label="clear-search"]').click();

      // Test Dashboard Catalog link -> /library/products/:id
      await dashProdSearch.fill(authorBookName);
      await page.waitForTimeout(350);
      await waitForAllLoadingDone(page);
      await page.locator(`[data-label="product-details-${authorProductId}"]`).click();
      await page.waitForURL(new RegExp(`/library/products/${authorProductId}$`));
      await waitForAllLoadingDone(page);

      // 5B. /library/orders: Add Order modal with validation, nested Add Client, add/remove product row
      await page.goto("/library/orders");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const ordersTable = page.locator('[data-label="library-orders-table"]');
      await expect(ordersTable).toBeVisible();

      await page.locator('[data-label="add-order-btn"]').click();
      const orderDialog = page.locator('[data-label="order-form-dialog"]');
      await expect(orderDialog).toBeVisible();

      // Empty validation
      await orderDialog.locator('[data-label="order-save"]').click();
      await expect(orderDialog.locator('p[role="alert"]').first()).toBeVisible();

      // Nested Add Client dialog inside Orders/Form.jsx
      await orderDialog.locator('[data-label="order-add-client-btn"]').click();
      const nestedClientDialog = page.locator('[data-label="order-client-dialog"]');
      await expect(nestedClientDialog).toBeVisible();

      await nestedClientDialog.locator('[data-label="client-last-name"]').fill(clientLastName);
      await nestedClientDialog.locator('[data-label="client-first-name"]').fill("Karim");
      await nestedClientDialog.locator('[data-label="client-phone"]').fill("0557001122");
      await nestedClientDialog.locator('[data-label="client-generate-email"]').click();
      await nestedClientDialog.locator('[data-label="client-gender"]').selectOption("male");

      const nestedClientRes = await submitAndAwaitResponse(page, {
        button: nestedClientDialog.locator('[data-label="client-save-btn"]'),
        urlPattern: /\/api\/clients$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const nestedClientJson = await nestedClientRes.json();
      createdClientUserId = nestedClientJson?.id || nestedClientJson?.user?.id;
      expect(createdClientUserId).toBeTruthy();
      await expect(nestedClientDialog).not.toBeVisible();

      // Select our newly created client via SelectOption search
      await orderDialog.locator('[data-label="order-client-trigger"]').click();
      const clientMenu = orderDialog.locator('[data-label="order-client-menu"]');
      await expect(clientMenu).toBeVisible();
      await clientMenu.locator('[data-label="order-client-search"]').fill(clientLastName);
      await page.waitForTimeout(300);
      await clientMenu.locator('button[role="option"]', { hasText: clientLastName }).first().click();

      // Test Add Product row + Remove Product row
      await orderDialog.locator('[data-label="order-add-product-btn"]').click();
      await expect(orderDialog.locator('[data-label="order-product-2-trigger"]')).toBeVisible();
      await orderDialog.locator('[data-label="order-remove-product-2"]').click();
      await expect(orderDialog.locator('[data-label="order-product-2-trigger"]')).toHaveCount(0);

      // Select our author product and set qty 2
      await orderDialog.locator('[data-label="order-product-1-trigger"]').click();
      const prodMenu = orderDialog.locator('[data-label="order-product-1-menu"]');
      await prodMenu.locator('[data-label="order-product-1-search"]').fill(authorBookName);
      await page.waitForTimeout(300);
      await prodMenu.locator('button[role="option"]', { hasText: authorBookName }).first().click();
      await orderDialog.locator('[data-label="order-product-qty-1"]').fill("2");

      const orderRes1 = await submitAndAwaitResponse(page, {
        button: orderDialog.locator('[data-label="order-save"]'),
        urlPattern: /\/api\/orders\/clients\//,
        method: "POST",
        expectedStatus: 201,
      });
      const orderJson1 = await orderRes1.json();
      paidOrderId = orderJson1?.id || orderJson1?.order?.id;
      expect(paidOrderId).toBeTruthy();
      await expect(orderDialog).not.toBeVisible();

      // Create Order #2 (cancel on /library/orders), Order #3 (delete on /library/orders), Order #4 (cancel on /library/orders/:id)
      for (const target of ["cancel", "delete", "cancelDetail"]) {
        await page.locator('[data-label="add-order-btn"]').click();
        await expect(orderDialog).toBeVisible();
        await orderDialog.locator('[data-label="order-client-trigger"]').click();
        await orderDialog.locator('[data-label="order-client-menu"] [data-label="order-client-search"]').fill(clientLastName);
        await page.waitForTimeout(300);
        await orderDialog.locator('[data-label="order-client-menu"] button[role="option"]', { hasText: clientLastName }).first().click();

        await orderDialog.locator('[data-label="order-product-1-trigger"]').click();
        await orderDialog.locator('[data-label="order-product-1-menu"] [data-label="order-product-1-search"]').fill(authorBookName);
        await page.waitForTimeout(300);
        await orderDialog.locator('[data-label="order-product-1-menu"] button[role="option"]', { hasText: authorBookName }).first().click();
        await orderDialog.locator('[data-label="order-product-qty-1"]').fill("1");

        const res = await submitAndAwaitResponse(page, {
          button: orderDialog.locator('[data-label="order-save"]'),
          urlPattern: /\/api\/orders\/clients\//,
          method: "POST",
          expectedStatus: 201,
        });
        const j = await res.json();
        const oid = j?.id || j?.order?.id;
        if (target === "cancel") canceledOrderId = oid;
        else if (target === "delete") deletedOrderId = oid;
        else cancelOnDetailOrderId = oid;
      }

      // Search orders table by client name
      await page.locator("#library-orders-search").fill(clientLastName);
      await waitForAllLoadingDone(page);

      // Cancel Order #2 from /library/orders
      await page.locator(`[data-label="cancel-order-${canceledOrderId}"]`).click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/orders/${canceledOrderId}$`),
        method: "PUT",
        expectedStatus: 200,
      });

      // Delete Order #3 (pending) from /library/orders
      await page.locator(`[data-label="delete-order-${deletedOrderId}"]`).click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/orders/${deletedOrderId}$`),
        method: "DELETE",
        expectedStatus: 200,
      });
      deletedOrderId = null;

      // 5C. /library/orders/:id: navigate to Order #1 -> search items -> preview photo dialog -> open product -> Pay Order -> Print Receipt
      await page.locator(`[data-label="order-details-${paidOrderId}"]`).click();
      await page.waitForURL(new RegExp(`/library/orders/${paidOrderId}$`));
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Order items search
      const orderItemsSearch = page.locator("#order-items-search");
      await orderItemsSearch.fill(authorBookName);
      await expect(page.locator(`a[href="/library/buy/products/${authorProductId}"]`)).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();

      // Image preview dialog -> Open Product -> go back
      await page.locator(`[data-label="order-product-photos-${authorProductId}"]`).click();
      const previewDialog = page.locator('[data-label="order-product-preview-dialog"]');
      await expect(previewDialog).toBeVisible();
      await previewDialog.getByRole("button", { name: /open product/i }).click();
      await page.waitForURL(new RegExp(`/library/buy/products/${authorProductId}$`));
      await page.goto(`/library/orders/${paidOrderId}`);
      await waitForAllLoadingDone(page);

      // ExternalLink IconButton -> /library/buy/products/:id -> back
      await page.locator(`[data-label="order-open-product-${authorProductId}"]`).click();
      await page.waitForURL(new RegExp(`/library/buy/products/${authorProductId}$`));
      await page.goto(`/library/orders/${paidOrderId}`);
      await waitForAllLoadingDone(page);

      // Pay Order on /library/orders/:id -> confirm -> Receipt dialog opens -> click Print -> close
      await page.locator('[data-label="order-pay-btn"]').click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/orders/${paidOrderId}/pay$`),
        method: "POST",
        expectedStatus: 200,
      });

      const receiptDialog = page.locator('[data-label="order-receipt-dialog"]');
      await expect(receiptDialog).toBeVisible();
      await receiptDialog.getByRole("button", { name: /^print$/i }).click();
      if (await receiptDialog.isVisible().catch(() => false)) {
        await receiptDialog.locator('[data-label="dialog-close"]').click();
      }
      await expect(receiptDialog).not.toBeVisible();

      // Paid order now shows 'Print Receipt' button
      await expect(page.locator('[data-label="order-print-receipt-btn"]')).toBeVisible();
      await page.locator('[data-label="order-print-receipt-btn"]').click();
      await expect(receiptDialog).toBeVisible();
      await receiptDialog.locator('[data-label="dialog-close"]').click();
      await expect(receiptDialog).not.toBeVisible();

      // Back to Orders -> verify row Receipt icon works on paid order
      await page.locator('[data-label="order-back-btn"]').click();
      await page.waitForURL(/\/library\/orders$/);
      await waitForAllLoadingDone(page);
      await page.locator(`[data-label="order-receipt-${paidOrderId}"]`).click();
      await expect(receiptDialog).toBeVisible();
      await receiptDialog.locator('[data-label="dialog-close"]').click();

      // Cancel Order #4 from /library/orders/:id using order-cancel-btn
      await page.goto(`/library/orders/${cancelOnDetailOrderId}`);
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="order-cancel-btn"]').click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/orders/${cancelOnDetailOrderId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(page.locator('[data-label="order-cancel-btn"]')).toHaveCount(0);

      // Also verify Client Orders table on /library/clients/:id shows the client's orders!
      await page.goto(`/library/clients/${createdClientUserId}`);
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="library-orders-table"] tbody tr').first()).toBeVisible();
      await page.locator("#library-orders-search").fill("paid");
      await expect(page.locator('[data-label="library-orders-table"] tbody tr').first()).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();

      // 5D. /library/dashboard?tab=author-payouts: tab sync, filters, search, refresh, CSV exports, Settle modal & Void
      await page.goto("/library/orders");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="nav-author-payouts"]').click();
      await page.waitForURL(/\/library\/dashboard\?tab=author-payouts/);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Toggle SegmentedTabs Overview <-> Author Royalties
      await page.locator('[data-label="library-tab-overview"]').click();
      await expect(page).toHaveURL(/\/library\/dashboard$/);
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="library-tab-author-payouts"]').click();
      await expect(page).toHaveURL(/\/library\/dashboard\?tab=author-payouts/);
      await waitForAllLoadingDone(page);

      const royaltiesTable = page.locator('[data-label="author-royalties-table"]');
      await expect(royaltiesTable).toBeVisible();

      // Filter chips & Search & Refresh
      await page.locator('[data-label="author-filter-unpaid"]').click();
      await expect(royaltiesTable.locator("tbody tr", { hasText: extAuthorName })).toBeVisible();
      await page.locator('[data-label="author-filter-settled"]').click();
      await page.locator('[data-label="author-filter-all"]').click();

      await page.locator("#author-payouts-search").fill(extAuthorName);
      await expect(royaltiesTable.locator("tbody tr", { hasText: extAuthorName })).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await page.locator('[data-label="refresh-author-payouts"]').click();
      await waitForAllLoadingDone(page);

      // Export Summary CSV (client-side download)
      const [summaryCsvDownload] = await Promise.all([
        page.waitForEvent("download"),
        page.locator('[data-label="export-author-payouts-csv"]').click(),
      ]);
      expect(summaryCsvDownload.suggestedFilename()).toContain("library-author-royalties");

      // Open Settle Author Payout modal
      const authorRow = royaltiesTable.locator("tbody tr", { hasText: extAuthorName });
      await authorRow.locator('[data-label^="settle-author-"]').click();
      const settleDialog = page.locator('[data-label="settle-author-payout-dialog"]');
      await expect(settleDialog).toBeVisible();

      // Clear / Select All / Individual checkbox toggle
      await settleDialog.locator('[data-label="clear-royalty-items"]').click();
      await expect(settleDialog.locator('[data-label="confirm-settle-author-payout"]')).toBeDisabled();
      await settleDialog.locator('[data-label="select-all-royalty-items"]').click();
      await expect(settleDialog.locator('[data-label="confirm-settle-author-payout"]')).toBeEnabled();
      const firstCheckbox = settleDialog.locator('[data-label^="royalty-item-"]').first();
      await firstCheckbox.uncheck();
      await expect(settleDialog.locator('[data-label="confirm-settle-author-payout"]')).toBeDisabled();
      await firstCheckbox.check();
      await expect(settleDialog.locator('[data-label="confirm-settle-author-payout"]')).toBeEnabled();

      // Payment methods & notes
      await settleDialog.locator('[data-label="payout-method-ccp"]').click();
      await settleDialog.locator('[data-label="payout-method-card"]').click();
      await settleDialog.locator('[data-label="payout-method-cash"]').click();
      await settleDialog.locator('[data-label="payout-method-bank_transfer"]').click();
      await settleDialog.locator('[data-label="payout-notes"]').fill(`E2E Settlement ${stamp}`);

      const settleRes = await submitAndAwaitResponse(page, {
        button: settleDialog.locator('[data-label="confirm-settle-author-payout"]'),
        urlPattern: /\/api\/payouts\/settle$/,
        method: "POST",
        expectedStatus: 201,
      });
      const settleJson = await settleRes.json();
      settledPayoutId = settleJson?.payout?.id;
      const refCode = settleJson?.payout?.reference_code;
      expect(settledPayoutId).toBeTruthy();
      expect(refCode).toBeTruthy();
      await expect(settleDialog).not.toBeVisible();

      // Verify settled banner & close it
      const settledBanner = page.getByText(new RegExp(refCode)).first();
      await expect(settledBanner).toBeVisible();

      // Export History CSV
      const exportPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET"
      );
      await page.locator('[data-label="export-author-payouts-history-csv"]').click();
      const exportRes = await exportPromise;
      expect(exportRes.status()).toBe(200);

      // Void settled payout -> confirm -> item released
      const voidBtn = page.locator(`[data-label="void-author-payout-${settledPayoutId}"]`);
      await expect(voidBtn).toBeVisible();
      await voidBtn.click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/payouts/${settledPayoutId}/void$`),
        method: "POST",
        expectedStatus: 200,
      });
      payoutVoided = true;
      await expect(voidBtn).toHaveCount(0);

      diag.assertClean();
    } finally {
      diag.dispose();
      if (apiHeaders) {
        if (settledPayoutId && !payoutVoided) {
          await request
            .post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers: apiHeaders })
            .catch(() => {});
        }
        if (canceledOrderId) await cleanupOrder(request, apiHeaders, canceledOrderId);
        if (cancelOnDetailOrderId) await cleanupOrder(request, apiHeaders, cancelOnDetailOrderId);
        if (deletedOrderId) await cleanupOrder(request, apiHeaders, deletedOrderId);
        if (standaloneProductId) await cleanupProduct(request, apiHeaders, standaloneProductId);
        if (authorProductId && !paidOrderId) {
          await cleanupProduct(request, apiHeaders, authorProductId);
        }
        if (createdClientUserId && !paidOrderId) {
          await cleanupClient(request, apiHeaders, createdClientUserId);
        }
      }
    }
  });

  test("6. Negative & HTTP error resilience — invalid product IDs (404 + Retry) and 422 delete guard on order-referenced product", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [404, 422] });
    const fakeId = "00000000-0000-0000-0000-000000000000";

    try {
      await activatePublicSchool(page, request, "niro-complex");

      // 6A. Invalid productId on /library/buy/products/:productId -> 404 alert + Retry + Back to Library
      await page.goto(`/library/buy/products/${fakeId}`);
      await waitForAllLoadingDone(page);
      const buyAlert = page.locator('main div[role="alert"]');
      await expect(buyAlert).toBeVisible();
      await expect(buyAlert).toContainText(/product unavailable/i);
      const retryPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/products/${fakeId}`) && res.request().method() === "GET"
      );
      await buyAlert.getByRole("button", { name: /retry/i }).click();
      expect((await retryPromise).status()).toBe(404);
      await buyAlert.locator('a[href="/library"]').click();
      await page.waitForURL(/\/library$/);

      // 6B. Invalid id on /products/:id -> 404 alert + Retry + Back to Library
      await page.goto(`/products/${fakeId}`);
      await waitForAllLoadingDone(page);
      const detailAlert = page.locator('main div[role="alert"]');
      await expect(detailAlert).toBeVisible();
      await expect(detailAlert).toContainText(/product unavailable/i);
      await detailAlert.locator('a[href="/library"]').click();
      await page.waitForURL(/\/library$/);

      // 6C. Invalid productId on /library/cart/:productId -> handled gracefully without crash
      await page.goto(`/library/cart/${fakeId}`);
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/your cart is empty/i)).toBeVisible();

      // 6D. Delete guard 422 when deleting a product referenced by an existing order
      if (!IS_PROD_SAFE) {
        const stamp = Date.now().toString().slice(-6);
        await loginViaUI(page, ACTORS.school1Admin);
        const apiHeaders = await readStoredApiHeaders(page);

        let refProdId = null;
        let refOrderId = null;
        let refUserId = null;

        try {
          const prod = await createProductViaApi(request, apiHeaders, {
            name: `E2E RefGuard ${stamp}`,
            price: 1000,
            qte: 10,
          });
          refProdId = prod.id;

          // Create a pending guest order referencing this product
          const guestRes = await request.post(`${API_URL}/guest-order`, {
            headers: apiHeaders,
            data: {
              firstname: "Guard",
              lastname: `Tester${stamp}`,
              address: "Campus Pickup",
              birthdate: "2000-01-01",
              birthplace: "Algiers",
              email: `e2e-guard-${stamp}@niro.test`,
              phone_numbers: "0558112233",
              gender: "male",
              products: [{ id: refProdId, qte: 1 }],
            },
          });
          expect(guestRes.status()).toBe(201);
          const guestJson = await guestRes.json();
          refOrderId = guestJson?.order?.id;
          refUserId = guestJson?.id;

          await page.goto("/library/products");
          await waitForAllLoadingDone(page);
          await page.locator("#library-products-search").fill(prod.name);
          await waitForAllLoadingDone(page);

          await page.locator(`[data-label="delete-product-${refProdId}"]`).click();
          await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
          await submitAndAwaitResponse(page, {
            button: page.locator('[data-label="niro-alert-confirm"]'),
            urlPattern: new RegExp(`/api/products/${refProdId}$`),
            method: "DELETE",
            expectedStatus: 422,
          });
          await expect(
            page.getByText(/cannot delete a product that is referenced by existing orders/i)
          ).toBeVisible();
        } finally {
          if (refOrderId) await cleanupOrder(request, apiHeaders, refOrderId);
          if (refUserId) await cleanupClient(request, apiHeaders, refUserId);
          if (refProdId) await cleanupProduct(request, apiHeaders, refProdId);
        }
      }

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
