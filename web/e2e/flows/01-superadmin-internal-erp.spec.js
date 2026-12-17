import {
  ACTORS,
  API_URL,
  attachDiagnostics,
  expect,
  getBrowserApiHeaders,
  getSuperAdminToken,
  humanClick,
  humanClickSidebar,
  humanConfirmAlert,
  humanLogin,
  humanLogout,
  humanPause,
  humanSelect,
  humanSubmitAndAwait,
  humanType,
  openHomeOnce,
  smoothScrollPreview,
  test,
  HUMAN_AFTER_NAV_MS,
} from "./helpers/humanHelpers.js";

test.describe("Flow 01 — Super Admin Internal ERP & Scoped Niro Team (Only Super Admin + Staff)", () => {
  test("Super Admin manages Platform Wallet, Plans, Expenses & Employees, then Scoped Employee logs in via UI", async ({
    page,
    request,
  }) => {
    test.setTimeout(600_000);
    const diag = attachDiagnostics(page);
    const stamp = Date.now().toString().slice(-6);
    const planCode = `erp_${stamp}`;
    const planName = `ERP Plan ${stamp}`;
    const empEmail = `niro.staff.${stamp}@niro.test`;
    const empPass = "NiroStaff123!";
    let createdPlanId = null;
    let createdEmpId = null;
    let salaryExpId = null;
    let tempExpId = null;
    let superAdminHeaders = null;

    try {
      await openHomeOnce(page);
      await humanLogin(page, ACTORS.superAdmin.email, ACTORS.superAdmin.password);
      superAdminHeaders = await getBrowserApiHeaders(page);

      // Verify Executive Hub KPIs & chart overview
      await expect(page.locator('[data-label="kpi-total-schools"]')).toBeVisible();
      await humanClickSidebar(page, "/saas/platform");

      await expect(page.locator('[data-label="niro-platform-wallet-kpi"]')).toBeVisible();
      await expect(page.locator('[data-label="niro-financial-charts"]')).toBeVisible();

      // 1. Platform Wallet: Credit +1000 then Debit -1000 reversal (net 0) + Ledger filter
      await humanClick(page, page.locator('[data-label="niro-wallet-adjust-btn"]'));
      await expect(page.locator('[data-label="niro-wallet-dialog"]')).toBeVisible();
      await humanSelect(page, page.locator('[data-label="niro-wallet-direction"]'), "in");
      await humanType(page, page.locator('[data-label="niro-wallet-amount"]'), "1000");
      await humanType(
        page,
        page.locator('[data-label="niro-wallet-notes"]'),
        `Capital Deposit ${stamp}`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-wallet-save"]'),
        urlPattern: "/api/saas/platform/wallet/adjust",
        method: "POST",
        expectedStatus: 201,
      });

      await humanClick(page, page.locator('[data-label="niro-wallet-adjust-btn"]'));
      await humanSelect(page, page.locator('[data-label="niro-wallet-direction"]'), "out");
      await humanType(page, page.locator('[data-label="niro-wallet-amount"]'), "1000");
      await humanType(
        page,
        page.locator('[data-label="niro-wallet-notes"]'),
        `Capital Reversal ${stamp}`
      );
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-wallet-save"]'),
        urlPattern: "/api/saas/platform/wallet/adjust",
        method: "POST",
        expectedStatus: 201,
      });

      await humanSelect(
        page,
        page.locator('[data-label="niro-ledger-type-filter"]'),
        "platform_wallet_deposit"
      );
      await expect(page.locator('[data-label="niro-platform-ledger-table"]')).toContainText(
        `Capital Deposit ${stamp}`
      );
      await humanSelect(page, page.locator('[data-label="niro-ledger-type-filter"]'), "all");

      // 2. Subscription Plans CRUD (Create -> Edit -> Toggle -> Delete)
      await humanClick(page, page.locator('[data-label="niro-new-plan-btn"]'));
      await expect(page.locator('[data-label="niro-plan-dialog"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="niro-plan-code"]'), planCode);
      await humanType(page, page.locator('[data-label="niro-plan-name"]'), planName);
      await humanType(page, page.locator('[data-label="niro-plan-monthly"]'), "42000");
      await humanType(page, page.locator('[data-label="niro-plan-discount"]'), "20");
      await humanType(page, page.locator('[data-label="niro-plan-depts"]'), "5");
      await humanType(page, page.locator('[data-label="niro-plan-students"]'), "1000");

      const planRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-plan-save"]'),
        urlPattern: "/api/saas/platform/plans",
        method: "POST",
        expectedStatus: 201,
      });
      createdPlanId = (await planRes.json())?.plan?.id || null;
      expect(createdPlanId).toBeTruthy();

      await humanClick(page, page.locator('[data-label="niro-tab-plans"]'));
      await smoothScrollPreview(page);
      await expect(page.locator('[data-label="niro-plans-table"]')).toContainText(planName);

      await humanClick(page, page.locator(`[data-label="niro-edit-plan-${createdPlanId}"]`));
      await humanType(page, page.locator('[data-label="niro-plan-name"]'), `${planName} Pro`);
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-plan-save"]'),
        urlPattern: `/api/saas/platform/plans/${createdPlanId}`,
        method: "PUT",
        expectedStatus: 200,
      });

      await humanSubmitAndAwait(page, {
        button: page.locator(`[data-label="niro-toggle-plan-${createdPlanId}"]`),
        urlPattern: `/api/saas/platform/plans/${createdPlanId}`,
        method: "PUT",
        expectedStatus: 200,
        afterFillPause: 0,
      });

      await humanClick(page, page.locator(`[data-label="niro-delete-plan-${createdPlanId}"]`));
      await humanConfirmAlert(page, `/api/saas/platform/plans/${createdPlanId}`, "DELETE", 200);
      createdPlanId = null;

      // 3. Create Scoped Niro Platform Employee (assigned ONLY to Niro Flagship Complex)
      await humanClick(page, page.locator('[data-label="niro-new-employee-btn"]'));
      await expect(page.locator('[data-label="niro-employee-dialog"]')).toBeVisible();
      await humanType(page, page.locator('[data-label="niro-emp-firstname"]'), "Rania");
      await humanType(page, page.locator('[data-label="niro-emp-lastname"]'), `Khelifa${stamp}`);
      await humanType(page, page.locator('[data-label="niro-emp-email"]'), empEmail);
      await humanType(page, page.locator('[data-label="niro-emp-password"]'), empPass);

      const niroLabel = page
        .locator('[data-label="niro-employee-dialog"] label', { hasText: /Niro Flagship Complex/i })
        .first();
      await humanClick(page, niroLabel.locator('input[type="checkbox"]'));

      const empRes = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-emp-save"]'),
        urlPattern: "/api/saas/platform/employees",
        method: "POST",
        expectedStatus: 201,
      });
      createdEmpId = (await empRes.json())?.employee?.id || null;
      expect(createdEmpId).toBeTruthy();

      await humanClick(page, page.locator('[data-label="niro-tab-employees"]'));
      await expect(page.locator('[data-label="niro-employees-table"]')).toContainText(empEmail);

      await humanClick(page, page.locator(`[data-label="niro-assign-emp-${createdEmpId}"]`));
      await expect(page.locator('[data-label="niro-assign-dialog"]')).toBeVisible();
      await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-assign-save"]'),
        urlPattern: `/api/saas/platform/employees/${createdEmpId}/assignments`,
        method: "PUT",
        expectedStatus: 200,
      });

      // 4. Platform Expenses (Recurring Salary + Disposable Pending Expense Delete)
      await humanClick(page, page.locator('[data-label="niro-new-expense-btn"]'));
      await humanType(
        page,
        page.locator('[data-label="niro-expense-title"]'),
        `Salary ${stamp}`
      );
      await humanSelect(page, page.locator('[data-label="niro-expense-category"]'), "salary");
      await humanSelect(page, page.locator('[data-label="niro-expense-recurrence"]'), "monthly");
      await humanType(page, page.locator('[data-label="niro-expense-amount"]'), "15000");
      await humanSelect(page, page.locator('[data-label="niro-expense-status"]'), "pending");
      await humanSelect(page, page.locator('[data-label="niro-expense-employee"]'), createdEmpId);
      const exp1Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-expense-save"]'),
        urlPattern: "/api/saas/platform/expenses",
        method: "POST",
        expectedStatus: 201,
      });
      salaryExpId = (await exp1Res.json())?.expense?.id || null;

      await humanClick(page, page.locator('[data-label="niro-new-expense-btn"]'));
      await humanType(
        page,
        page.locator('[data-label="niro-expense-title"]'),
        `Temp Infra ${stamp}`
      );
      await humanType(page, page.locator('[data-label="niro-expense-amount"]'), "3000");
      await humanSelect(page, page.locator('[data-label="niro-expense-status"]'), "pending");
      const exp2Res = await humanSubmitAndAwait(page, {
        button: page.locator('[data-label="niro-expense-save"]'),
        urlPattern: "/api/saas/platform/expenses",
        method: "POST",
        expectedStatus: 201,
      });
      tempExpId = (await exp2Res.json())?.expense?.id || null;

      await humanClick(page, page.locator('[data-label="niro-tab-expenses"]'));
      await smoothScrollPreview(page);
      await humanClick(page, page.locator(`[data-label="niro-delete-expense-${tempExpId}"]`));
      await humanConfirmAlert(page, `/api/saas/platform/expenses/${tempExpId}`, "DELETE", 200);
      tempExpId = null;

      await humanLogout(page);

      // 5. Actor #2: Scoped Niro Platform Employee logs in and verifies assigned-only client scope
      await humanLogin(page, empEmail, empPass);
      await humanClickSidebar(page, "/saas/platform");
      await expect(page.locator('[data-label="niro-scope-badge"]')).toBeVisible();
      await humanClick(page, page.locator('[data-label="niro-tab-clients"]'));
      await expect(page.locator('[data-label="niro-clients-table"]')).toContainText(
        /Niro Flagship Complex/i
      );
      await expect(page.locator('[data-label="niro-clients-table"]')).not.toContainText(
        /Atlas STEM Academy/i
      );
      await humanPause(page, HUMAN_AFTER_NAV_MS);

      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
      let headers = superAdminHeaders;
      if (!headers?.Authorization || headers.Authorization === "Bearer null") {
        const token = await getSuperAdminToken(request);
        if (token) {
          headers = { Authorization: `Bearer ${token}`, Accept: "application/json" };
        }
      }
      if (headers?.Authorization && headers.Authorization !== "Bearer null") {
        if (tempExpId) {
          await request
            .delete(`${API_URL}/saas/platform/expenses/${tempExpId}`, { headers })
            .catch(() => {});
        }
        if (salaryExpId) {
          await request
            .delete(`${API_URL}/saas/platform/expenses/${salaryExpId}`, { headers })
            .catch(() => {});
        }
        if (createdPlanId) {
          await request
            .delete(`${API_URL}/saas/platform/plans/${createdPlanId}`, { headers })
            .catch(() => {});
        }
        if (createdEmpId) {
          await request
            .delete(`${API_URL}/saas/platform/employees/${createdEmpId}`, { headers })
            .catch(() => {});
        }
      }
    }
  });
});
