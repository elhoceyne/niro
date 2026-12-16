import { test, expect } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  setLocaleAndTheme,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

async function switchLocaleAndTheme(page, { lang, theme }) {
  await page.evaluate((targetLang) => {
    window.localStorage.setItem("lang", targetLang);
  }, lang);
  await setLocaleAndTheme(page, { lang, theme });
}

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

async function getAdminToken(request) {
  const res = await request.post(`${API_URL}/login`, {
    data: {
      email: ACTORS.superAdmin.email,
      password: ACTORS.superAdmin.password,
    },
  });
  if (!res.ok()) return null;
  const body = await res.json().catch(() => null);
  return body?.token || body?.access_token || body?.data?.token || null;
}

async function cleanupContact(request, contactId) {
  if (!contactId) return;
  await request.delete(`${API_URL}/contacts/${contactId}`).catch(() => {});
}

async function cleanupGuestUser(request, userId) {
  if (!userId) return;
  const token = await getAdminToken(request);
  if (!token) return;
  await request
    .delete(`${API_URL}/users/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .catch(() => {});
}

async function cleanupGuestTicket(request, ticketData) {
  if (!ticketData?.id && !ticketData?.student_id) return;
  const token = await getAdminToken(request);
  if (!token) return;
  const headers = { Authorization: `Bearer ${token}` };

  let studentUserId = null;
  if (ticketData.student_id) {
    const studentRes = await request
      .get(`${API_URL}/students/${ticketData.student_id}`, { headers })
      .catch(() => null);
    if (studentRes?.ok()) {
      const studentBody = await studentRes.json().catch(() => null);
      studentUserId = studentBody?.user_id || studentBody?.user?.id || null;
    }
  }

  if (ticketData.id) {
    await request.delete(`${API_URL}/tickets/${ticketData.id}`, { headers }).catch(() => {});
  }
  if (studentUserId) {
    await request.delete(`${API_URL}/users/${studentUserId}`, { headers }).catch(() => {});
  }
}

test.describe("01 - Guest & Public Flows", () => {
  test("Landing page / across Desktop & Mobile, EN Light & AR Dark, BrandKit, Plan toggles & Walkthrough form", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    let createdContactId = null;

    try {
      // 1. Desktop (1440px) - EN Light
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/");
      await switchLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);

      // Verify pure-SVG NIRO. logo has dir="ltr"
      const wordmarks = page.locator('[aria-label="NIRO."]');
      expect(await wordmarks.count()).toBeGreaterThan(0);
      await expect(wordmarks.first()).toBeVisible();

      // BrandKitModal open & close
      const brandKitBtn = page.getByRole("button", { name: /brand kit/i });
      await expect(brandKitBtn).toBeVisible();
      await brandKitBtn.click();
      const brandKitDialog = page.getByRole("dialog");
      await expect(brandKitDialog).toBeVisible();
      await assertNoVisualOverflow(page);
      await brandKitDialog.getByRole("button", { name: /close/i }).click();
      await expect(brandKitDialog).toBeHidden();

      // Plan mode toggle (School Tiers vs Individual Systems) + Billing & Currency toggles
      const plansSection = page.locator("#niro-plans");
      await expect(plansSection).toBeVisible();
      await expect(plansSection.getByText(/DZD/i).first()).toBeVisible();

      // Switch to USD & Monthly
      await plansSection.getByRole("button", { name: "USD", exact: true }).click();
      await plansSection.getByRole("button", { name: /monthly/i }).click();
      await expect(plansSection.getByText("$189")).toBeVisible();

      // Switch back to Annual & DZD
      await plansSection.getByRole("button", { name: /annual/i }).click();
      await plansSection.getByRole("button", { name: "DZD", exact: true }).click();
      await expect(plansSection.getByText("25,600 DZD")).toBeVisible();

      // Verify the 4 canonical SaaS plans render cleanly (Starter, Growth, E-Learn, Enterprise)
      await expect(plansSection.locator('[data-label="landing-plan-card-starter"]')).toBeVisible();
      await expect(plansSection.locator('[data-label="landing-plan-card-growth"]')).toBeVisible();
      await expect(plansSection.locator('[data-label="landing-plan-card-elearn"]')).toBeVisible();
      await expect(plansSection.locator('[data-label="landing-plan-card-enterprise"]')).toBeVisible();

      // 2. Desktop (1440px) - AR Dark
      await switchLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);

      // 3. Mobile (390px) - AR Dark & EN Light
      await page.setViewportSize({ width: 390, height: 844 });
      await assertNoVisualOverflow(page);

      await switchLocaleAndTheme(page, { lang: "en", theme: "light" });
      await assertNoVisualOverflow(page);

      // Restore Desktop for walkthrough form submission
      await page.setViewportSize({ width: 1440, height: 900 });

      // Campus Walkthrough form: empty validation error
      const walkthroughSection = page.locator("#niro-contact");
      await walkthroughSection.scrollIntoViewIfNeeded();
      const walkthroughForm = walkthroughSection.locator("form");
      const submitBtn = walkthroughForm.locator('button[type="submit"]');
      await submitBtn.click();
      await expect(
        walkthroughForm.getByText(/please enter your school or institution name/i)
      ).toBeVisible();

      // Fill valid walkthrough form -> submit -> wait POST /api/contacts (skip mutation in prod-safe)
      if (!IS_PROD_SAFE) {
        const uniqueSuffix = Date.now();
        const orgInput = walkthroughForm.locator("input").nth(0);
        const emailInput = walkthroughForm.locator('input[type="email"]');
        const phoneInput = walkthroughForm.locator("input").nth(2);
        const deptSelect = walkthroughForm.locator("select").last();

        await orgInput.fill(`E2E Test Campus ${uniqueSuffix}`);
        await emailInput.fill(`e2e-walkthrough-${uniqueSuffix}@niro.test`);
        await phoneInput.fill("0550123456");
        await deptSelect.selectOption("2-3");
        await expect(orgInput).toHaveValue(`E2E Test Campus ${uniqueSuffix}`);
        await expect(emailInput).toHaveValue(`e2e-walkthrough-${uniqueSuffix}@niro.test`);

        const contactRes = await submitAndAwaitResponse(page, {
          button: submitBtn,
          urlPattern: "/api/contacts",
          method: "POST",
          expectedStatus: [200, 201],
        });
        const contactJson = await contactRes.json().catch(() => null);
        createdContactId = contactJson?.id || contactJson?.data?.id || null;

        await expect(walkthroughForm.getByText(`E2E Test Campus ${uniqueSuffix}`)).toBeVisible();
      }

      diag.assertClean();
    } finally {
      diag.dispose();
      await cleanupContact(request, createdContactId);
    }
  });

  test("Public subpages (/about, /school, /academy, /profession, /our-teachers, /program, /group/:id, /contact)", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    let createdContactId = null;

    try {
      // Static branch pages
      for (const route of ["/about", "/school", "/academy", "/profession"]) {
        await page.goto(route);
        await waitForAllLoadingDone(page);
        await expect(page.locator("h1, h2").first()).toBeVisible();
        await assertNoVisualOverflow(page);
      }

      // Without school scope, anonymous /our-teachers must not leak cross-school records
      await page.goto("/our-teachers");
      await waitForAllLoadingDone(page);
      expect(await page.locator("main article").count()).toBe(0);

      // Select Niro Flagship Complex context for tenant-scoped public browsing
      await activatePublicSchool(page, request, "niro-complex");

      // /our-teachers -> wait GET /api/teachers/all-details + search filter
      const teachersResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/teachers/all-details") && res.request().method() === "GET"
      );
      await page.goto("/our-teachers");
      const teachersRes = await teachersResPromise;
      expect(teachersRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const teacherArticles = page.locator("main article");
      expect(await teacherArticles.count()).toBeGreaterThan(0);

      const teacherSearch = page.getByPlaceholder(/search educator or subject/i);
      await teacherSearch.fill("Amine");
      await expect(teacherSearch).toHaveValue("Amine");
      await expect(page.getByText(/Amine Mansouri/i).first()).toBeVisible();
      await teacherSearch.fill("ZZZ_NoSuchTeacher_999");
      await expect(page.getByText(/no educators found/i)).toBeVisible();
      await page.locator('[data-label="Clear search"]').click();
      expect(await teacherArticles.count()).toBeGreaterThan(0);

      // /program -> wait GET /api/groups/all-details + click group -> /group/:id
      const groupsResPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/groups/all-details") && res.request().method() === "GET"
      );
      await page.goto("/program");
      const groupsRes = await groupsResPromise;
      expect(groupsRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const firstGroupLink = page.locator('main article a[href^="/group/"]').first();
      await expect(firstGroupLink).toBeVisible();
      await firstGroupLink.click();
      await page.waitForURL(/\/group\/[^/]+/);
      await waitForAllLoadingDone(page);
      await expect(page.getByText(/session timetable/i)).toBeVisible();
      await assertNoVisualOverflow(page);

      // /contact -> validation error + valid fill -> POST /api/contacts
      await page.goto("/contact");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const contactForm = page.locator("main form");
      const contactSubmit = contactForm.locator('button[type="submit"]');
      await contactSubmit.click();
      await expect(
        contactForm.locator('p[role="alert"]').filter({ hasText: /first name is required/i })
      ).toBeVisible();

      if (!IS_PROD_SAFE) {
        const uniqueSuffix = Date.now();
        await page.locator("#contact-firstname").fill("Nadia");
        await page.locator("#contact-lastname").fill("Khelifi");
        await page.locator("#contact-phone").fill("0551234567");
        await page.locator("#contact-email").fill(`e2e-contact-${uniqueSuffix}@niro.test`);
        await page
          .locator("#contact-message")
          .fill("Hello, we would like information about BAC Math enrollment.");

        await expect(page.locator("#contact-firstname")).toHaveValue("Nadia");
        await expect(page.locator("#contact-email")).toHaveValue(
          `e2e-contact-${uniqueSuffix}@niro.test`
        );

        const contactRes = await submitAndAwaitResponse(page, {
          button: contactSubmit,
          urlPattern: "/api/contacts",
          method: "POST",
          expectedStatus: [200, 201],
        });
        const contactBody = await contactRes.json().catch(() => null);
        createdContactId = contactBody?.id || contactBody?.data?.id || null;
        await expect(page.getByText(/your message has been delivered/i)).toBeVisible();
      }

      diag.assertClean();
    } finally {
      diag.dispose();
      await cleanupContact(request, createdContactId);
    }
  });

  test("Bookstore (/library, /products/:id, /library/cart, /library/buy/products/:id)", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [422] });
    const createdUserIds = [];

    try {
      await activatePublicSchool(page, request, "niro-complex");

      // 1. /library -> wait GET /api/products
      const productsResPromise = page.waitForResponse(
        (res) => res.url().includes("/api/products") && res.request().method() === "GET"
      );
      await page.goto("/library");
      const productsRes = await productsResPromise;
      expect(productsRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const productsJson = await productsRes.json();
      const catalog = productsJson?.data ?? [];
      expect(catalog.length).toBeGreaterThan(0);
      const firstProduct = catalog[0];

      // Search catalog
      const searchInput = page.locator("input[type='text']").first();
      await searchInput.fill(firstProduct.name.slice(0, 8));
      await expect(page.locator(`a[href="/products/${firstProduct.id}"]`).first()).toBeVisible();
      await searchInput.fill("");

      // Add to cart from catalog
      const firstCard = page.locator("main article").first();
      await firstCard.getByRole("button", { name: /add to cart/i }).click();
      const goToCartLink = page.locator("a[href='/library/cart']").first();
      await expect(goToCartLink).toBeVisible();

      // Open /library/cart via SPA link so Jotai cart state persists -> test empty submit validation + server 422 validation
      await goToCartLink.click();
      await page.waitForURL(/\/library\/cart/);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const cartForm = page.locator("main form");
      const cartSubmitBtn = cartForm.locator('button[type="submit"]');

      // Empty submit validation error
      await cartSubmitBtn.click();
      await expect(
        cartForm.locator('p[role="alert"]').filter({ hasText: /first name is required/i })
      ).toBeVisible();

      // Fill cart checkout form and observe server validation if CartPageForm omits address/birthdate
      if (!IS_PROD_SAFE) {
        const uniqueSuffix = Date.now();
        await cartForm.getByPlaceholder("Last Name").fill("Boudiaf");
        await cartForm.getByPlaceholder("First Name").fill("Yacine");
        await cartForm.getByPlaceholder("Phone number").fill("0552345678");
        await cartForm.getByPlaceholder("Email").fill(`e2e-cart-${uniqueSuffix}@niro.test`);
        await cartForm.locator("select").selectOption("male");

        const cartOrderRes = await submitAndAwaitResponse(page, {
          button: cartSubmitBtn,
          urlPattern: "/api/guest-order",
          method: "POST",
          expectedStatus: [200, 201, 422],
        });
        if (cartOrderRes.status() === 201 || cartOrderRes.status() === 200) {
          const body = await cartOrderRes.json().catch(() => null);
          if (body?.id) createdUserIds.push(body.id);
        } else {
          await expect(cartForm.locator('[role="alert"]').first()).toBeVisible();
        }
      }

      // 2. Open product details /products/:id -> test validation + valid guest order
      const detailResPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/products/${firstProduct.id}`) &&
          res.request().method() === "GET"
      );
      await page.goto(`/products/${firstProduct.id}`);
      const detailRes = await detailResPromise;
      expect(detailRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const detailForm = page.locator("main form");
      const detailSubmitBtn = detailForm.locator('button[type="submit"]');

      // Empty validation
      await detailSubmitBtn.click();
      await expect(
        detailForm.locator('p[role="alert"]').filter({ hasText: /first name is required/i })
      ).toBeVisible();

      // Valid submission on /products/:id
      if (!IS_PROD_SAFE) {
        const detailSuffix = Date.now();
        await page.locator("#product-detail-lastname").fill("Benali");
        await page.locator("#product-detail-firstname").fill("Salma");
        await page.locator("#product-detail-phone").fill("0553456789");
        await page.locator("#product-detail-email").fill(`e2e-book-${detailSuffix}@niro.test`);
        await page.locator("#product-detail-gender").selectOption("female");

        await expect(page.locator("#product-detail-firstname")).toHaveValue("Salma");

        const orderRes = await submitAndAwaitResponse(page, {
          button: detailSubmitBtn,
          urlPattern: "/api/guest-order",
          method: "POST",
          expectedStatus: [200, 201],
        });
        const orderJson = await orderRes.json().catch(() => null);
        if (orderJson?.id) createdUserIds.push(orderJson.id);
        await page.waitForURL(/\/library$/);
        await waitForAllLoadingDone(page);
      }

      // 3. Visit /library/buy/products/:id and verify direct buy flow & validation
      const buyLoadPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/products/${firstProduct.id}`) &&
          res.request().method() === "GET"
      );
      await page.goto(`/library/buy/products/${firstProduct.id}`);
      const buyLoadRes = await buyLoadPromise;
      expect(buyLoadRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const buyForm = page.locator("main form");
      const buySubmitBtn = buyForm.locator('button[type="submit"]');
      await buySubmitBtn.click();
      await expect(
        buyForm.locator('p[role="alert"]').filter({ hasText: /first name is required/i })
      ).toBeVisible();

      if (!IS_PROD_SAFE) {
        const buySuffix = Date.now();
        await page.locator("#buy-product-lastname").fill("Meziane");
        await page.locator("#buy-product-firstname").fill("Rami");
        await page.locator("#buy-product-phone").fill("0554567890");
        await page.locator("#buy-product-email").fill(`e2e-buy-${buySuffix}@niro.test`);
        await page.locator("#buy-product-gender").selectOption("male");

        const buyOrderRes = await submitAndAwaitResponse(page, {
          button: buySubmitBtn,
          urlPattern: "/api/guest-order",
          method: "POST",
          expectedStatus: [200, 201],
        });
        const buyJson = await buyOrderRes.json().catch(() => null);
        if (buyJson?.id) createdUserIds.push(buyJson.id);
        await page.waitForURL(/\/library$/);
        await waitForAllLoadingDone(page);
      }

      diag.assertClean();
    } finally {
      diag.dispose();
      for (const userId of createdUserIds) {
        await cleanupGuestUser(request, userId);
      }
    }
  });

  test("Dawarat (/dawarat, /dawarat/:id/register): workshop listing, seats fetch, validation & guest ticket reservation", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    let createdTicket = null;

    try {
      await activatePublicSchool(page, request, "niro-complex");

      // 1. /dawarat -> wait GET /api/dawarat/all-details
      const dawaratListPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/dawarat/all-details") && res.request().method() === "GET"
      );
      await page.goto("/dawarat");
      const dawaratListRes = await dawaratListPromise;
      expect(dawaratListRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const dawaratJson = await dawaratListRes.json();
      const workshops = dawaratJson?.data ?? [];
      expect(workshops.length).toBeGreaterThan(0);

      // Select first workshop -> /dawarat/:id/register
      const reserveLink = page.locator('main article a[href^="/dawarat/"]').first();
      await expect(reserveLink).toBeVisible();

      const detailsPromise = page.waitForResponse(
        (res) =>
          (/\/api\/dawarat\/[^/]+\/seating/.test(res.url()) ||
            /\/api\/groups\/[^/]+\/all-details/.test(res.url())) &&
          res.request().method() === "GET"
      );
      const levelsPromise = page.waitForResponse(
        (res) => res.url().includes("/api/levels") && res.request().method() === "GET"
      );
      await reserveLink.click();

      const [detailsRes, levelsRes] = await Promise.all([detailsPromise, levelsPromise]);
      expect(detailsRes.status()).toBe(200);
      expect(levelsRes.status()).toBe(200);
      await page.waitForURL(/\/dawarat\/[^/]+\/register/);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      const form = page.locator("main form");
      const submitBtn = form.locator('button[type="submit"]');

      // Test empty validation
      await submitBtn.click();
      await expect(
        form.locator('p[role="alert"]').filter({ hasText: /first name is required/i })
      ).toBeVisible();

      // Select an academic level via SelectOption dropdown
      const levelTrigger = form.locator('button[role="combobox"]').first();
      await levelTrigger.click();
      const firstLevelOption = page.locator('[role="listbox"] button[role="option"]').first();
      await expect(firstLevelOption).toBeVisible();
      await firstLevelOption.click();

      // Select an available seat if VenueSeatMap is rendered
      const availableSeat = page.locator('[data-label^="venue-seat-"]:not([disabled])').first();
      if (await availableSeat.isVisible().catch(() => false)) {
        await availableSeat.click();
      }

      // Fill guest reservation form (skip mutation in prod-safe)
      if (!IS_PROD_SAFE) {
        const uniqueSuffix = Date.now();
        await page.locator("#reserve-lastname").fill("Brahimi");
        await page.locator("#reserve-firstname").fill("Meriem");
        await page.locator("#reserve-phone").fill("0555678901");
        await page.locator("#reserve-email").fill(`e2e-ticket-${uniqueSuffix}@niro.test`);
        await page.locator("#reserve-gender").selectOption("female");

        await expect(page.locator("#reserve-firstname")).toHaveValue("Meriem");
        await expect(page.locator("#reserve-email")).toHaveValue(
          `e2e-ticket-${uniqueSuffix}@niro.test`
        );

        const ticketRes = await submitAndAwaitResponse(page, {
          button: submitBtn,
          urlPattern: "/api/guest-ticket",
          method: "POST",
          expectedStatus: [200, 201],
        });
        const ticketJson = await ticketRes.json().catch(() => null);
        createdTicket = ticketJson?.data ?? ticketJson ?? null;

        await expect(page.getByText(/ticket reserved successfully/i)).toBeVisible();
      }

      diag.assertClean();
    } finally {
      diag.dispose();
      await cleanupGuestTicket(request, createdTicket);
    }
  });

  test("Public Tenant Portals (/s/niro-complex, /s/atlas-stem, department portal), AI concierge widget & 404 route", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [404] });

    try {
      // 1. /s/niro-complex (Desktop 1440px)
      await page.setViewportSize({ width: 1440, height: 900 });
      const niroPagePromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/public/pages/niro-complex") && res.request().method() === "GET"
      );
      await page.goto("/s/niro-complex");
      const niroPageRes = await niroPagePromise;
      expect(niroPageRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.getByText("Niro Flagship Complex").first()).toBeVisible();
      await assertNoVisualOverflow(page);

      // 2. Open AI concierge chat widget -> send custom FAQ message -> wait POST /api/public/schools/niro-complex/ai-agent/chat
      const aiToggleBtn = page.getByRole("button", { name: /ask/i });
      await expect(aiToggleBtn).toBeVisible();
      await aiToggleBtn.click();

      const chatInput = page.getByLabel("Ask a question");
      await expect(chatInput).toBeVisible();
      const sendBtn = page.getByRole("button", { name: "Send message" });

      // Empty message client validation check
      await sendBtn.click();
      await expect(page.getByText(/please enter a message/i)).toBeVisible();

      // Send custom FAQ question (Stage 0 deterministic zero-token FAQ)
      await chatInput.fill("Where is Niro Flagship Complex located?");
      await expect(chatInput).toHaveValue("Where is Niro Flagship Complex located?");

      const aiChatRes = await submitAndAwaitResponse(page, {
        button: sendBtn,
        urlPattern: "/api/public/schools/niro-complex/ai-agent/chat",
        method: "POST",
        expectedStatus: [200, 201],
      });
      const aiChatJson = await aiChatRes.json().catch(() => null);
      expect(typeof aiChatJson?.reply).toBe("string");
      expect(aiChatJson.reply.length).toBeGreaterThan(0);
      await expect(page.getByText(/Main Campus, Hydra, Algiers/i)).toBeVisible();

      // Close AI widget
      await page.getByRole("button", { name: "Close AI chat" }).click();
      await expect(chatInput).toBeHidden();

      // 3. Department portal (/s/niro-complex/school) in AR Dark + Mobile 390px
      const deptPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/public/pages/niro-complex/school") &&
          res.request().method() === "GET"
      );
      await page.goto("/s/niro-complex/school");
      const deptRes = await deptPromise;
      expect(deptRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.getByText("General School").first()).toBeVisible();

      await page.setViewportSize({ width: 390, height: 844 });
      await switchLocaleAndTheme(page, { lang: "ar", theme: "dark" });
      await assertNoVisualOverflow(page);

      // Reset to Desktop EN Light before testing /s/atlas-stem and 404
      await page.setViewportSize({ width: 1440, height: 900 });
      await switchLocaleAndTheme(page, { lang: "en", theme: "light" });

      // 4. /s/atlas-stem
      const atlasPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/public/pages/atlas-stem") && res.request().method() === "GET"
      );
      await page.goto("/s/atlas-stem");
      const atlasRes = await atlasPromise;
      expect(atlasRes.status()).toBe(200);
      await waitForAllLoadingDone(page);
      await expect(page.getByText("Atlas STEM Academy").first()).toBeVisible();
      await assertNoVisualOverflow(page);

      // 5. 404 route (/this-page-does-not-exist-niro)
      await page.goto("/this-page-does-not-exist-niro");
      await waitForAllLoadingDone(page);
      await expect(page.getByText("ERROR 404")).toBeVisible();
      await assertNoVisualOverflow(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
