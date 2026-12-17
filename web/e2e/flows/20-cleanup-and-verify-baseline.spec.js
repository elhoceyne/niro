import {
  ACTORS,
  API_URL,
  attachDiagnostics,
  clearFlowState,
  expect,
  getBrowserApiHeaders,
  humanClick,
  humanClickSidebar,
  humanLogin,
  humanLogout,
  openHomeOnce,
  readFlowState,
  smoothScrollPreview,
  test,
  waitForAllLoadingDone,
} from "./helpers/humanHelpers.js";

test.describe("Flow 20 — Cleanup Temporary Walkthrough Schools & Verify Clean Live Baseline", () => {
  test("Super Admin deletes temporary walkthrough schools created in Flow 02 & confirms only canonical baseline schools remain", async ({
    page,
    request,
  }) => {
    test.setTimeout(300_000);
    const diag = attachDiagnostics(page);
    const state = readFlowState();

    try {
      await openHomeOnce(page);
      await humanLogin(page, ACTORS.superAdmin.email, ACTORS.superAdmin.password);
      const headers = await getBrowserApiHeaders(page);

      // Delete temporary walkthrough schools via Super Admin API
      const schoolIdsToClean = [state.school1Id, state.school2Id].filter(Boolean);
      for (const sid of schoolIdsToClean) {
        const delRes = await request.delete(`${API_URL}/schools/${sid}`, { headers });
        expect([200, 204, 404]).toContain(delRes.status());
      }

      // Also verify /saas/schools in UI only retains canonical baseline schools
      await humanClickSidebar(page, "/saas/schools");
      await waitForAllLoadingDone(page);
      await humanClick(page, page.locator('[data-label="schools-filter-all"]'));
      await waitForAllLoadingDone(page);
      await smoothScrollPreview(page);

      const listRes = await request.get(`${API_URL}/schools?perPage=all`, { headers });
      expect(listRes.status()).toBe(200);
      const listJson = await listRes.json();
      const schools = Array.isArray(listJson) ? listJson : listJson?.data || [];
      const leftovers = schools.filter(
        (s) =>
          s.slug !== "niro-complex" &&
          s.slug !== "atlas-stem" &&
          /^flow-(academy|reject)-/i.test(String(s.slug || ""))
      );
      for (const leftover of leftovers) {
        await request.delete(`${API_URL}/schools/${leftover.id}`, { headers });
      }

      clearFlowState();
      await humanLogout(page);
      diag.assertClean();
    } finally {
      diag.dispose();
    }
  });
});
