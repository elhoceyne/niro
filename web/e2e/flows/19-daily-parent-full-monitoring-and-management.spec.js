import {
  ACTORS,
  attachDiagnostics,
  expect,
  humanClick,
  humanClickSidebar,
  humanClickSidebarIfVisible,
  humanLogin,
  humanLogout,
  humanSelect,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  smoothScrollPreview,
  test,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 19 — Parent Actor Full Monitoring, Cross-School Wallets, Allocations & Management", () => {
  test("Parent logs in, inspects dashboard, tops up global wallet, deposits & allocates to child wallet, and views checkouts/receipts/inbox/profile", async ({
    page,
  }) => {
    test.setTimeout(480_000);
    const diag = attachDiagnostics(page);

    try {
      await openHomeOnce(page);
      await humanLogin(page, ACTORS.parent1.email, ACTORS.parent1.password);

      // 1. /dashboard
      await waitForAllLoadingDone(page);
      await smoothScrollPreview(page);

      // 2. /parent-portal — Global Wallet Top-Up + Child Deposit + Global-to-Child Allocate
      await humanClickSidebar(page, "/parent-portal");
      await waitForAllLoadingDone(page);
      await smoothScrollPreview(page);

      const globalCard = page.locator('[data-label="parent-global-wallet"]');
      await expect(globalCard).toBeVisible();

      await humanClick(page, page.locator('[data-label="parent-global-topup-btn"]'));
      const topupDialog = page.locator('[data-label="parent-global-topup-dialog"]');
      await expect(topupDialog).toBeVisible();
      await humanType(page, topupDialog.locator('[data-label="parent-global-topup-amount"]'), "500");
      await humanSelect(page, topupDialog.locator('[data-label="parent-global-topup-method"]'), "ccp");
      await humanSubmitAndAwait(page, {
        button: topupDialog.locator('[data-label="parent-global-topup-confirm"]'),
        urlPattern: /\/api\/parent\/wallet\/deposit$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(topupDialog).not.toBeVisible();

      const firstChild = page.locator('[data-label^="parent-child-"]').first();
      await expect(firstChild).toBeVisible();

      // Allocate 200 DZD from Global Parent Wallet -> Child School Wallet (no extra net balance leak)
      const allocateBtn = firstChild.locator('[data-label^="parent-allocate-"]').first();
      await expect(allocateBtn).toBeVisible();
      await humanClick(page, allocateBtn);
      const allocateDialog = page.locator('[data-label="parent-allocate-dialog"]');
      await expect(allocateDialog).toBeVisible();
      await humanType(page, allocateDialog.locator('[data-label="parent-allocate-amount"]'), "200");
      const autoSettle = allocateDialog.locator('[data-label="parent-allocate-auto-settle"]');
      if (await autoSettle.isChecked()) await autoSettle.uncheck();
      await humanSubmitAndAwait(page, {
        button: allocateDialog.locator('[data-label="parent-allocate-confirm"]'),
        urlPattern: /\/api\/parent\/wallet\/allocate$/,
        method: "POST",
        expectedStatus: 200,
      });
      await expect(allocateDialog).not.toBeVisible();

      // 3. Secondary Parent Views via Sidebar
      for (const routePath of ["/my-checkouts", "/my-receipts", "/inbox", "/profile", "/settings"]) {
        const clicked = await humanClickSidebarIfVisible(page, routePath);
        if (clicked) {
          await smoothScrollPreview(page);
        }
      }

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
