async (page) => {
  const base = 'http://127.0.0.1:30012';
  const runId = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  const screens = [];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/report/${runId}`, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: '查看证据 →' }).first().click();
  await page.waitForURL(/\/failures\//);
  await page.getByRole('heading', { name: '失败用例详情' }).waitFor();
  const caseId = page.url().split('/').pop();
  if (!(await page.locator('main').innerText()).includes('ST101')) throw new Error('failure detail lacks deterministic evidence');
  await page.screenshot({ path: '/data/Apitest/e2e/enterprise-ui-failure.png', fullPage: true });
  await page.getByRole('link', { name: 'AI 辅助分析 →' }).click();
  await page.waitForURL(/\/ai-analysis\?/);
  await page.getByRole('heading', { name: 'AI 缺陷分析' }).waitFor();
  await page.getByText('分析历史').waitFor();
  await page.getByText('模型正在分析，页面刷新后仍可查看状态…').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => undefined);
  const aiText = await page.locator('main').innerText();
  if (!aiText.includes('deepseek-flash') || !aiText.includes('测试证据')) throw new Error('persisted AI result not visible');
  const selectedProject = await page.getByRole('combobox', { name: '当前项目' }).inputValue();
  if (selectedProject !== 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080') throw new Error('report project context mismatch');
  await page.screenshot({ path: '/data/Apitest/e2e/enterprise-ui-ai.png', fullPage: true });
  await page.reload({ waitUntil: 'networkidle' });
  if (!(await page.locator('main').innerText()).includes('测试证据')) throw new Error('AI result did not survive refresh');
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 812 });
    for (const route of ['/', '/projects', '/documents', '/plans', '/plans/new', '/runs', '/reports', `/report/${runId}`, `/report/${runId}/failures/${caseId}`, '/ai-analysis']) {
      await page.goto(base + route, { waitUntil: 'networkidle' });
      const layout = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: window.innerWidth, content: document.querySelector('main')?.textContent?.length || 0 }));
      if (layout.scroll > layout.viewport + 2) throw new Error(`horizontal overflow ${route} at ${width}: ${layout.scroll}`);
      if (layout.content < 20) throw new Error(`blank page ${route} at ${width}`);
      screens.push({ width, route, ...layout });
      if (width === 375 && ['/plans/new', '/reports', '/ai-analysis'].includes(route)) {
        await page.screenshot({ path: `/data/Apitest/e2e/enterprise-ui-mobile-${route.replaceAll('/', '') || 'home'}.png`, fullPage: true });
      }
    }
  }
  return { runId, caseId, aiPersistedAfterRefresh: true, screens: screens.length, overflow: false };
}
