async (page) => {
  const base = 'http://152.136.19.189:30002';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const run = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  const caseId = '9cc633ad-5fc0-3d47-be50-5765ab006fe7';
  const routes = [
    ['workspace', '/', '.workbench-priority'],
    ['project', `/projects/${project}?view=overview`, '.workspace-summary'],
    ['document', `/projects/${project}?view=apis`, '.api-catalog'],
    ['environment', `/projects/${project}?view=environment`, '.env-layout'],
    ['plans', '/tasks?view=plans', '.plan-list'],
    ['run', `/tasks/${run}?view=run`, '.task-monitor-panel'],
    ['report', `/tasks/${run}?view=results`, '.report-outcome'],
    ['failure', `/tasks/${run}?view=diagnosis&case=${caseId}`, '.diagnosis-summary'],
    ['ai', `/tasks/${run}?view=diagnosis&case=${caseId}`, '.ai-sections'],
  ];
  await page.setViewportSize({ width: 1440, height: 900 });
  const measures = [];
  for (const [name, route, contentSelector] of routes) {
    const started = Date.now();
    const response = await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.locator('main h1').first().waitFor();
    const readyMs = Date.now() - started;
    await page.locator(contentSelector).first().waitFor();
    measures.push({ name, status: response?.status(), readyMs, contentReadyMs: Date.now() - started,
      h1: await page.locator('main h1').first().innerText() });
  }
  return { navItems: await page.locator('.sidebar-nav .nav-item').count(), measures };
}
