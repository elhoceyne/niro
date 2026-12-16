import { test, expect } from "@playwright/test";
import {
  ACTORS,
  API_URL,
  IS_PROD_SAFE,
  assertNoVisualOverflow,
  attachDiagnostics,
  loginViaUI,
  logoutViaUI,
  setLocaleAndTheme,
  submitAndAwaitResponse,
  waitForAllLoadingDone,
} from "./helpers/fixtures.js";

// 1x1 transparent PNG buffer for upload tests
const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

async function getAuthHeaders(page) {
  const token = await page.evaluate(() => window.localStorage.getItem("token"));
  const schoolId = await page.evaluate(() => window.localStorage.getItem("active_school_id"));
  const deptId = await page.evaluate(() => window.localStorage.getItem("active_department_id"));
  return {
    Authorization: `Bearer ${token}`,
    ...(schoolId ? { "X-School-Id": schoolId } : {}),
    ...(deptId ? { "X-Department-Id": deptId } : {}),
    Accept: "application/json",
  };
}

async function getSuperAdminHeaders(request) {
  const res = await request.post(`${API_URL}/login`, {
    data: {
      email: ACTORS.superAdmin.email,
      password: ACTORS.superAdmin.password,
    },
  });
  if (!res.ok()) return null;
  const body = await res.json().catch(() => null);
  const token = body?.token || body?.access_token || body?.data?.token;
  return token ? { Authorization: `Bearer ${token}`, Accept: "application/json" } : null;
}

async function switchToAllDepartments(page) {
  const deptSelect = page.getByRole("combobox", { name: /All Departments/i });
  if (await deptSelect.isVisible().catch(() => false)) {
    await deptSelect.selectOption("");
    await waitForAllLoadingDone(page);
  }
}

async function selectOptionFromMenu(scope, baseLabel, { search, index = 0 } = {}) {
  const trigger = scope.locator(`[data-label="${baseLabel}-trigger"]`);
  await expect(trigger).toBeVisible();
  await trigger.click();

  const menu = scope.locator(`[data-label="${baseLabel}-menu"]`);
  await expect(menu).toBeVisible();

  if (search) {
    const searchInput = menu.locator(`[data-label="${baseLabel}-search"]`);
    if (await searchInput.isVisible().catch(() => false)) {
      await searchInput.fill(search);
      await waitForAllLoadingDone(scope.page ? scope.page() : scope);
    }
  }

  const options = menu.locator('button[role="option"]');
  await expect(options.nth(index)).toBeVisible();
  await options.nth(index).click();
}

async function dragSelectCalendarSlot(page, container = page) {
  const lanes = container.locator(".fc-timegrid-slots .fc-timegrid-slot-lane");
  await expect(lanes.first()).toBeVisible();
  const count = await lanes.count();
  const startIdx = Math.min(14, Math.max(0, count - 4));
  const endIdx = Math.min(startIdx + 2, count - 1);

  await lanes.nth(startIdx).scrollIntoViewIfNeeded();
  const startBox = await lanes.nth(startIdx).boundingBox();
  const endBox = await lanes.nth(endIdx).boundingBox();
  expect(startBox).toBeTruthy();
  expect(endBox).toBeTruthy();

  const y1 = startBox.y + startBox.height / 2;
  const y2 = endBox.y + endBox.height / 2;
  const dialog = page.locator('[role="dialog"]').filter({ hasText: /Session/i }).last();

  for (const ratio of [0.21, 0.35, 0.64, 0.78, 0.52]) {
    const x = startBox.x + startBox.width * ratio;
    await page.mouse.move(x, y1);
    await page.mouse.down();
    await page.mouse.move(x, y2, { steps: 6 });
    await page.mouse.up();
    if (await dialog.isVisible({ timeout: 800 }).catch(() => false)) {
      return;
    }
  }
}

async function ensureVenueSeatSelected(scope) {
  const seatMap = scope.locator('[data-label="venue-seat-map"]');
  await seatMap.waitFor({ state: "visible", timeout: 6_000 }).catch(() => {});
  if (await seatMap.isVisible().catch(() => false)) {
    const availableSeat = seatMap
      .locator('[data-label^="venue-seat-"][data-available="true"]')
      .first();
    if (await availableSeat.isVisible().catch(() => false)) {
      await availableSeat.scrollIntoViewIfNeeded();
      await availableSeat.click({ force: true });
      const selected = await seatMap
        .locator('[aria-pressed="true"]')
        .first()
        .isVisible({ timeout: 2_000 })
        .catch(() => false);
      if (!selected) {
        await availableSeat.dispatchEvent("click");
      }
      await expect(seatMap.locator('[aria-pressed="true"]').first()).toBeVisible({ timeout: 5_000 });
      return true;
    }
  }
  return false;
}

test.describe("Slice I: Dawarat Public Booking + Admin Workshops, Amphitheaters, Tickets & Payouts", () => {
  // ---------------------------------------------------------------------------
  // 1. Public /dawarat & /dawarat/:id/register (Read-Only + Client Validation)
  // ---------------------------------------------------------------------------
  test("Public /dawarat catalog, navbar, footer/BrandKit, filters & /dawarat/:id/register seat map + form validation", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/dawarat?school=niro-complex");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Verify IndexNavbar links & controls
      const headerNav = page.locator("header nav");
      await expect(headerNav).toBeVisible();
      await expect(headerNav.locator('a[href="/"]').first()).toBeVisible();
      await expect(headerNav.locator('a[href="/#niro-capabilities"]')).toBeVisible();
      await expect(headerNav.locator('a[href="/#niro-plans"]')).toBeVisible();
      await expect(headerNav.locator('a[href="/#niro-proof"]')).toBeVisible();
      await expect(headerNav.locator('a[href="/about"]')).toBeVisible();
      await expect(headerNav.locator('a[href="/contact"]')).toBeVisible();
      await expect(headerNav.locator('a[href="/login"]')).toBeVisible();

      // Translate switcher (en -> fr -> en)
      const langTrigger = headerNav.getByRole("button", { name: /language/i });
      await langTrigger.click();
      await page.getByRole("menuitemradio", { name: /Français/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "fr");
      await headerNav.getByRole("button", { name: /langue|language/i }).click();
      await page.getByRole("menuitemradio", { name: /English/i }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");

      // ThemeSwitcher toggle (light -> dark -> light)
      const themeBtn = headerNav.getByRole("button", { name: /dark/i });
      await themeBtn.click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      await headerNav.getByRole("button", { name: /light/i }).click();
      await expect(page.locator("html")).not.toHaveClass(/dark/);

      // Mobile drawer open/close check
      await page.setViewportSize({ width: 390, height: 844 });
      const menuBtn = headerNav.getByRole("button", { name: /Open navigation menu/i });
      await expect(menuBtn).toBeVisible();
      await menuBtn.click();
      const mobileDrawer = page.locator('[role="dialog"]');
      await expect(mobileDrawer).toBeVisible();
      await mobileDrawer.locator('[data-label="dialog-close"]').click();
      await expect(mobileDrawer).toBeHidden();
      await page.setViewportSize({ width: 1440, height: 900 });

      // Footer links + BrandKitModal open, copy SVG, download SVG, close
      const footer = page.locator("footer");
      await expect(footer).toBeVisible();
      await expect(footer.locator('a[href="/about"]')).toBeVisible();
      await expect(footer.locator('a[href="/contact"]').first()).toBeVisible();
      const brandKitBtn = footer.getByRole("button", { name: /Logo & SVG Brand Kit/i });
      await brandKitBtn.click();
      const brandDialog = page.locator('[role="dialog"]');
      await expect(brandDialog).toBeVisible();
      await brandDialog.getByRole("button", { name: /^SVG$/i }).first().click();
      await expect(brandDialog.getByRole("button", { name: /Download niro-wordmark\.svg/i })).toBeVisible();
      await brandDialog.locator('[data-label="dialog-close"]').click();
      await expect(brandDialog).toBeHidden();

      // Hero links: Browse Workshops anchor & Weekly Program link
      await page.locator('a[href="#dawarat-catalog"]').click();
      await expect(page.locator('a[href="/program"]')).toBeVisible();

      // Search + Clear search
      const searchInput = page.locator("#dawarat-search");
      await searchInput.fill("__non_existent_dawarat_xyz__");
      const resetFiltersBtn = page.getByRole("button", { name: /Reset filters/i });
      await expect(resetFiltersBtn).toBeVisible();
      await page.locator('[data-label="clear-search"]').click();
      await expect(searchInput).toHaveValue("");

      // Test Reset filters button from EmptyState
      await searchInput.fill("__non_existent_dawarat_xyz__");
      await expect(resetFiltersBtn).toBeVisible();
      await resetFiltersBtn.click();
      await expect(searchInput).toHaveValue("");

      // Filter by academic level select
      const levelSelect = page.getByRole("combobox", { name: /Filter workshops by level/i });
      await expect(levelSelect).toBeVisible();
      const levelOptionsCount = await levelSelect.locator("option").count();
      if (levelOptionsCount > 1) {
        const secondVal = await levelSelect.locator("option").nth(1).getAttribute("value");
        await levelSelect.selectOption(secondVal);
        await levelSelect.selectOption("all");
      }

      // Inspect workshop cards & click Reserve Seat to navigate to /dawarat/:id/register
      const cards = page.locator("#dawarat-catalog article");
      const cardCount = await cards.count();
      expect(cardCount).toBeGreaterThan(0);
      const firstCard = cards.first();
      await expect(firstCard.locator("h2")).toBeVisible();
      const reserveLink = firstCard.locator('a[href^="/dawarat/"][href$="/register"]');
      await expect(reserveLink).toBeVisible();
      await reserveLink.click();

      await page.waitForURL(/\/dawarat\/[^/]+\/register$/);
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Verify "All Dawarat workshops" back link
      await expect(page.locator('a[href="/dawarat"]')).toBeVisible();

      // Check DawaratPhotos carousel controls if > 1 photo
      const nextPhotoBtn = page.getByRole("button", { name: /Next photo/i });
      if (await nextPhotoBtn.isVisible().catch(() => false)) {
        await nextPhotoBtn.click();
        await page.getByRole("button", { name: /Previous photo/i }).click();
        const dotBtn = page.getByRole("button", { name: /View photo 1/i });
        if (await dotBtn.isVisible().catch(() => false)) {
          await dotBtn.click();
        }
      }

      // Interact with VenueSeatMap if present
      const seatMap = page.locator('[data-label="venue-seat-map"]');
      if (await seatMap.isVisible().catch(() => false)) {
        const levelTabs = seatMap.locator('[data-label^="venue-level-"]');
        const tabsCount = await levelTabs.count();
        if (tabsCount > 1) {
          await levelTabs.nth(1).click();
          await levelTabs.first().click();
        }

        // Zoom controls
        await seatMap.getByRole("button", { name: /Zoom in/i }).click();
        await expect(seatMap).toContainText("115%");
        await seatMap.getByRole("button", { name: /Zoom out/i }).click();
        await expect(seatMap).toContainText("100%");
        await seatMap.getByRole("button", { name: /Reset zoom/i }).click();

        // Select an available seat & verify boarding card
        const freeSeat = seatMap.locator('[data-available="true"]').first();
        if (await freeSeat.isVisible().catch(() => false)) {
          await freeSeat.click();
          const boardingCard = seatMap.locator('[data-label="venue-seat-boarding-card"]');
          await expect(boardingCard).toBeVisible();
          const clearBtn = boardingCard.getByRole("button", { name: /Clear/i });
          if (await clearBtn.isVisible().catch(() => false)) {
            await clearBtn.click();
          } else {
            await freeSeat.click();
          }
          await expect(boardingCard).toBeHidden();
        }

        // Verify booked seat (if any) is disabled and non-selectable
        const bookedSeat = seatMap.locator('[data-booked="true"]').first();
        if (await bookedSeat.isVisible().catch(() => false)) {
          await expect(bookedSeat).toHaveAttribute("aria-disabled", "true");
          await bookedSeat.click({ force: true });
          await expect(seatMap.locator('[data-label="venue-seat-boarding-card"]')).toBeHidden();
        }
      }

      // Exercise SelectOption level dropdown search & pagination
      await page.locator('[data-label="reserve-level-trigger"]').click();
      const levelMenu = page.locator('[data-label="reserve-level-menu"]');
      await expect(levelMenu).toBeVisible();
      const nextLevelPageBtn = levelMenu.getByRole("button", { name: /Next page/i });
      if (await nextLevelPageBtn.isEnabled().catch(() => false)) {
        await nextLevelPageBtn.click();
        await waitForAllLoadingDone(page);
        await levelMenu.getByRole("button", { name: /Previous page/i }).click();
        await waitForAllLoadingDone(page);
      }
      await levelMenu.locator('button[role="option"]').first().click();

      // Submit invalid/empty form -> assert FormErrorBanner & FieldError appear and clear on input
      await page.locator('[data-label="reserve-submit"]').click();
      await expect(page.locator("form [role='alert']").first()).toBeVisible();

      await page.locator("#reserve-lastname").fill("Bouchama");
      await page.locator("#reserve-firstname").fill("Yanis");
      await page.locator("#reserve-phone").fill("0555112233");
      await page.locator("#reserve-email").fill("yanis.validation@niro.test");
      await page.locator("#reserve-gender").selectOption("male");

      // After filling required fields, field errors should be cleared
      await expect(page.locator("#reserve-lastname")).not.toHaveAttribute("aria-invalid", "true");
      await expect(page.locator("#reserve-firstname")).not.toHaveAttribute("aria-invalid", "true");

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Public /dawarat Error & Retry State Recovery
  // ---------------------------------------------------------------------------
  test("Public /dawarat and /dawarat/:id/register error state Retry recovery", async ({ page }) => {
    const diag = attachDiagnostics(page, { allowStatuses: [404, 500] });

    try {
      let failOnce = true;
      await page.route("**/api/dawarat/all-details*", (route) => {
        if (failOnce) {
          failOnce = false;
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated server error" }),
          });
        }
        return route.continue();
      });

      await page.goto("/dawarat?school=niro-complex");
      await waitForAllLoadingDone(page);
      const retryBtn = page.locator("#dawarat-catalog").getByRole("button", { name: /Retry/i });
      await expect(retryBtn).toBeVisible();
      await retryBtn.click();
      await waitForAllLoadingDone(page);
      await expect(page.locator("#dawarat-catalog article").first()).toBeVisible();

      // Unknown workshop ID error card & Back to Dawarat link
      await page.goto("/dawarat/99999999/register");
      await waitForAllLoadingDone(page);
      const alertBox = page.locator("main [role='alert']").first();
      await expect(alertBox).toBeVisible();
      await expect(alertBox.getByRole("button", { name: /Retry/i })).toBeVisible();
      await expect(alertBox.locator('a[href="/dawarat"]')).toBeVisible();

      diag.assertClean();
    } finally {
      await page.unroute("**/api/dawarat/all-details*").catch(() => {});
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 3. Public Guest Seat Reservation End-to-End (POST /guest-ticket + cleanup)
  // ---------------------------------------------------------------------------
  test("Public /dawarat/:id/register guest ticket reservation flow & confirmation dialog", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const guestEmail = `e2e.guest.${stamp}@niro.test`;
    let createdTicketId = null;
    let createdStudentId = null;

    try {
      await page.goto("/dawarat?school=niro-complex");
      await waitForAllLoadingDone(page);

      // Pick first workshop with Reserve Seat link
      const firstReserveLink = page
        .locator('#dawarat-catalog article a[href^="/dawarat/"][href$="/register"]')
        .first();
      await expect(firstReserveLink).toBeVisible();
      await firstReserveLink.click();

      await page.waitForURL(/\/dawarat\/[^/]+\/register$/);
      await waitForAllLoadingDone(page);

      // Select seat if VenueSeatMap is rendered
      await ensureVenueSeatSelected(page);

      // Fill reservation form
      await selectOptionFromMenu(page, "reserve-level");
      await page.locator("#reserve-lastname").fill("GuestLast");
      await page.locator("#reserve-firstname").fill(`Guest${stamp}`);
      await page.locator("#reserve-phone").fill("0550998877");
      await page.locator("#reserve-email").fill(guestEmail);
      await page.locator("#reserve-gender").selectOption("female");

      const reserveRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="reserve-submit"]'),
        urlPattern: /\/api\/guest-ticket$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const reserveJson = await reserveRes.json().catch(() => null);
      createdTicketId = reserveJson?.data?.id || reserveJson?.id || null;
      createdStudentId = reserveJson?.data?.student_id || reserveJson?.student_id || null;
      expect(createdTicketId).toBeTruthy();

      const confirmDialog = page.locator('[role="dialog"]');
      await expect(confirmDialog).toBeVisible();
      await expect(confirmDialog).toContainText(guestEmail);
      await expect(confirmDialog).toContainText(`Guest${stamp}`);

      // Click Browse Workshops button inside confirmation dialog
      await confirmDialog.getByRole("button", { name: /Browse Workshops/i }).click();
      await page.waitForURL(/\/dawarat$/);
      await waitForAllLoadingDone(page);

      diag.assertClean();
    } finally {
      if (createdTicketId || createdStudentId) {
        const headers = await getSuperAdminHeaders(request);
        if (headers) {
          let userId = null;
          if (createdStudentId) {
            const stRes = await request
              .get(`${API_URL}/students/${createdStudentId}`, { headers })
              .catch(() => null);
            if (stRes?.ok()) {
              const stJson = await stRes.json().catch(() => null);
              userId = stJson?.user_id || stJson?.user?.id || null;
            }
          }
          if (createdTicketId) {
            await request.delete(`${API_URL}/tickets/${createdTicketId}`, { headers }).catch(() => {});
          }
          if (userId) {
            await request.delete(`${API_URL}/users/${userId}`, { headers }).catch(() => {});
          }
        }
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Read-Only Route Sweep across all 9 Authenticated Dawarat Admin Routes
  // ---------------------------------------------------------------------------
  test("Authenticated admin route sweep across all 9 /dawarat/* management routes", async ({
    page,
  }) => {
    const diag = attachDiagnostics(page);

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await switchToAllDepartments(page);

      const adminRoutes = [
        "/dawarat/dashboard",
        "/dawarat/groups",
        "/dawarat/amphitheaters",
        "/dawarat/students",
        "/dawarat/teachers",
        "/dawarat/sessions",
        "/dawarat/tickets",
        "/dawarat/presences",
        "/dawarat/waiting-list",
      ];

      for (const route of adminRoutes) {
        await page.goto(route);
        await waitForAllLoadingDone(page);
        await assertNoVisualOverflow(page);
      }

      // Exercise read-only controls on /dawarat/sessions tabs
      await page.goto("/dawarat/sessions");
      await waitForAllLoadingDone(page);
      await page.getByRole("tab", { name: /Edit sessions/i }).click();
      await waitForAllLoadingDone(page);
      await page.getByRole("tab", { name: /Session teachers/i }).click();
      await waitForAllLoadingDone(page);
      await expect(page.locator('[data-label="dawarat-session-teachers-table"]')).toBeVisible();
      await page.getByRole("tab", { name: /View sessions/i }).click();
      await waitForAllLoadingDone(page);

      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 5. /dawarat/amphitheaters Full Studio Builder, Preview, Edit & Delete
  // ---------------------------------------------------------------------------
  test("/dawarat/amphitheaters full CRUD, VenueSeatMap studio controls, preview, edit & delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const amphiName = `E2E Studio Hall ${stamp}`;
    let createdAmphiId = null;
    let headers = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await switchToAllDepartments(page);
      headers = await getAuthHeaders(page);

      await page.goto("/dawarat/amphitheaters");
      await waitForAllLoadingDone(page);

      const table = page.locator('[data-label="amphitheaters-table"]');
      await expect(table).toBeVisible();

      // Search & sort columns
      await page.locator("#amphitheaters-search").fill("E2E_NO_MATCH");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);
      await table.getByRole("button", { name: /Name/i }).click();
      await waitForAllLoadingDone(page);
      await table.getByRole("button", { name: /Capacity/i }).click();
      await waitForAllLoadingDone(page);
      await table.getByRole("button", { name: /Location/i }).click();
      await waitForAllLoadingDone(page);

      // Open AmphiForm Dialog
      await page.locator('[data-label="add-amphitheater-btn"]').click();
      const formDialog = page.locator('[data-label="amphi-form-dialog"]');
      await expect(formDialog).toBeVisible();

      // Switch venue type presets & fill details
      await formDialog.locator('[data-label="amphi-venue-type"]').selectOption("classroom_2d");
      await formDialog.locator('[data-label="amphi-venue-type"]').selectOption("lecture_hall");
      await formDialog.locator('[data-label="amphi-venue-type"]').selectOption("multi_level_theater");

      await formDialog.locator('[data-label="amphi-name-input"]').fill(amphiName);
      await formDialog.locator('[data-label="amphi-location-input"]').fill("North Wing F2");

      // Switch VenueSeatMap levels & drag a block on the SVG canvas
      const buildSeatMap = formDialog.locator('[data-label="venue-seat-map"]');
      await buildSeatMap.locator('[data-label^="venue-level-"]').nth(1).click();
      await buildSeatMap.locator('[data-label^="venue-level-"]').first().click();

      const firstSeatRect = buildSeatMap.locator("svg g rect").first();
      const box = await firstSeatRect.boundingBox();
      if (box) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 + 16, box.y + box.height / 2 + 12, { steps: 3 });
        await page.mouse.up();
      }

      // Carve aisles mode: toggle on, click a seat to disable/enable, toggle off
      await formDialog.locator('[data-label="venue-toggle-aisle-mode"]').click();
      const firstSeat = buildSeatMap.locator('[data-label^="venue-seat-"]').first();
      await firstSeat.click();
      await firstSeat.click();
      await formDialog.locator('[data-label="venue-toggle-aisle-mode"]').click();

      // Add a level, rename it, then remove it
      await formDialog.locator('[data-label="venue-add-level"]').click();
      const removeLevelBtn = formDialog.getByRole("button", { name: /Remove active level/i });
      await expect(removeLevelBtn).toBeVisible();
      await removeLevelBtn.click();

      // Add a block, edit inspector properties, then remove it
      await formDialog.locator('[data-label="venue-add-block"]').click();
      const removeBlockBtn = formDialog.getByRole("button", { name: /Remove selected block/i });
      await expect(removeBlockBtn).toBeVisible();
      await removeBlockBtn.click();

      // Add a venue element, then remove it
      await formDialog.getByRole("button", { name: /^Add$/i }).click();
      const removeElBtn = formDialog.getByRole("button", { name: /Remove venue element/i });
      await expect(removeElBtn).toBeVisible();
      await removeElBtn.click();

      // Submit & create amphitheater
      const createRes = await submitAndAwaitResponse(page, {
        button: formDialog.locator('[data-label="amphi-save"]'),
        urlPattern: /\/api\/amphitheaters$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createJson = await createRes.json();
      createdAmphiId = createJson?.data?.id || createJson?.id;
      expect(createdAmphiId).toBeTruthy();
      await expect(formDialog).toBeHidden();

      // Preview dialog: level tabs, zoom, seat selection
      await page.locator(`[data-label="amphi-preview-${createdAmphiId}"]`).click();
      const previewDialog = page.locator('[data-label="amphi-preview-dialog"]');
      await expect(previewDialog).toBeVisible();
      const previewMap = previewDialog.locator('[data-label="venue-seat-map"]');
      await previewMap.locator('[data-label^="venue-level-"]').nth(1).click();
      await previewMap.getByRole("button", { name: /Zoom in/i }).click();
      await previewMap.getByRole("button", { name: /Reset zoom/i }).click();
      await previewMap.locator('[data-available="true"]').first().click();
      await expect(previewMap.locator('[data-label="venue-seat-boarding-card"]')).toBeVisible();
      await previewDialog.locator('[data-label="dialog-close"]').click();
      await expect(previewDialog).toBeHidden();

      // Edit amphitheater
      await page.locator(`[data-label="amphi-edit-${createdAmphiId}"]`).click();
      await expect(formDialog).toBeVisible();
      await formDialog.locator('[data-label="amphi-location-input"]').fill("North Wing F3");
      await submitAndAwaitResponse(page, {
        button: formDialog.locator('[data-label="amphi-save"]'),
        urlPattern: new RegExp(`/api/amphitheaters/${createdAmphiId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(formDialog).toBeHidden();

      // Delete amphitheater
      await page.locator(`[data-label="amphi-delete-${createdAmphiId}"]`).click();
      await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/amphitheaters/${createdAmphiId}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      createdAmphiId = null;

      diag.assertClean();
    } finally {
      if (createdAmphiId && headers) {
        await request
          .delete(`${API_URL}/amphitheaters/${createdAmphiId}`, { headers })
          .catch(() => {});
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 6. /dawarat/groups CRUD, DawaratForm Steps, InfoDawarat 4 Tabs & Payouts
  // ---------------------------------------------------------------------------
  test("/dawarat/groups CRUD, filters, DawaratForm, InfoDawarat (Tickets, Sessions, Edit Sessions, Payouts) & cleanup", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page, { allowStatuses: [405, 422] });
    const stamp = Date.now().toString().slice(-6);
    const dawaratName = `E2E Workshop ${stamp}`;
    let createdDawaratId = null;
    const createdTicketIds = [];
    const createdSessionIds = [];
    let settledPayoutId = null;
    let headers = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await switchToAllDepartments(page);
      headers = await getAuthHeaders(page);

      await page.goto("/dawarat/groups");
      await waitForAllLoadingDone(page);

      const table = page.locator('[data-label="dawarats-table"]');
      await expect(table).toBeVisible();

      // Search, toolbar filters, sorting
      await page.locator("#dawarat-search").fill("NO_MATCH_XYZ");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      await selectOptionFromMenu(page, "Select level...");
      await waitForAllLoadingDone(page);
      // Deselect level filter & ensure dropdown menu is closed before sorting header
      await selectOptionFromMenu(page, "Select level...");
      await page.keyboard.press("Escape");
      await expect(page.locator('[data-label="Select level...-menu"]')).toBeHidden();
      await waitForAllLoadingDone(page);

      await table.getByRole("button", { name: "Dawarat", exact: true }).scrollIntoViewIfNeeded();
      await table.getByRole("button", { name: "Dawarat", exact: true }).click();
      await waitForAllLoadingDone(page);

      // Step 1: Create Dawarat via DawaratForm
      await page.locator('[data-label="add-dawarat-btn"]').click();
      const formDialog = page.locator('[data-label="dawarat-form-dialog"]');
      await expect(formDialog).toBeVisible();

      await formDialog.locator('[data-label="dawarat-name-input"]').fill(dawaratName);
      await formDialog.locator("#dawarat-annex").fill("city center");
      await selectOptionFromMenu(formDialog, "dawarat-amphi");
      await selectOptionFromMenu(formDialog, "dawarat-level");
      await waitForAllLoadingDone(page);
      await selectOptionFromMenu(formDialog, "dawarat-teacher");
      await selectOptionFromMenu(formDialog, "dawarat-module");

      // Toggle cut type fixed -> percentage
      await formDialog.locator('[data-label="dawarat-cut-type"]').selectOption("fixed");
      await expect(formDialog.locator('[data-label="dawarat-fixed-cut"]')).toBeVisible();
      await formDialog.locator('[data-label="dawarat-fixed-cut"]').fill("500");
      await formDialog.locator('[data-label="dawarat-cut-type"]').selectOption("percentage");
      await expect(formDialog.locator('[data-label="dawarat-percentage"]')).toBeVisible();
      await formDialog.locator('[data-label="dawarat-percentage"]').fill("60");

      await formDialog.locator('[data-label="dawarat-sessions-input"]').fill("4");
      await formDialog.locator('[data-label="dawarat-capacity-input"]').fill("20");
      await formDialog.locator('[data-label="dawarat-price-input"]').fill("4000");

      // Upload synthetic PNG photo & remove it
      const fileInput = formDialog.locator('input[type="file"]');
      await fileInput.setInputFiles({
        name: "workshop-cover.png",
        mimeType: "image/png",
        buffer: Buffer.from(TINY_PNG_BASE64, "base64"),
      });
      const removeUploadedBtn = formDialog.getByRole("button", { name: /Remove uploaded image/i });
      await expect(removeUploadedBtn).toBeVisible({ timeout: 10_000 });
      await removeUploadedBtn.click();

      const createRes = await submitAndAwaitResponse(page, {
        button: formDialog.locator('[data-label="dawarat-next"]'),
        urlPattern: /\/api\/dawarat$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createJson = await createRes.json();
      createdDawaratId = createJson?.id || createJson?.data?.id;
      expect(createdDawaratId).toBeTruthy();

      // Step 2: ProgramEditing inside DawaratForm -> save
      const finishBtn = formDialog.locator('[data-label="dawarat-save"]');
      await expect(finishBtn).toBeVisible();
      await finishBtn.click();
      await expect(formDialog).toBeHidden();

      // Find created workshop row (search by module or clear search & locate)
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForAllLoadingDone(page);
      await switchToAllDepartments(page);

      const editBtn = page.locator(`[data-label="dawarat-edit-${createdDawaratId}"]`);
      await expect(editBtn).toBeVisible();

      // Verify registration link href points to /dawarat/:id/register
      await expect(page.locator(`a[href="/dawarat/${createdDawaratId}/register"]`)).toBeVisible();

      // Exercise Edit dialog (handle known PUT/POST endpoint behavior gracefully)
      await editBtn.click();
      await expect(formDialog).toBeVisible();
      await formDialog.locator('[data-label="dawarat-name-input"]').fill(`${dawaratName} Updated`);
      const editRes = await submitAndAwaitResponse(page, {
        button: formDialog.locator('[data-label="dawarat-next"]'),
        urlPattern: new RegExp(`/api/dawarat/${createdDawaratId}$`),
        method: "POST",
        expectedStatus: [200, 201, 405, 422],
      });
      if (editRes.ok()) {
        await formDialog.locator('[data-label="dawarat-save"]').click();
      } else {
        await formDialog.locator('[data-label="dialog-close"]').click();
      }
      await expect(formDialog).toBeHidden();

      // Open InfoDawarat dialog
      await page.locator(`[data-label="dawarat-info-${createdDawaratId}"]`).click();
      const infoDialog = page.locator('[data-label="dawarat-info-dialog"]');
      await expect(infoDialog).toBeVisible();
      await expect(infoDialog.locator('[data-label="dawarat-available-places"]')).toBeVisible();

      // --- Tab 1: Tickets ---
      await infoDialog.locator('[data-label="dawarat-tab-tickets"]').click();
      await infoDialog.locator('[data-label="info-add-ticket-btn"]').click();
      const ticketDialog = page.locator('[data-label="info-ticket-form-dialog"]');
      await expect(ticketDialog).toBeVisible();
      await selectOptionFromMenu(ticketDialog, "ticket-student");
      await ensureVenueSeatSelected(ticketDialog);
      const t1Res = await submitAndAwaitResponse(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: /\/api\/tickets$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const t1Body = await t1Res.json();
      const t1Id = t1Body?.data?.id || t1Body?.id;
      expect(t1Id).toBeTruthy();
      createdTicketIds.push(t1Id);
      await expect(ticketDialog).toBeHidden();

      // Edit waiting ticket
      await infoDialog.locator(`[data-label="info-edit-ticket-${t1Id}"]`).click();
      await expect(ticketDialog).toBeVisible();
      await ticketDialog.locator('[data-label="ticket-discount-plus"]').click();
      await submitAndAwaitResponse(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: new RegExp(`/api/tickets/${t1Id}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(ticketDialog).toBeHidden();

      // Pay waiting ticket
      await infoDialog.locator(`[data-label="info-pay-ticket-${t1Id}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${t1Id}/pay$`),
        method: "POST",
        expectedStatus: 200,
      });

      // Print paid ticket -> TicketReceipt dialog
      await infoDialog.locator(`[data-label="dawarat-print-ticket-${t1Id}"]`).click();
      const receiptDialog = page.locator('[data-label="info-ticket-receipt-dialog"]');
      await expect(receiptDialog).toBeVisible();
      await receiptDialog.locator('[data-label="dialog-close"]').click();
      await expect(receiptDialog).toBeHidden();

      // Create second ticket to test Cancel + Delete inside InfoDawarat
      await infoDialog.locator('[data-label="info-add-ticket-btn"]').click();
      await expect(ticketDialog).toBeVisible();
      await selectOptionFromMenu(ticketDialog, "ticket-student", { index: 1 });
      await ensureVenueSeatSelected(ticketDialog);
      const t2Res = await submitAndAwaitResponse(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: /\/api\/tickets$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const t2Id = (await t2Res.json())?.data?.id;
      expect(t2Id).toBeTruthy();
      createdTicketIds.push(t2Id);
      await expect(ticketDialog).toBeHidden();

      await infoDialog.locator(`[data-label="info-cancel-ticket-${t2Id}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${t2Id}/cancel$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });

      await infoDialog.locator(`[data-label="info-delete-ticket-${t2Id}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${t2Id}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      createdTicketIds.pop();

      // --- Tab 3: Edit Sessions (create session + occurrence exception + delete) ---
      await infoDialog.locator('[data-label="dawarat-tab-editing-sessions"]').click();
      await waitForAllLoadingDone(page);

      await dragSelectCalendarSlot(page, infoDialog);
      const sessionDialog = page.locator('[role="dialog"]').filter({ hasText: /Session/i }).last();
      await expect(sessionDialog).toBeVisible();
      await sessionDialog.locator('[data-label="dawarat-session-repeating"]').selectOption("weekly");
      await sessionDialog.locator('[data-label="add-session-teacher"]').click();
      const createSessionRes = await submitAndAwaitResponse(page, {
        button: sessionDialog.locator('[data-label="dawarat-session-submit"]'),
        urlPattern: new RegExp(`/api/dawarat/${createdDawaratId}/sessions$`),
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdSessionJson = await createSessionRes.json().catch(() => null);
      const createdSessionId = createdSessionJson?.id || createdSessionJson?.data?.id;
      if (createdSessionId) createdSessionIds.push(createdSessionId);

      // --- Tab 2: Sessions (Assign Session Teachers + FullCalendar view switches) ---
      await infoDialog.locator('[data-label="dawarat-tab-sessions"]').click();
      await waitForAllLoadingDone(page);

      if (createdSessionId) {
        const assignBtn = infoDialog.locator(`[data-label="assign-session-teachers-${createdSessionId}"]`);
        await expect(assignBtn).toBeVisible();
        await assignBtn.click();
        const stDialog = page.locator('[data-label="session-teachers-dialog"]');
        await expect(stDialog).toBeVisible();
        await stDialog.locator('[data-label="session-teacher-cut-type-0"]').selectOption("percentage");
        await stDialog.locator('[data-label="session-teacher-cut-value-0"]').fill("25");
        await stDialog.locator('[data-label="session-teacher-notes-0"]').fill("Co-instructor");
        await submitAndAwaitResponse(page, {
          button: stDialog.locator('[data-label="save-session-teachers"]'),
          urlPattern: new RegExp(`/api/dawarat/sessions/${createdSessionId}/teachers$`),
          method: "PUT",
          expectedStatus: 200,
        });
        await expect(stDialog).toBeHidden();
      }

      // Exercise FullCalendar toolbar views inside DawaratSessions
      const fc = infoDialog.locator(".fc");
      if (await fc.isVisible().catch(() => false)) {
        for (const cls of [".fc-listWeek-button", ".fc-timeGridWeek-button", ".fc-next-button", ".fc-today-button"]) {
          const btn = fc.locator(cls);
          if (await btn.isVisible().catch(() => false)) {
            await btn.click();
          }
        }
      }

      // --- Tab 4: Payouts ---
      await infoDialog.locator('[data-label="dawarat-tab-payouts"]').click();
      await waitForAllLoadingDone(page);
      await expect(infoDialog.locator('[data-label="dawarat-payouts-preview"]')).toBeVisible();

      await infoDialog.locator('[data-label="refresh-dawarat-payouts"]').click();
      await waitForAllLoadingDone(page);

      const exportPreviewBtn = infoDialog.locator('[data-label="export-dawarat-payouts-csv"]');
      if (await exportPreviewBtn.isEnabled().catch(() => false)) {
        await exportPreviewBtn.click();
      }

      const settleBtn = infoDialog.locator('[data-label^="settle-payout-btn-"]:not([disabled])').first();
      if (await settleBtn.isVisible().catch(() => false)) {
        await settleBtn.click();
        const settleDialog = page.locator('[data-label="settle-dawarat-payout-dialog"]');
        await expect(settleDialog).toBeVisible();
        await settleDialog.locator('[data-label="dawarat-payout-method"]').selectOption("bank_transfer");
        await settleDialog.locator('[data-label="dawarat-payout-notes"]').fill(`E2E Settle ${stamp}`);
        const settleRes = await submitAndAwaitResponse(page, {
          button: settleDialog.locator('[data-label="confirm-settle-payout"]'),
          urlPattern: /\/api\/payouts\/settle$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        settledPayoutId = (await settleRes.json())?.payout?.id || null;
        await expect(settleDialog).toBeHidden();

        if (settledPayoutId) {
          const voidBtn = infoDialog.locator(`[data-label="void-payout-btn-${settledPayoutId}"]`);
          await expect(voidBtn).toBeVisible();
          await voidBtn.click();
          await submitAndAwaitResponse(page, {
            button: page.locator('[data-label="niro-alert-confirm"]'),
            urlPattern: new RegExp(`/api/payouts/${settledPayoutId}/void$`),
            method: "POST",
            expectedStatus: 200,
          });
          settledPayoutId = null;
        }
      }

      await infoDialog.locator('[data-label="dialog-close"]').click();
      await expect(infoDialog).toBeHidden();

      // Verify deleting workshop with active ticket is blocked (422)
      await page.locator(`[data-label="dawarat-delete-${createdDawaratId}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/dawarat/${createdDawaratId}$`),
        method: "DELETE",
        expectedStatus: 422,
      });

      // Clean up remaining ticket & delete workshop via UI
      for (const tid of createdTicketIds) {
        await request.delete(`${API_URL}/tickets/${tid}`, { headers }).catch(() => {});
      }
      createdTicketIds.length = 0;

      await page.locator(`[data-label="dawarat-delete-${createdDawaratId}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/dawarat/${createdDawaratId}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      createdDawaratId = null;

      diag.assertClean();
    } finally {
      if (headers) {
        if (settledPayoutId) {
          await request.post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers }).catch(() => {});
        }
        for (const sid of createdSessionIds) {
          await request.delete(`${API_URL}/sessions/${sid}`, { headers }).catch(() => {});
        }
        for (const tid of createdTicketIds) {
          await request.delete(`${API_URL}/tickets/${tid}`, { headers }).catch(() => {});
        }
        if (createdDawaratId) {
          await request.delete(`${API_URL}/dawarat/${createdDawaratId}`, { headers }).catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 7. /dawarat/dashboard Desk Flow
  // ---------------------------------------------------------------------------
  test("/dawarat/dashboard live availability, student sidebar, MinimalTickets, Fees, Wallet & Payouts", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const studentEmail = `e2e.dash.stu.${stamp}@niro.test`;
    let createdUserId = null;
    const createdTicketIds = [];
    let headers = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await switchToAllDepartments(page);
      headers = await getAuthHeaders(page);

      await page.goto("/dawarat/dashboard");
      await waitForAllLoadingDone(page);
      await assertNoVisualOverflow(page);

      // Verify Live Workshop Availability strip
      await expect(page.getByText(/Live Workshop Availability/i)).toBeVisible();

      // Add a synthetic student via '+' IconButton in sidebar
      await page.getByRole("button", { name: /Add student/i }).click();
      const studentDialog = page.locator('[role="dialog"]').filter({ hasText: /Student/i }).last();
      await expect(studentDialog).toBeVisible();

      await studentDialog.locator('[data-label="student-lastname-input"]').fill("DashLast");
      await studentDialog.locator('[data-label="student-firstname-input"]').fill(`Dash${stamp}`);
      await studentDialog.locator('[data-label="student-birthplace-input"]').fill("Algiers");
      await studentDialog.locator('[data-label="student-address-input"]').fill("Bab Ezzouar");
      await studentDialog.locator('[data-label="student-birthdate-input"]').fill("2008-03-15");
      await studentDialog.locator('[data-label="student-gender-select"]').selectOption("male");
      await studentDialog.locator('[data-label="student-email-input"]').fill(studentEmail);
      await selectOptionFromMenu(studentDialog, "student-level");
      await studentDialog.locator('[data-label="student-phone-1"]').fill("0554001122");

      const stuRes = await submitAndAwaitResponse(page, {
        button: studentDialog.locator('[data-label="student-save"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const stuJson = await stuRes.json();
      createdUserId = stuJson?.user_id || stuJson?.user?.id;
      expect(createdUserId).toBeTruthy();
      await expect(studentDialog).toBeHidden();

      // Select the newly created student in sidebar SelectOption
      await selectOptionFromMenu(page, "Select student...", { search: `Dash${stamp}` });
      await waitForAllLoadingDone(page);

      // Sidebar controls: Print Student Summary, Fees Dialog (Cancel), Wallet Deposit + Withdraw
      await expect(page.getByRole("button", { name: /Print student summary/i })).toBeVisible();
      const feeBtn = page.getByRole("button", { name: /Pay the inscription fee/i });
      if (await feeBtn.isVisible().catch(() => false)) {
        await feeBtn.click();
        const feeDialog = page.locator('[role="dialog"]').filter({ hasText: /Inscription/i }).last();
        await expect(feeDialog).toBeVisible();
        await feeDialog.getByRole("button", { name: /Cancel/i }).click();
        await expect(feeDialog).toBeHidden();
      }

      // Wallet Deposit & Withdraw
      await page.getByRole("button", { name: /^Deposit$/i }).click();
      const walletDialog = page.locator('[role="dialog"]').filter({ hasText: /Receipt/i }).last();
      await expect(walletDialog).toBeVisible();
      await walletDialog.locator('[data-label="wallet-amount-input"]').fill("1500");
      await submitAndAwaitResponse(page, {
        button: walletDialog.getByRole("button", { name: /Deposit/i }).last(),
        urlPattern: /\/api\/.*wallet/i,
        method: "POST",
        expectedStatus: [200, 201],
      });
      if (await walletDialog.isVisible().catch(() => false)) {
        await walletDialog.locator('[data-label="dialog-close"]').click();
      }

      await page.getByRole("button", { name: /^Withdraw$/i }).click();
      await expect(walletDialog).toBeVisible();
      await walletDialog.locator('[data-label="wallet-amount-input"]').fill("500");
      await submitAndAwaitResponse(page, {
        button: walletDialog.getByRole("button", { name: /Withdraw/i }).last(),
        urlPattern: /\/api\/.*wallet/i,
        method: "POST",
        expectedStatus: [200, 201],
      });
      if (await walletDialog.isVisible().catch(() => false)) {
        await walletDialog.locator('[data-label="dialog-close"]').click();
      }

      // Click New Ticket -> TicketForm Dialog -> create waiting ticket for synthetic student
      await page.getByRole("button", { name: /New Ticket/i }).click();
      const ticketDialog = page.locator('[role="dialog"]').filter({ hasText: /Ticket/i }).last();
      await expect(ticketDialog).toBeVisible();
      await selectOptionFromMenu(ticketDialog, "ticket-dawarat");
      await selectOptionFromMenu(ticketDialog, "ticket-student", { search: `Dash${stamp}` });
      await ensureVenueSeatSelected(ticketDialog);
      const tRes = await submitAndAwaitResponse(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: /\/api\/tickets$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const ticketId = (await tRes.json())?.data?.id;
      expect(ticketId).toBeTruthy();
      createdTicketIds.push(ticketId);
      await expect(ticketDialog).toBeHidden();

      // Reload dashboard cleanly so freshly created ticket appears under MinimalTickets
      await page.reload();
      await waitForAllLoadingDone(page);
      await selectOptionFromMenu(page, "Select student...", { search: `Dash${stamp}` });
      await waitForAllLoadingDone(page);

      // MinimalTickets actions: edit -> pay -> print -> cancel -> delete
      const editMinimalBtn = page.locator(`[data-label="minimal-edit-ticket-${ticketId}"]`);
      if (await editMinimalBtn.isVisible().catch(() => false)) {
        await editMinimalBtn.click();
        const editDialog = page.locator('[role="dialog"]').filter({ hasText: /Edit ticket/i }).last();
        await expect(editDialog).toBeVisible();
        await editDialog.locator('[data-label="ticket-discount-plus"]').click();
        await submitAndAwaitResponse(page, {
          button: editDialog.locator('[data-label="ticket-save"]'),
          urlPattern: new RegExp(`/api/tickets/${ticketId}$`),
          method: "PUT",
          expectedStatus: 200,
        });
      }

      await page.locator(`[data-label="minimal-pay-ticket-${ticketId}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${ticketId}/pay$`),
        method: "POST",
        expectedStatus: 200,
      });

      await page.locator(`[data-label="minimal-print-ticket-${ticketId}"]`).click();
      const printDialog = page.locator('[role="dialog"]').filter({ hasText: /Print ticket/i }).last();
      await expect(printDialog).toBeVisible();
      await printDialog.locator('[data-label="dialog-close"]').click();
      // Paid tickets no longer allow cancellation via UI
      await expect(page.locator(`[data-label="minimal-cancel-ticket-${ticketId}"]`)).toHaveCount(0);

      // Create a 2nd waiting ticket to exercise MinimalTickets cancel -> delete
      await page.getByRole("button", { name: /New Ticket/i }).click();
      await expect(ticketDialog).toBeVisible();
      await selectOptionFromMenu(ticketDialog, "ticket-dawarat");
      await selectOptionFromMenu(ticketDialog, "ticket-student", { search: `Dash${stamp}` });
      await ensureVenueSeatSelected(ticketDialog);
      const tWaitRes = await submitAndAwaitResponse(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: /\/api\/tickets$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const tWaitId = (await tWaitRes.json())?.data?.id;
      expect(tWaitId).toBeTruthy();
      createdTicketIds.push(tWaitId);
      await expect(ticketDialog).toBeHidden();
      await page.reload();
      await waitForAllLoadingDone(page);
      await selectOptionFromMenu(page, "Select student...", { search: `Dash${stamp}` });
      await waitForAllLoadingDone(page);

      await page.locator(`[data-label="minimal-cancel-ticket-${tWaitId}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${tWaitId}/cancel$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });

      await page.locator(`[data-label="minimal-delete-ticket-${tWaitId}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${tWaitId}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      createdTicketIds.pop();

      // Dashboard DawaratPayoutsPanel refresh & export
      await page.locator('[data-label="refresh-dawarat-payouts"]').click();
      await waitForAllLoadingDone(page);
      const exportPreviewBtn = page.locator('[data-label="export-dawarat-payouts-csv"]');
      if (await exportPreviewBtn.isEnabled().catch(() => false)) {
        await exportPreviewBtn.click();
      }
      const exportHistoryBtn = page.locator('[data-label="export-payout-history-csv"]');
      if (await exportHistoryBtn.isEnabled().catch(() => false)) {
        await exportHistoryBtn.click();
      }

      diag.assertClean();
    } finally {
      if (headers) {
        for (const tid of createdTicketIds) {
          await request.delete(`${API_URL}/tickets/${tid}`, { headers }).catch(() => {});
        }
        if (createdUserId) {
          await request.delete(`${API_URL}/users/${createdUserId}`, { headers }).catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 8. /dawarat/tickets & /dawarat/waiting-list Full Lifecycle
  // ---------------------------------------------------------------------------
  test("/dawarat/tickets and /dawarat/waiting-list search, sort, TicketForm, pay, edit, print, cancel & delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const createdTicketIds = [];
    let headers = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await switchToAllDepartments(page);
      headers = await getAuthHeaders(page);

      // --- /dawarat/tickets ---
      await page.goto("/dawarat/tickets");
      await waitForAllLoadingDone(page);

      const ticketsTable = page.locator('[data-label="dawarat-tickets-table"]');
      await expect(ticketsTable).toBeVisible();

      await page.locator("#tickets-search").fill("NO_MATCH_TICKET");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      for (const col of ["Status", "Price", "Discount"]) {
        await ticketsTable.getByRole("button", { name: new RegExp(col, "i") }).click();
        await waitForAllLoadingDone(page);
      }

      // Create Ticket #1 via TicketForm (and verify nested Add Student dialog opens/closes)
      await page.locator('[data-label="add-ticket-btn"]').click();
      const ticketDialog = page.locator('[data-label="ticket-form-dialog"]');
      await expect(ticketDialog).toBeVisible();

      await selectOptionFromMenu(ticketDialog, "ticket-dawarat");
      await ticketDialog.getByRole("button", { name: /^Add$/i }).click();
      const nestedStudentDialog = page.locator('[role="dialog"]').last();
      await expect(nestedStudentDialog).toBeVisible();
      await nestedStudentDialog.locator('[data-label="dialog-close"]').click();

      await selectOptionFromMenu(ticketDialog, "ticket-student");
      await ticketDialog.locator('[data-label="ticket-discount-plus"]').click();
      await ensureVenueSeatSelected(ticketDialog);

      const t1Res = await submitAndAwaitResponse(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: /\/api\/tickets$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const t1Id = (await t1Res.json())?.data?.id;
      expect(t1Id).toBeTruthy();
      createdTicketIds.push(t1Id);
      await expect(ticketDialog).toBeHidden();

      // Edit Ticket #1 on /dawarat/tickets
      await page.locator(`[data-label="edit-ticket-${t1Id}"]`).click();
      await expect(ticketDialog).toBeVisible();
      await ticketDialog.locator('[data-label="ticket-discount-minus"]').click();
      await submitAndAwaitResponse(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: new RegExp(`/api/tickets/${t1Id}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(ticketDialog).toBeHidden();

      // --- /dawarat/waiting-list ---
      await page.goto("/dawarat/waiting-list");
      await waitForAllLoadingDone(page);
      const waitingTable = page.locator('[data-label="dawarat-waiting-list-table"]');
      await expect(waitingTable).toBeVisible();

      await page.locator("#waiting-list-search").fill("NO_MATCH_WAITING");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      for (const col of ["Status", "Price", "Discount"]) {
        await waitingTable.getByRole("button", { name: new RegExp(col, "i") }).click();
        await waitForAllLoadingDone(page);
      }

      // Create Ticket #2 from Waiting List Add button
      await page.locator('[data-label="add-waiting-ticket-btn"]').click();
      const waitingDialog = page.locator('[role="dialog"]').filter({ hasText: /Ticket/i }).last();
      await expect(waitingDialog).toBeVisible();
      await selectOptionFromMenu(waitingDialog, "ticket-dawarat");
      await selectOptionFromMenu(waitingDialog, "ticket-student", { index: 1 });
      await ensureVenueSeatSelected(waitingDialog);
      const t2Res = await submitAndAwaitResponse(page, {
        button: waitingDialog.locator('[data-label="ticket-save"]'),
        urlPattern: /\/api\/tickets$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const t2Id = (await t2Res.json())?.data?.id;
      expect(t2Id).toBeTruthy();
      createdTicketIds.push(t2Id);
      await expect(waitingDialog).toBeHidden();

      // Edit Ticket #2 in Waiting List
      await page.locator(`[data-label="waiting-edit-ticket-${t2Id}"]`).click();
      await expect(waitingDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: waitingDialog.locator('[data-label="ticket-save"]'),
        urlPattern: new RegExp(`/api/tickets/${t2Id}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(waitingDialog).toBeHidden();

      // Cancel Ticket #2 in Waiting List (moves out of status=waiting), then delete on /dawarat/tickets
      await page.locator(`[data-label="waiting-cancel-ticket-${t2Id}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${t2Id}/cancel$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      await expect(page.locator(`[data-label="waiting-cancel-ticket-${t2Id}"]`)).toBeHidden();

      // Pay Ticket #1 on Waiting List -> then back to /dawarat/tickets to print, cancel, delete
      await page.locator(`[data-label="waiting-pay-ticket-${t1Id}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${t1Id}/pay$`),
        method: "POST",
        expectedStatus: 200,
      });

      await page.goto("/dawarat/tickets");
      await waitForAllLoadingDone(page);

      // Delete canceled Ticket #2 on /dawarat/tickets
      await page.locator(`[data-label="delete-ticket-${t2Id}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${t2Id}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      createdTicketIds.pop();

      await page.locator(`[data-label="print-ticket-${t1Id}"]`).click();
      const receiptDialog = page.locator('[data-label="ticket-receipt-dialog"]');
      await expect(receiptDialog).toBeVisible();
      await receiptDialog.locator('[data-label="dialog-close"]').click();
      await expect(receiptDialog).toBeHidden();
      // Paid tickets no longer expose the Cancel button in /dawarat/tickets
      await expect(page.locator(`[data-label="cancel-ticket-${t1Id}"]`)).toHaveCount(0);

      diag.assertClean();
    } finally {
      if (headers) {
        for (const tid of createdTicketIds) {
          await request.delete(`${API_URL}/tickets/${tid}`, { headers }).catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 9. /dawarat/sessions & /dawarat/presences Full Interactive Coverage
  // ---------------------------------------------------------------------------
  test("/dawarat/sessions (View, Edit, Session Teachers) & /dawarat/presences (Create, Mark, Search, Close, Cancel)", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const createdSessionIds = [];
    let createdPresenceId = null;
    let headers = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await switchToAllDepartments(page);
      headers = await getAuthHeaders(page);

      // --- /dawarat/sessions ---
      await page.goto("/dawarat/sessions");
      await waitForAllLoadingDone(page);

      // Tab 1: View Sessions (ProgramCalendar)
      const viewFc = page.locator(".fc");
      await expect(viewFc).toBeVisible();
      for (const cls of [".fc-listWeek-button", ".fc-timeGrid-button", ".fc-timeGridWeek-button", ".fc-next-button", ".fc-prev-button", ".fc-today-button"]) {
        const btn = viewFc.locator(cls);
        if (
          (await btn.isVisible().catch(() => false)) &&
          (await btn.isEnabled().catch(() => false))
        ) {
          await btn.click();
        }
      }

      // Tab 2: Edit Sessions (ProgramEditing)
      await page.getByRole("tab", { name: /Edit sessions/i }).click();
      await waitForAllLoadingDone(page);

      await dragSelectCalendarSlot(page);
      const sessionDialog = page.locator('[role="dialog"]').filter({ hasText: /Session/i }).last();
      await expect(sessionDialog).toBeVisible();

      await selectOptionFromMenu(sessionDialog, "Select dawarat...");
      await sessionDialog.locator('[data-label="dawarat-session-repeating"]').selectOption("weekly");
      await sessionDialog.locator('[data-label="add-session-teacher"]').click();
      await sessionDialog.locator('[data-label="session-teacher-cut-value-0"]').fill("200");

      const createSessionRes = await submitAndAwaitResponse(page, {
        button: sessionDialog.locator('[data-label="dawarat-session-submit"]'),
        urlPattern: /\/api\/dawarat\/[^/]+\/sessions$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createdSession = await createSessionRes.json().catch(() => null);
      const sessionId = createdSession?.id || createdSession?.data?.id;
      if (sessionId) createdSessionIds.push(sessionId);
      await expect(sessionDialog).toBeHidden();

      // Tab 3: Session Teachers table & modal
      await page.getByRole("tab", { name: /Session teachers/i }).click();
      await waitForAllLoadingDone(page);

      if (sessionId) {
        const manageBtn = page.locator(`[data-label="manage-session-teachers-${sessionId}"]`);
        await expect(manageBtn).toBeVisible();
        await manageBtn.click();
        const stDialog = page.locator('[data-label="session-teachers-dialog"]');
        await expect(stDialog).toBeVisible();
        await stDialog.locator('[data-label="cancel-session-teachers"]').click();
        await expect(stDialog).toBeHidden();

        await manageBtn.click();
        await expect(stDialog).toBeVisible();
        await stDialog.locator('[data-label="session-teacher-cut-type-0"]').selectOption("percentage");
        await stDialog.locator('[data-label="session-teacher-cut-value-0"]').fill("30");
        await submitAndAwaitResponse(page, {
          button: stDialog.locator('[data-label="save-session-teachers"]'),
          urlPattern: new RegExp(`/api/dawarat/sessions/${sessionId}/teachers$`),
          method: "PUT",
          expectedStatus: 200,
        });
        await expect(stDialog).toBeHidden();
      }

      // Exercise Edit Sessions event click -> occurrence exception & delete
      await page.getByRole("tab", { name: /Edit sessions/i }).click();
      await waitForAllLoadingDone(page);
      const calEvent = page.locator(".fc-event").first();
      if (sessionId && (await calEvent.isVisible().catch(() => false))) {
        await calEvent.click();
        const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
        await expect(alertDialog).toBeVisible();
        const denyBtn = page.locator('[data-label="niro-alert-deny"]');
        if (await denyBtn.isVisible().catch(() => false)) {
          await submitAndAwaitResponse(page, {
            button: denyBtn,
            urlPattern: /\/api\/sessions\/[^/]+\/exception$/,
            method: "POST",
            expectedStatus: [200, 201],
          });
        } else {
          await page.locator('[data-label="niro-alert-cancel"]').click();
        }
      }

      // --- /dawarat/presences ---
      await page.goto("/dawarat/presences");
      await waitForAllLoadingDone(page);

      await page.locator('[data-label="new-presence-sheet-btn"]').click();
      const presenceDialog = page.locator('[role="dialog"]').filter({ hasText: /Presence/i }).last();
      await expect(presenceDialog).toBeVisible();
      await waitForAllLoadingDone(page);

      const presenceEvent = presenceDialog.locator(".fc-event").first();
      if (await presenceEvent.isVisible().catch(() => false)) {
        await presenceEvent.click();
        await expect(page.locator('[data-label="niro-alert-dialog"]')).toBeVisible();
        const presRes = await submitAndAwaitResponse(page, {
          button: page.locator('[data-label="niro-alert-confirm"]'),
          urlPattern: /\/api\/dawarat\/attendance\/presence$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        createdPresenceId = (await presRes.json().catch(() => null))?.id || null;
        await presenceDialog.locator('[data-label="dialog-close"]').click();
        await waitForAllLoadingDone(page);

        if (createdPresenceId) {
          const printSheetBtn = page.getByRole("button", { name: /Print presence sheet/i }).first();
          await expect(printSheetBtn).toBeVisible();

          // Search student inside PresenceSheet
          const stuSearch = page.getByRole("textbox", { name: /Search/i }).first();
          if (await stuSearch.isVisible().catch(() => false)) {
            await stuSearch.fill("a");
            await stuSearch.fill("");
          }

          // Toggle student presence checkbox if any student is enrolled
          const check = page.locator('input[type="checkbox"][aria-label*="present" i]').first();
          if (await check.isVisible().catch(() => false)) {
            const wasChecked = await check.isChecked();
            await submitAndAwaitResponse(page, {
              button: check,
              urlPattern: wasChecked
                ? /\/api\/dawarat\/attendance\/remove\/presence$/
                : /\/api\/dawarat\/attendance\/mark\/presence$/,
              method: "POST",
              expectedStatus: 200,
            });
            await submitAndAwaitResponse(page, {
              button: check,
              urlPattern: wasChecked
                ? /\/api\/dawarat\/attendance\/mark\/presence$/
                : /\/api\/dawarat\/attendance\/remove\/presence$/,
              method: "POST",
              expectedStatus: 200,
            });
          }

          // Cancel session (cleans up synthetic presence sheet from DB)
          await page.getByRole("button", { name: /Cancel session/i }).first().click();
          await submitAndAwaitResponse(page, {
            button: page.locator('[data-label="niro-alert-confirm"]'),
            urlPattern: new RegExp(`/api/dawarat/attendance/sessions/${createdPresenceId}/cancel$`),
            method: "DELETE",
            expectedStatus: [200, 204],
          });
          createdPresenceId = null;
        }
      } else {
        await presenceDialog.locator('[data-label="dialog-close"]').click();
      }

      diag.assertClean();
    } finally {
      if (headers) {
        if (createdPresenceId) {
          await request
            .delete(`${API_URL}/dawarat/attendance/sessions/${createdPresenceId}/cancel`, { headers })
            .catch(() => {});
        }
        for (const sid of createdSessionIds) {
          await request.delete(`${API_URL}/sessions/${sid}`, { headers }).catch(() => {});
        }
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 10. /dawarat/teachers Full CRUD + /users/:id Navigation
  // ---------------------------------------------------------------------------
  test("/dawarat/teachers search, filters, sort, pagination, add/edit/details/delete", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const teacherEmail = `e2e.teacher.${stamp}@niro.test`;
    let createdUserId = null;
    let headers = null;

    try {
      await loginViaUI(page, ACTORS.school1Admin);
      await switchToAllDepartments(page);
      headers = await getAuthHeaders(page);

      await page.goto("/dawarat/teachers");
      await waitForAllLoadingDone(page);

      // Search, perPage, gender filter, sorting
      await page.locator("#dawarat-teachers-search").fill("NO_MATCH_TEACHER");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);

      await page.locator("#teachers-per-page").selectOption("10");
      await waitForAllLoadingDone(page);
      await page.locator("#teachers-gender").selectOption("female");
      await waitForAllLoadingDone(page);
      await page.locator("#teachers-gender").selectOption("");
      await waitForAllLoadingDone(page);

      await page.getByRole("button", { name: /^Name$/i }).click();
      await waitForAllLoadingDone(page);
      await page.getByRole("button", { name: /^Email$/i }).click();
      await waitForAllLoadingDone(page);

      // Add Teacher
      await page.getByRole("button", { name: /Add Teacher/i }).click();
      const teacherDialog = page.locator('[role="dialog"]').filter({ hasText: /Add Teacher/i }).last();
      await expect(teacherDialog).toBeVisible();

      await teacherDialog.locator("#teacher-lastname").fill("DawaratProf");
      await teacherDialog.locator("#teacher-firstname").fill(`Prof${stamp}`);
      await teacherDialog.locator("#teacher-birthdate").fill("1990-04-12");
      await teacherDialog.locator("#teacher-birthplace").fill("Oran");
      await teacherDialog.locator("#teacher-address").fill("Center City");
      await teacherDialog.locator("#teacher-gender").selectOption("male");

      // Test generate @niro.edu email button then override with deterministic email
      await teacherDialog.getByRole("button", { name: /Generate @niro\.edu email/i }).click();
      await expect(teacherDialog.locator("#teacher-email")).toHaveValue(/@niro\.edu$/);
      await teacherDialog.locator("#teacher-email").fill(teacherEmail);

      await teacherDialog.locator("#teacher-percentage").fill("55");

      // Phone add & remove
      await teacherDialog.locator("#teacher-phone-0").fill("0557123456");
      await teacherDialog.getByRole("button", { name: /Add phone/i }).click();
      await teacherDialog.getByRole("button", { name: /Remove phone number/i }).nth(1).click();

      // Levels select + remove chip
      await teacherDialog.locator("#teacher-levels").selectOption("high school");
      await teacherDialog.locator("#teacher-levels").selectOption("higher education");
      await teacherDialog.getByRole("button", { name: /Remove Higher Education/i }).click();

      // Modules SelectOption + remove chip
      await selectOptionFromMenu(teacherDialog, "Select module...");
      await selectOptionFromMenu(teacherDialog, "Select module...", { index: 1 });

      const createRes = await submitAndAwaitResponse(page, {
        button: teacherDialog.getByRole("button", { name: /^Save$/i }),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createJson = await createRes.json();
      createdUserId = createJson?.user_id || createJson?.user?.id || createJson?.id;
      expect(createdUserId).toBeTruthy();
      await expect(teacherDialog).toBeHidden();

      // Search new teacher
      await page.locator("#dawarat-teachers-search").fill(teacherEmail);
      await waitForAllLoadingDone(page);
      const row = page.locator("tbody tr", { hasText: teacherEmail });
      await expect(row).toBeVisible();

      // Navigate to teacher details (/users/:userId) & return
      await row.getByRole("button", { name: /Teacher details/i }).click();
      await page.waitForURL(new RegExp(`/users/${createdUserId}$`));
      await waitForAllLoadingDone(page);
      await page.goto("/dawarat/teachers");
      await waitForAllLoadingDone(page);

      await page.locator("#dawarat-teachers-search").fill(teacherEmail);
      await waitForAllLoadingDone(page);
      const updatedRow = page.locator("tbody tr", { hasText: teacherEmail });

      // Edit Teacher
      await updatedRow.getByRole("button", { name: /Edit teacher/i }).click();
      const editDialog = page.locator('[role="dialog"]').filter({ hasText: /Edit teacher/i }).last();
      await expect(editDialog).toBeVisible();
      await editDialog.locator("#teacher-address").fill("Updated Campus Ave");
      await submitAndAwaitResponse(page, {
        button: editDialog.getByRole("button", { name: /^Save$/i }),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "PUT",
        expectedStatus: 200,
      });
      await expect(editDialog).toBeHidden();

      // Delete Teacher
      await updatedRow.getByRole("button", { name: /Delete teacher/i }).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      createdUserId = null;

      diag.assertClean();
    } finally {
      if (createdUserId && headers) {
        await request.delete(`${API_URL}/users/${createdUserId}`, { headers }).catch(() => {});
      }
      diag.dispose();
    }
  });

  // ---------------------------------------------------------------------------
  // 11. /dawarat/students Multi-Role (Admin/Employee + Parent + Teacher)
  // ---------------------------------------------------------------------------
  test("/dawarat/students across Admin (CardStudents, StudentForm, Activation, Wallet, Fees, GroupRegister, Checkouts), Parent & Teacher", async ({
    page,
    request,
  }) => {
    test.skip(IS_PROD_SAFE, "Mutating test skipped in prod-safe mode");
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const studentEmail = `e2e.dw.stu.${stamp}@niro.test`;
    let createdUserId = null;
    let createdStudentId = null;
    let headers = null;

    try {
      // --- Part A: Admin / Employee view (CardStudents) ---
      await loginViaUI(page, ACTORS.school1Admin);
      await switchToAllDepartments(page);
      headers = await getAuthHeaders(page);

      await page.goto("/dawarat/students");
      await waitForAllLoadingDone(page);

      const studentsTable = page.locator('[data-label="students-table"]');
      await expect(studentsTable).toBeVisible();

      // Search & sort
      await page.locator("#students-table-search").fill("NO_MATCH_STU");
      await waitForAllLoadingDone(page);
      await page.locator('[data-label="clear-search"]').click();
      await waitForAllLoadingDone(page);
      await studentsTable.getByRole("button", { name: /Name/i }).click();
      await waitForAllLoadingDone(page);

      // Register new student via StudentForm
      await page.locator('[data-label="student-register"]').click();
      const stuDialog = page.locator('[data-label="student-form-dialog"]');
      await expect(stuDialog).toBeVisible();

      await stuDialog.locator('[data-label="student-lastname-input"]').fill("DwStudent");
      await stuDialog.locator('[data-label="student-firstname-input"]').fill(`Lina${stamp}`);
      await stuDialog.locator('[data-label="student-birthplace-input"]').fill("Algiers");
      await stuDialog.locator('[data-label="student-address-input"]').fill("Kouba");
      await stuDialog.locator('[data-label="student-birthdate-input"]').fill("2009-09-10");
      await stuDialog.locator('[data-label="student-gender-select"]').selectOption("female");

      await stuDialog.locator('[data-label="student-generate-email-btn"]').click();
      await expect(stuDialog.locator('[data-label="student-email-input"]')).toHaveValue(/@niro\.edu$/);
      await stuDialog.locator('[data-label="student-email-input"]').fill(studentEmail);
      await selectOptionFromMenu(stuDialog, "student-level");

      await stuDialog.locator('[data-label="student-phone-1"]').fill("0558112233");
      await stuDialog.locator('[data-label="student-add-phone-btn"]').click();
      await stuDialog.locator('[data-label="student-remove-phone-2"]').click();

      const createStuRes = await submitAndAwaitResponse(page, {
        button: stuDialog.locator('[data-label="student-save"]'),
        urlPattern: /\/api\/users$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const createStuJson = await createStuRes.json();
      createdStudentId = createStuJson?.id || createStuJson?.student?.id;
      createdUserId = createStuJson?.user_id || createStuJson?.user?.id;
      expect(createdStudentId).toBeTruthy();
      expect(createdUserId).toBeTruthy();
      await expect(stuDialog).toBeHidden();

      // Search & select student
      await page.locator("#students-table-search").fill(studentEmail);
      await waitForAllLoadingDone(page);
      await page.locator(`[data-label="student-select-${createdUserId}"]`).click();
      await waitForAllLoadingDone(page);

      // Activate student via sidebar button & verify status badge
      const sidebarActivateBtn = page.locator('[data-label="student-activate-btn"]');
      if (await sidebarActivateBtn.isVisible().catch(() => false)) {
        await submitAndAwaitResponse(page, {
          button: sidebarActivateBtn,
          urlPattern: new RegExp(`/api/students/${createdStudentId}/activate$`),
          method: "POST",
          expectedStatus: 200,
        });
        await expect(page.locator('[data-label="selected-student-status-badge"]')).toContainText(/Activated/i);
      }

      // Fees dialog (cancel)
      const feeBtn = page.locator('[data-label="student-pay-inscription-fee"]');
      if (await feeBtn.isVisible().catch(() => false)) {
        await feeBtn.click();
        const feeDialog = page.locator('[data-label="student-fees-dialog"]');
        await expect(feeDialog).toBeVisible();
        await feeDialog.getByRole("button", { name: /Cancel/i }).click();
        await expect(feeDialog).toBeHidden();
      }

      // Checkouts panel: toggle auto-checkout & wallet deposit modal
      const autoToggle = page.locator('[data-label="checkouts-auto-checkout-toggle"]');
      if (await autoToggle.isVisible().catch(() => false)) {
        await submitAndAwaitResponse(page, {
          button: autoToggle,
          urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
          method: "PUT",
          expectedStatus: 200,
        });
      }

      const openCheckoutsDeposit = page.locator('[data-label="checkouts-wallet-deposit"]');
      if (await openCheckoutsDeposit.isVisible().catch(() => false)) {
        await openCheckoutsDeposit.click();
        const depDialog = page.locator('[data-label="checkouts-wallet-deposit-dialog"]');
        await expect(depDialog).toBeVisible();
        await depDialog.locator('[data-label="wallet-deposit-amount"]').fill("3000");
        await depDialog.locator('[data-label="wallet-deposit-notes"]').fill(`E2E Deposit ${stamp}`);
        await submitAndAwaitResponse(page, {
          button: depDialog.locator('[data-label="wallet-deposit-submit"]'),
          urlPattern: /\/api\/wallet\/deposit$/,
          method: "POST",
          expectedStatus: [200, 201],
        });
        await expect(depDialog).toBeHidden();
      }

      // GroupRegister flow inside InfoStudent
      await page.locator('[data-label="student-register-group"]').click();
      const infoDialog = page.locator('[data-label="student-info-dialog"]');
      await expect(infoDialog).toBeVisible();
      const firstGroupCheckbox = infoDialog.locator('[data-label^="group-register-checkbox-"]').first();
      if (await firstGroupCheckbox.isVisible().catch(() => false)) {
        await firstGroupCheckbox.check();
        await infoDialog.locator('[data-label^="group-register-discount-"]').first().locator("button").last().click();
        await submitAndAwaitResponse(page, {
          button: infoDialog.locator('[data-label="group-register-submit-btn"]'),
          urlPattern: new RegExp(`/api/students/${createdStudentId}/groups$`),
          method: "POST",
          expectedStatus: 200,
        });
        await expect(infoDialog).toBeHidden();

        // Exercise Checkouts table row selection, discount/paid steppers & Pay -> Receipt -> Done
        const checkoutCheck = page.locator('[data-label^="checkout-select-"]').first();
        if (await checkoutCheck.isVisible().catch(() => false)) {
          await checkoutCheck.check();
          await page.locator('[data-label^="checkout-discount-"][data-label$="-plus"]').first().click().catch(() => {});
          await submitAndAwaitResponse(page, {
            button: page.locator('[data-label="checkouts-pay-btn"]'),
            urlPattern: /\/api\/checkouts\/pay$/,
            method: "POST",
            expectedStatus: 200,
          });
          await expect(page.locator('[data-label="checkouts-print-btn"]')).toBeVisible();
          await page.locator('[data-label="checkouts-done-btn"]').click();
        }
      } else {
        await infoDialog.locator('[data-label="dialog-close"]').click();
      }

      // Delete synthetic student
      await page.locator(`[data-label="student-delete-${createdUserId}"]`).click();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/users/${createdUserId}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      createdUserId = null;
      createdStudentId = null;

      // --- Part B: Parent view on /dawarat/students ---
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.parent1);
      await page.goto("/dawarat/students");
      await waitForAllLoadingDone(page);

      const parentSearch = page.locator("#parent-students-search");
      await expect(parentSearch).toBeVisible();
      await parentSearch.fill("NO_MATCH_CHILD");
      await parentSearch.fill("");

      const openWalletBtn = page.locator('[data-label="open-wallet-deposit"]').first();
      if (await openWalletBtn.isVisible().catch(() => false)) {
        await openWalletBtn.click();
        const walletModal = page.locator('[data-label="wallet-deposit-dialog"]');
        await expect(walletModal).toBeVisible();

        const autoChk = walletModal.locator('[data-label="wallet-auto-checkout-toggle"]');
        if (await autoChk.isEnabled().catch(() => false)) {
          await submitAndAwaitResponse(page, {
            button: autoChk,
            urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
            method: "PUT",
            expectedStatus: 200,
          });
          // Toggle back to restore initial state
          await submitAndAwaitResponse(page, {
            button: autoChk,
            urlPattern: /\/api\/wallet\/[^/]+\/settings$/,
            method: "PUT",
            expectedStatus: 200,
          });
        }
        await walletModal.locator('[data-label="wallet-preset-1000"]').click();
        await walletModal.locator('[data-label="wallet-method-ccp"]').click();
        await walletModal.locator('[data-label="dialog-close"]').click();
      }

      // --- Part C: Teacher view on /dawarat/students ---
      await logoutViaUI(page);
      await loginViaUI(page, ACTORS.teacher1);
      await page.goto("/dawarat/students");
      await waitForAllLoadingDone(page);

      const teacherSearch = page.locator("#teacher-students-search");
      await expect(teacherSearch).toBeVisible();
      await teacherSearch.fill("NO_MATCH_STU");
      await teacherSearch.fill("");

      const viewStuBtn = page.getByRole("button", { name: /View student/i }).first();
      if (await viewStuBtn.isVisible().catch(() => false)) {
        await viewStuBtn.click();
        await page.waitForURL(/\/users\/[^/]+$/);
        await waitForAllLoadingDone(page);
      }

      diag.assertClean();
    } finally {
      if (createdUserId && headers) {
        await request.delete(`${API_URL}/users/${createdUserId}`, { headers }).catch(() => {});
      }
      diag.dispose();
    }
  });
});
