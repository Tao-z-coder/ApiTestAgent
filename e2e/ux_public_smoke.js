async (page) => {
  const base = 'http://152.136.19.189:30002';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const runId = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  const caseId = '9cc633ad-5fc0-3d47-be50-5765ab006fe7';
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const routes = ['/', `/projects/${project}?view=apis`, `/projects/${project}?view=environment`, '/tasks?view=plans',
    `/tasks/${runId}?view=definition`, `/tasks/${runId}?view=run`, `/tasks/${runId}?view=results`,
    `/tasks/${runId}?view=diagnosis&case=${caseId}`, `/tasks/${runId}?view=regression`];
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      const response = await page.goto(base + route, { waitUntil: 'networkidle' });
      const geometry = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, main: document.querySelector('.app-main')?.scrollWidth || 0, client: document.querySelector('.app-main')?.clientWidth || 0, text: document.querySelector('main')?.textContent?.length || 0 }));
      if (response?.status() !== 200 || geometry.doc > width + 2 || geometry.main > geometry.client + 2 || geometry.text < 40)
        throw new Error(`${route} @${width}: ${JSON.stringify({ status: response?.status(), ...geometry })}`);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/tasks/${runId}?view=results`, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: '查看证据 →' }).first().click();
  await page.waitForURL(/view=diagnosis&case=/);
  await page.locator('.ai-sections article').first().waitFor();
  const aiSections = await page.locator('.ai-sections article').count();
  await page.goto(`${base}/projects/6252a115-6bb2-4c91-8906-544230bd51ce`, { waitUntil: 'networkidle' });
  await page.goto(`${base}/tasks?view=plans`, { waitUntil: 'networkidle' });
  const row = page.locator('.plan-row').filter({ has: page.locator('a[href="/plans/a896b601-65f2-4dd3-a4ef-d09ac190ae76/edit"]') });
  await row.getByRole('button', { name: '执行' }).click();
  await page.waitForURL(/\/tasks\/[0-9a-f-]{36}\?view=run$/);
  const startedId = new URL(page.url()).pathname.split('/').pop();
  let result;
  for (let attempt = 0; attempt < 40; attempt++) {
    result = await (await page.request.get(`${base}/api/runs/${startedId}`)).json();
    if (!['queued','running'].includes(result.status)) break;
    await page.waitForTimeout(1000);
  }
  if (result.status !== 'passed' || result.generatedCases < 1) throw new Error(`public run failed: ${result.status}`);
  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  await page.screenshot({ path: '/data/Apitest/e2e/ux-public-task-run.png', fullPage: true });
  return { checkedRouteStates: routes.length * 2, navItems: await page.locator('.sidebar-nav .nav-item').count(),
    aiSections, publicSafeRunId: startedId, publicSafeRunStatus: result.status, generatedCases: result.generatedCases };
}
