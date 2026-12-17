import {
  API_URL,
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
  getBrowserApiHeaders,
  humanClick,
  humanClickSidebar,
  humanConfirmAlert,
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

test.describe("Flow 15 — Dawarat Full Lifecycle (Public Seat Map Reserve, Admin Ticket/Pay, Presence, Waiting List & Payouts)", () => {
  test("Admin books seat ticket via VenueSeatMap, pays, inspects presences & waiting list, settles Dawarat payout, checks 409, CSV & voids", async ({
    page,
    request,
  }) => {
    test.setTimeout(480_000);
    const diag = attachDiagnostics(page);
    const actor = getActiveSchoolActor();
    const state = readFlowState();
    const stamp = Date.now().toString().slice(-6);

    let createdTicketId = null;
    let settledPayoutId = null;
    let settledVoided = false;
    let headers = null;

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);
      headers = await getBrowserApiHeaders(page);

      await humanClickSidebar(page, "/dawarat/dashboard");
      await humanClickSidebar(page, "/dawarat/groups");
      const deptCombo = page.getByRole("combobox", { name: /All Departments/i }).first();
      if (await deptCombo.isVisible().catch(() => false)) {
        await humanSelect(page, deptCombo, "");
        await waitForAllLoadingDone(page);
      }

      const targetBtn = state.createdDawaratId
        ? page.locator(`[data-label="dawarat-info-${state.createdDawaratId}"]`).first()
        : page.locator('[data-label^="dawarat-info-"]').first();
      await expect(targetBtn).toBeVisible();
      const attr = await targetBtn.getAttribute("data-label");
      const dawaratId = attr.replace("dawarat-info-", "");

      await humanClick(page, targetBtn);
      const infoDialog = page.locator('[data-label="dawarat-info-dialog"]');
      await expect(infoDialog).toBeVisible();
      await waitForAllLoadingDone(page);

      // 1. Add Ticket with interactive Amphitheater Seat Map selection
      await humanClick(page, page.locator('[data-label="info-add-ticket-btn"]'));
      const ticketDialog = page.locator('[data-label="info-ticket-form-dialog"]');
      await expect(ticketDialog).toBeVisible();
      await humanSelectDropdown(page, ticketDialog, "ticket-student", "", null);

      const seatMap = ticketDialog.locator('[data-label="venue-seat-map"]');
      if (await seatMap.isVisible().catch(() => false)) {
        const freeSeat = seatMap.locator('[data-label^="venue-seat-"]:not([disabled])').first();
        if (await freeSeat.isVisible().catch(() => false)) {
          await humanClick(page, freeSeat);
        }
      }

      const ticketRes = await humanSubmitAndAwait(page, {
        button: ticketDialog.locator('[data-label="ticket-save"]'),
        urlPattern: /\/api\/tickets$/,
        method: "POST",
        expectedStatus: 201,
      });
      const tJson = await ticketRes.json();
      createdTicketId = tJson?.data?.id || tJson?.id;
      expect(createdTicketId).toBeTruthy();

      // 2. Pay the created ticket
      await humanClick(page, infoDialog.locator(`[data-label="info-pay-ticket-${createdTicketId}"]`));
      await humanConfirmAlert(page, `/api/tickets/${createdTicketId}/pay`, "POST", 200);

      // 3. Switch to Dawarat Teacher Payouts tab -> Settle -> 409 double-pay guard -> CSV -> Void
      await humanClick(page, infoDialog.locator('[data-label="dawarat-tab-payouts"]'));
      await waitForAllLoadingDone(page);

      const previewRes = await request.get(
        `${API_URL}/payouts/preview?category=dawarat_teacher&dawarat_id=${dawaratId}`,
        { headers }
      );
      const previewRows = (await previewRes.json())?.data || [];
      const targetTeacher = previewRows.find(
        (r) => Number(r.unpaid_balance || 0) > 0 && Array.isArray(r.unpaid_items) && r.unpaid_items.length > 0
      );

      if (targetTeacher) {
        const settleBtn = infoDialog
          .locator(
            `[data-label="settle-payout-btn-${targetTeacher.recipient_key || targetTeacher.recipient_teacher_id}"]`
          )
          .first();
        await humanClick(page, settleBtn);
        const settleDialog = page.locator('[data-label="settle-dawarat-payout-dialog"]');
        await expect(settleDialog).toBeVisible();
        await humanType(
          page,
          settleDialog.locator('[data-label="dawarat-payout-notes"]'),
          `Dawarat Payout ${stamp}`
        );
        const settleRes = await humanSubmitAndAwait(page, {
          button: settleDialog.locator('[data-label="confirm-settle-payout"]'),
          urlPattern: /\/api\/payouts\/settle$/,
          method: "POST",
          expectedStatus: 201,
        });
        const payout = (await settleRes.json())?.payout;
        settledPayoutId = payout?.id || null;
        expect(settledPayoutId).toBeTruthy();

        // Double-pay 409 Conflict guard
        const dupRes = await request.post(`${API_URL}/payouts/settle`, {
          headers,
          data: {
            category: "dawarat_teacher",
            dawarat_id: dawaratId,
            recipient_key: targetTeacher.recipient_key,
            recipient_type: targetTeacher.recipient_type || "teacher",
            recipient_teacher_id: targetTeacher.recipient_teacher_id,
            recipient_name: targetTeacher.recipient_name,
            payment_method: "cash",
            items: targetTeacher.unpaid_items,
          },
        });
        expect(dupRes.status()).toBe(409);

        // Export History CSV
        const csvPromise = page.waitForResponse(
          (res) => res.url().includes("/api/payouts/export") && res.request().method() === "GET"
        );
        await humanClick(page, infoDialog.locator('[data-label="export-payout-history-csv"]'));
        expect((await csvPromise).status()).toBe(200);

        // Void reversal
        await humanClick(page, infoDialog.locator(`[data-label="void-payout-btn-${settledPayoutId}"]`));
        await humanConfirmAlert(page, `/api/payouts/${settledPayoutId}/void`, "POST", 200);
        settledVoided = true;
      }

      await humanClick(page, infoDialog.locator('[data-label="dialog-close"]').first());

      // 4. Inspect Dawarat Presences & Waiting List views cleanly via Sidebar
      await humanClickSidebar(page, "/dawarat/presences");
      await humanClickSidebar(page, "/dawarat/waiting-list");

      await humanLogout(page);
      diag.assertClean();
    } finally {
      if (settledPayoutId && !settledVoided && headers) {
        await request
          .post(`${API_URL}/payouts/${settledPayoutId}/void`, { headers })
          .catch(() => {});
      }
      if (createdTicketId && headers && !actor.isCustom) {
        await request.delete(`${API_URL}/tickets/${createdTicketId}`, { headers }).catch(() => {});
      }
      diag.dispose();
    }
  });
});
