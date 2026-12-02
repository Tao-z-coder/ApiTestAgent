async (page) => {
  const base = 'http://152.136.19.189:30002';
  const routes = [
    ['workspace', '/'],
    ['project', '/projects/ffa52ca7-ab26-4b8e-9851-4b9fa0352080'],
    ['document', '/documents/40801d77-651d-410b-8b52-0eca66db9c93'],
    ['environment', '/environments'],
    ['plans', '/plans'],
    ['run', '/runs/60c1d89f-dcb9-463e-abc7-bfe4c44f07da'],
    ['report', '/report/60c1d89f-dcb9-463e-abc7-bfe4c44f07da'],
    ['failure', '/report/60c1d89f-dcb9-463e-abc7-bfe4c44f07da/failures/9cc633ad-5fc0-3d47-be50-5765ab006fe7'],
    ['ai', '/ai-analysis?runId=60c1d89f-dcb9-463e-abc7-bfe4c44f07da&caseId=9cc633ad-5fc0-3d47-be50-5765ab006fe7'],
  ];
  const measures = [];
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [name, route] of routes) {
    const started = Date.now();
    const response = await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.locator('main h1').first().waitFor();
    measures.push({ name, status: response?.status(), readyMs: Date.now() - started,
      h1: await page.locator('main h1').first().innerText() });
    await page.screenshot({ path: `/data/Apitest/e2e/ux-baseline-${name}-1440.png`, fullPage: true });
  }
  for (const [name, route] of routes.filter(([name]) => ['workspace','document','report','failure'].includes(name))) {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `/data/Apitest/e2e/ux-baseline-${name}-375.png`, fullPage: true });
  }
  return { navItems: await page.locator('.sidebar-nav .nav-item').count(), measures };
}
