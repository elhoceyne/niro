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

test.describe.serial("Feature 3F: Dawarat Portal, Multi-Level Amphitheaters & Teacher Payouts", () => {
  test.skip(IS_PROD_SAFE, "Mutating suite skipped in prod-safe mode");
  test("Multi-Level Rotated Amphitheater builder: create -> live seat preview -> delete", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const amphiName = `E2E Grand Hall ${stamp}`;
    let createdAmphiId = null;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/dawarat/amphitheaters");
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
      const table = page.locator('[data-label="amphitheaters-table"]');
      await expect(table).toBeVisible();
      await assertNoVisualOverflow(page);

      // 1. Open Amphitheater Builder Dialog
      await page.locator('[data-label="add-amphitheater-btn"]').click();
      const formDialog = page.locator('[data-label="amphi-form-dialog"]');
      await expect(formDialog).toBeVisible();

      await page.locator('[data-label="amphi-name-input"]').fill(amphiName);
      await page.locator('[data-label="amphi-location-input"]').fill("Floor 2 Atrium");
      await page.locator('[data-label="amphi-venue-type"]').selectOption("multi_level_theater");

      // Exercise builder controls (add another level & block)
      await page.locator('[data-label="venue-add-level"]').click();
      await page.locator('[data-label="venue-add-block"]').click();

      const createRes = await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="amphi-save"]'),
        urlPattern: /\/api\/amphitheaters$/,
        method: "POST",
        expectedStatus: 201,
      });
      const createJson = await createRes.json();
      createdAmphiId = createJson?.data?.id || createJson?.id;
      expect(createdAmphiId).toBeTruthy();
      await expect(formDialog).not.toBeVisible();

      const amphiRow = table.locator("tbody tr", { hasText: amphiName });
      await expect(amphiRow).toBeVisible();

      // 2. Open Preview Seat Map & verify multi-level VenueSeatMap renders interactive seats
      await page.locator(`[data-label="amphi-preview-${createdAmphiId}"]`).click();
      const previewDialog = page.locator('[data-label="amphi-preview-dialog"]');
      await expect(previewDialog).toBeVisible();
      const seatMap = previewDialog.locator('[data-label="venue-seat-map"]');
      await expect(seatMap).toBeVisible();
      await expect(seatMap.locator('[data-label^="venue-seat-"]').first()).toBeVisible();
      await previewDialog.locator('button[aria-label]').first().click();
      await expect(previewDialog).not.toBeVisible();

      // 3. Delete unassigned temporary amphitheater via confirm dialog
      await page.locator(`[data-label="amphi-delete-${createdAmphiId}"]`).click();
      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();

      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/amphitheaters/${createdAmphiId}$`),
        method: "DELETE",
        expectedStatus: [200, 204],
      });
      await expect(table.locator("tbody tr", { hasText: amphiName })).toHaveCount(0);
      createdAmphiId = null;

      diag.assertClean();
    } finally {
      if (createdAmphiId) {
        await request
          .delete(`${API_URL}/amphitheaters/${createdAmphiId}`, { headers: apiHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });

  test("Dawarat Info, Ticket Seat Booking + Pay, Teacher Payouts settle, double-pay 409 guard, CSV export & void", async ({
    page,
    request,
  }) => {
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    let createdTicketId = null;
    let settledPayoutId = null;
    let settledPayoutVoided = false;

    await loginViaUI(page, ACTORS.school1Admin);
    await page.goto("/dawarat/groups");
    await waitForAllLoadingDone(page);

    // Switch department filter to All Departments ("") so seeded Dawarat & Bootcamps workshops appear
    const deptSelect = page.getByRole("combobox", { name: /All Departments/i });
    if (await deptSelect.isVisible().catch(() => false)) {
      await deptSelect.selectOption("");
      await waitForAllLoadingDone(page);
    }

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
      const table = page.locator('[data-label="dawarats-table"]');
      await expect(table).toBeVisible();
      await assertNoVisualOverflow(page);

      // 1. Open Info dialog for first seeded Dawarat
      const infoBtn = page.locator('[data-label^="dawarat-info-"]').first();
      await expect(infoBtn).toBeVisible();
      const dataLabelAttr = await infoBtn.getAttribute("data-label");
      const dawaratId = dataLabelAttr.replace("dawarat-info-", "");
      await infoBtn.click();

      const infoDialog = page.locator('[data-label="dawarat-info-dialog"]');
      await expect(infoDialog).toBeVisible();
      await waitForAllLoadingDone(page);

      // 2. Book a specific ticket (using VenueSeatMap if venue layout exists)
      await page.locator('[data-label="info-add-ticket-btn"]').click();
      const ticketDialog = page.locator('[data-label="info-ticket-form-dialog"]');
      await expect(ticketDialog).toBeVisible();

      await ticketDialog.locator('[data-label="ticket-student-trigger"]').click();
      const studentMenu = ticketDialog.locator('[data-label="ticket-student-menu"]');
      await expect(studentMenu).toBeVisible();
      await studentMenu.locator('button[role="option"]').first().click();

      const seatMap = ticketDialog.locator('[data-label="venue-seat-map"]');
      if (await seatMap.isVisible().catch(() => false)) {
        const freeSeat = seatMap.locator('[data-label^="venue-seat-"]:not([disabled])').first();
        if (await freeSeat.isVisible().catch(() => false)) {
          await freeSeat.click();
        }
      }

      const createTicketRes = await submitAndAwaitResponse(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: /\/api\/tickets$/,
        method: "POST",
        expectedStatus: 201,
      });
      const createTicketJson = await createTicketRes.json();
      createdTicketId = createTicketJson?.data?.id || createTicketJson?.id;
      expect(createdTicketId).toBeTruthy();
      await expect(ticketDialog).not.toBeVisible();

      // 3. Pay the created ticket
      const payBtn = infoDialog.locator(`[data-label="info-pay-ticket-${createdTicketId}"]`);
      await expect(payBtn).toBeVisible();
      await payBtn.click();

      const alertDialog = page.locator('[data-label="niro-alert-dialog"]');
      await expect(alertDialog).toBeVisible();
      await submitAndAwaitResponse(page, {
        button: page.locator('[data-label="niro-alert-confirm"]'),
        urlPattern: new RegExp(`/api/tickets/${createdTicketId}/pay$`),
        method: "POST",
        expectedStatus: 200,
      });

      // 4. Switch to Teacher Payouts tab
      await infoDialog.locator('[data-label="dawarat-tab-payouts"]').click();
      await waitForAllLoadingDone(page);

      const previewTable = infoDialog.locator('[data-label="dawarat-payouts-preview"]');
      await expect(previewTable).toBeVisible();

      // Snapshot unpaid items from API for 409 double-pay assertion
      const previewApiRes = await request.get(
        `${API_URL}/payouts/preview?category=dawarat_teacher&dawarat_id=${dawaratId}`,
        { headers: apiHeaders }
      );
      expect(previewApiRes.status()).toBe(200);
      const previewRows = (await previewApiRes.json())?.data || [];
      const targetTeacher = previewRows.find(
        (r) => Number(r.unpaid_balance || 0) > 0 && Array.isArray(r.unpaid_items) && r.unpaid_items.length > 0
      );
      expect(targetTeacher, "Expected Dawarat teacher with unpaid payout balance").toBeTruthy();

      const settleBtn = infoDialog
        .locator(`[data-label="settle-payout-btn-${targetTeacher.recipient_key || targetTeacher.recipient_teacher_id}"]`)
        .first();
      await expect(settleBtn).toBeEnabled();
      await settleBtn.click();

      const settleDialog = page.locator('[data-label="settle-dawarat-payout-dialog"]');
      await expect(settleDialog).toBeVisible();
      await settleDialog.locator('[data-label="dawarat-payout-notes"]').fill(`E2E Dawarat Payout ${stamp}`);

      const settleRes = await submitAndAwaitResponse(page, {
        button: settleDialog.locator('[data-label="confirm-settle-payout"]'),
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

      const historyTable = infoDialog.locator('[data-label="dawarat-payouts-history"]');
      await expect(
        historyTable.locator("tbody tr", { hasText: payout.reference_code })
      ).toBeVisible();

      // 5. Double-pay 409 Conflict guard via API
      const dupRes = await request.post(`${API_URL}/payouts/settle`, {
        headers: apiHeaders,
        data: {
          category: "dawarat_teacher",
          recipient_key: targetTeacher.recipient_key,
          recipient_type: "teacher",
          recipient_teacher_id: targetTeacher.recipient_teacher_id,
          recipient_name: targetTeacher.recipient_name,
          payment_method: "cash",
          items: targetTeacher.unpaid_items,
        },
      });
      expect(dupRes.status()).toBe(409);

      // 6. Export Dawarat Payout History CSV
      const exportPromise = page.waitForResponse(
        (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET",
        { timeout: 25_000 }
      );
      await infoDialog.locator('[data-label="export-payout-history-csv"]').click();
      const exportRes = await exportPromise;
      expect(exportRes.status()).toBe(200);
      expect(String(exportRes.headers()["content-type"] || "").toLowerCase()).toContain("text/csv");

      // 7. Void payout in UI (unlocks items cleanly)
      const voidBtn = infoDialog.locator(`[data-label="void-payout-btn-${settledPayoutId}"]`);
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
      if (createdTicketId) {
        await request
          .delete(`${API_URL}/tickets/${createdTicketId}`, { headers: apiHeaders })
          .catch(() => {});
      }
      diag.dispose();
    }
  });
});
