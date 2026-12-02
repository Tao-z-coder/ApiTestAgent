async (page) => {
  const base = 'http://127.0.0.1:30012';
  const runId = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  const caseId = '9cc633ad-5fc0-3d47-be50-5765ab006fe7';
  const defectId = '54f08e07-e7ce-40f9-aabb-e22d8fd3d7b0';
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const result = [];
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 900 });
    for (const view of ['definition','run','results','diagnosis','regression']) {
      const extra = view === 'diagnosis' ? `&case=${caseId}` : view === 'regression' ? `&defect=${defectId}` : '';
      const response = await page.goto(`${base}/tasks/${runId}?view=${view}${extra}`, { waitUntil: 'networkidle' });
      await page.locator('.task-masthead h1').waitFor();
      const state = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth, text: document.querySelector('main')?.textContent?.length || 0 }));
      if (response?.status() !== 200 || state.scroll > width + 2 || state.text < 70) throw new Error(`${view}@${width} ${JSON.stringify(state)}`);
      await page.screenshot({ path: `/data/Apitest/e2e/ux-task-${view}-${width}.png`, fullPage: true });
      result.push({ view, width, ...state });
    }
  }
  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  return result;
}
