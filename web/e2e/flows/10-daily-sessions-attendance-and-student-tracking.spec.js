import {
  attachDiagnostics,
  expect,
  getActiveSchoolActor,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  humanSelect,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  readFlowState,
  smoothScrollPreview,
  test,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 10 — Daily Sessions, Attendance Tracking, Debt Status & Stop Group Settlement", () => {
  test("Create Presence Sheet, mark/remove/re-mark attendance, inspect Principal Desk stats, monthly payments, checkouts & stop group settlement", async ({
    page,
  }) => {
    test.setTimeout(480_000);
    const diag = attachDiagnostics(page);
    const actor = getActiveSchoolActor();
    const state = readFlowState();
    const targetStudentName = state.flowStudentFirst || "Lina";
    const targetTeacherHint = state.teacher1First || "Amine";

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      // 1. Attendance (/attendance): Create Presence Sheet & Mark Present -> Remove -> Re-Mark
      await humanClickSidebar(page, "/attendance");
      await humanClick(page, page.locator('[data-label="presence-new-btn"]'));
      const presenceDialog = page.locator('[data-label="presence-sessions-dialog"]');
      await expect(presenceDialog).toBeVisible();
      await waitForAllLoadingDone(page);

      const sessionEvent = presenceDialog
        .locator(".fc-event", { hasText: targetTeacherHint })
        .first();
      if (await sessionEvent.isVisible().catch(() => false)) {
        const pRes = await humanSubmitAndAwait(page, {
          button: sessionEvent,
          urlPattern: "/api/attendance/presence",
          method: "POST",
          expectedStatus: 200,
          afterFillPause: 0,
        });
        const presenceId = (await pRes.json())?.id;
        await humanClick(page, presenceDialog.locator('[data-label="dialog-close"]'));

        if (presenceId) {
          const sheetCard = page.locator(`[data-label="presence-sheet-${presenceId}"]`);
          await expect(sheetCard).toBeVisible();
          const checkbox = state.flowStudentId
            ? sheetCard.locator(`[data-label="presence-checkbox-${state.flowStudentId}"]`)
            : sheetCard.locator('[data-label^="presence-checkbox-"]').first();

          if (await checkbox.isVisible().catch(() => false)) {
            await humanSubmitAndAwait(page, {
              button: checkbox,
              urlPattern: "/api/attendance/mark/presence",
              method: "POST",
              expectedStatus: 200,
              afterFillPause: 0,
            });
            await humanSubmitAndAwait(page, {
              button: checkbox,
              urlPattern: "/api/attendance/remove/presence",
              method: "POST",
              expectedStatus: 200,
              afterFillPause: 0,
            });
            await humanSubmitAndAwait(page, {
              button: checkbox,
              urlPattern: "/api/attendance/mark/presence",
              method: "POST",
              expectedStatus: 200,
              afterFillPause: 0,
            });
          }
        }
      } else {
        await humanClick(page, presenceDialog.locator('[data-label="dialog-close"]'));
      }

      // 2. Principal Desk: Student Stats, Monthly Payments, Checkouts History, Attendance Log & Stop Settlement
      await humanClick(page, page.locator('header a[href="/principal-desk"]').first());
      await page.waitForURL((u) => u.pathname === "/principal-desk", { timeout: 25_000 });
      await smoothScrollPreview(page);

      await humanType(page, page.locator('[data-label="desk-students-search"]'), targetStudentName);
      await humanClick(
        page,
        page.locator('[data-label="desk-student-row"]', { hasText: targetStudentName }).first()
      );
      await waitForAllLoadingDone(page);

      const studentPanel = page.locator('[data-label="desk-student-tables-panel"]');
      await expect(studentPanel).toBeVisible();
      await expect(studentPanel.locator('[data-label="desk-enrolled-groups-table"]')).toBeVisible();

      await humanClick(page, studentPanel.locator('[data-label="desk-tab-monthly-payments"]'));
      await humanClick(page, studentPanel.locator('[data-label="desk-tab-checkouts-history"]'));
      await expect(
        studentPanel.locator('[data-label="desk-checkouts-history-table"]')
      ).toBeVisible();
      await humanClick(page, studentPanel.locator('[data-label="desk-tab-attendance-log"]'));

      // Stop group settlement dialog (explore partial/waive/keep_debt -> settle cleanly if custom school)
      const stopBtn = studentPanel.locator('[data-label^="desk-stop-group-"]').first();
      if (await stopBtn.isVisible().catch(() => false)) {
        await humanClick(page, stopBtn);
        const stopDialog = page.locator('[data-label="desk-stop-settlement-dialog"]');
        await expect(stopDialog).toBeVisible();
        await humanSelect(page, stopDialog.locator('[data-label="desk-stop-mode-select"]'), "pay_partial");
        await expect(
          stopDialog.locator('[data-label="desk-stop-partial-amount-input"]')
        ).toBeVisible();
        await humanSelect(page, stopDialog.locator('[data-label="desk-stop-mode-select"]'), "waive_all");
        await humanSelect(page, stopDialog.locator('[data-label="desk-stop-bearer-select"]'), "both");
        await humanSelect(page, stopDialog.locator('[data-label="desk-stop-mode-select"]'), "keep_debt");
        if (actor.isCustom) {
          await humanSubmitAndAwait(page, {
            button: stopDialog.locator('[data-label="desk-stop-confirm-btn"]'),
            urlPattern: /\/api\/principal-desk\/students\/[^/]+\/groups\/.+\/stop$/,
            method: "POST",
            expectedStatus: 200,
          });
        } else {
          await humanClick(page, stopDialog.locator('[data-label="dialog-close"]').first());
        }
      }

      await humanClick(page, page.locator('[data-label="close-principal-desk"]'));
      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
