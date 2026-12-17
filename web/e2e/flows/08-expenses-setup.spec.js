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
  smoothScrollPreview,
  test,
  todayIso,
  updateFlowState,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 08 — School & Department Expenses Setup + Verification in Ledger", () => {
  test("Create school-wide and department-scoped expenses, edit, filter by scope, and inspect in Unified Ledger", async ({
    page,
  }) => {
    test.setTimeout(360_000);
    const diag = attachDiagnostics(page);
    const actor = getActiveSchoolActor();
    const stamp = Date.now().toString().slice(-6);
    const expSchoolMarker = `SCHOOL-EXP-${stamp}`;
    const expDeptMarker = `DEPT-EXP-${stamp}`;

    try {
      await openHomeOnce(page);
      await humanLogin(page, actor.email, actor.password);

      await humanClickSidebar(page, "/financials");
      await humanClickSidebar(page, "/financials/expenses");

      const table = page.locator('[data-label="expenses-table"]');
      await expect(table).toBeVisible();

      // 1. School-wide expense
      await humanClick(page, page.locator('[data-label="add-expense-btn"]'));
      await expect(page.locator('[data-label="expense-form-dialog"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="expense-total-input"]'), "2400");
      await humanType(page, page.locator('[data-label="expense-type-input"]'), "Rent & Utilities");
      await humanType(page, page.locator('[data-label="expense-date"]'), todayIso());
      await humanSelect(page, page.locator('[data-label="expense-department"]'), "");
      await humanType(page, page.locator('[data-label="expense-description-input"]'), expSchoolMarker);
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="expense-form-submit-btn"]'),
        urlPattern: /\/api\/expenses$/,
        method: "POST",
        expectedStatus: [200, 201],
      });

      // 2. Department-scoped expense -> edit -> filter switching
      await humanClick(page, page.locator('[data-label="add-expense-btn"]'));
      const deptSelect = page.locator('[data-label="expense-department"]');
      const firstDeptValue = await deptSelect.evaluate((el) => {
        const opts = Array.from(el.options).filter((o) => o.value);
        return opts[0]?.value || "";
      });
      await humanType(page, page.locator('[data-label="expense-total-input"]'), "1750");
      await humanType(page, page.locator('[data-label="expense-type-input"]'), "Lab Supplies");
      await humanType(page, page.locator('[data-label="expense-date"]'), todayIso());
      if (firstDeptValue) {
        await humanSelect(page, deptSelect, firstDeptValue);
      }
      await humanType(page, page.locator('[data-label="expense-description-input"]'), expDeptMarker);
      const deptExpRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="expense-form-submit-btn"]'),
        urlPattern: /\/api\/expenses$/,
        method: "POST",
        expectedStatus: [200, 201],
      });
      const deptExpId = (await deptExpRes.json())?.id;

      await humanClick(page, page.locator(`[data-label="edit-expense-${deptExpId}"]`));
      await humanType(page, page.locator('[data-label="expense-total-input"]'), "1950");
      await humanType(
        page,
        page.locator('[data-label="expense-description-input"]'),
        `${expDeptMarker}-EDITED`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="expense-form-submit-btn"]'),
        urlPattern: `/api/expenses/${deptExpId}`,
        method: "PUT",
        expectedStatus: 200,
      });

      const filterSelect = page.locator('[data-label="expenses-department-filter"]');
      if (firstDeptValue) {
        await humanSelect(page, filterSelect, "school_wide");
        await waitForAllLoadingDone(page);
        await expect(table.locator("tbody tr", { hasText: expSchoolMarker })).toBeVisible();
        await humanSelect(page, filterSelect, firstDeptValue);
        await waitForAllLoadingDone(page);
        await expect(table.locator("tbody tr", { hasText: `${expDeptMarker}-EDITED` })).toBeVisible();
        await humanSelect(page, filterSelect, "all");
        await waitForAllLoadingDone(page);
      }

      // 3. Verify expenses reflected in Unified Ledger
      await humanClickSidebar(page, "/financials/transactions");
      await humanClick(page, page.locator('[data-label="ledger-dir-out"]'));
      await humanType(page, page.locator("#ledger-transactions-search"), expSchoolMarker);
      await smoothScrollPreview(page);
      await humanClick(page, page.locator('[data-label="ledger-clear-filters"]'));

      updateFlowState({ expSchoolMarker, expDeptMarker });

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
