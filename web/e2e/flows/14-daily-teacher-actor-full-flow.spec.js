import {
  ACTORS,
  attachDiagnostics,
  expect,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  openHomeOnce,
  smoothScrollPreview,
  test,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 14 — Teacher Actor Complete Daily Flow (Dashboard, Groups, Sessions, Attendance, Exams, Profile Finances)", () => {
  test("Teacher navigates dashboard schedule & payouts, cohorts, sessions, attendance, exams, profile transactions & inbox", async ({
    page,
  }) => {
    test.setTimeout(360_000);
    const diag = attachDiagnostics(page);

    try {
      await openHomeOnce(page);
      await humanLogin(page, ACTORS.teacher1.email, ACTORS.teacher1.password);

      // 1. Cohorts & Group Detail
      await humanClickSidebar(page, "/groups");
      const firstGroupRow = page.locator('[data-label="groups-table"] tbody tr').first();
      if (await firstGroupRow.isVisible().catch(() => false)) {
        const infoLink = firstGroupRow.locator('a[href^="/groups/"]').first();
        if (await infoLink.isVisible().catch(() => false)) {
          await humanClick(page, infoLink);
          await smoothScrollPreview(page);
        }
      }

      // 2. Sessions Schedule
      await humanClickSidebar(page, "/sessions");

      // 3. Attendance Sheets & New Presence Dialog preview
      await humanClickSidebar(page, "/attendance");
      const newPresenceBtn = page.locator('[data-label="presence-new-btn"]');
      if (await newPresenceBtn.isVisible().catch(() => false)) {
        await humanClick(page, newPresenceBtn);
        const dialog = page.locator('[data-label="presence-sessions-dialog"]');
        await expect(dialog).toBeVisible();
        await waitForAllLoadingDone(page);
        await humanClick(page, dialog.locator('[data-label="dialog-close"]').first());
      }

      // 4. Online Exams list
      await humanClickSidebar(page, "/exams");

      // 5. Teacher Profile (Transactions chart / Payout history), Inbox, Settings
      await humanClickSidebar(page, "/profile");
      await humanClickSidebar(page, "/inbox");
      await humanClickSidebar(page, "/settings");

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
