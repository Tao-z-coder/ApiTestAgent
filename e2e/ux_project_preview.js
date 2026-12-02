async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const result = [];
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 900 });
    for (const view of ['overview', 'apis', 'environment', 'quality']) {
      const response = await page.goto(`${base}/projects/${project}?view=${view}`, { waitUntil: 'networkidle' });
      await page.locator('main h1').first().waitFor();
      const state = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: innerWidth, text: document.querySelector('main')?.textContent?.length || 0 }));
      if (response?.status() !== 200 || state.width > width + 2 || state.text < 40) throw new Error(`${view} ${width}: ${JSON.stringify(state)}`);
      await page.screenshot({ path: `/data/Apitest/e2e/ux-project-${view}-${width}.png`, fullPage: true });
      result.push({ view, width, ...state });
    }
  }
  return result;
}
