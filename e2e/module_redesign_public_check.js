async (page) => {
  const base = 'http://152.136.19.189:30002';
  const modules = [
    ['/', '工作台', '测试工作台'],
    ['/projects', '项目管理', '项目管理'],
    ['/documents', '接口资产', '接口资产'],
    ['/environments', '测试环境', '测试环境'],
    ['/plans', '测试计划', '测试计划'],
    ['/runs', '执行中心', '执行中心'],
    ['/reports', '测试报告', '测试报告'],
    ['/defects', '缺陷管理', '缺陷管理'],
    ['/ai-analysis', 'AI 分析', 'AI 分析'],
  ];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const checks = [];
  const populatedProject = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.getByRole('combobox', { name: '当前项目' }).selectOption(populatedProject);
  for (const width of [1440, 1024, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [route, label, heading] of modules) {
      const response = await page.goto(base + route, { waitUntil: 'networkidle' });
      await page.getByRole('heading', { level: 1, name: heading }).waitFor();
      const nav = page.locator('.sidebar-nav .nav-item');
      const navCount = await nav.count();
      const active = await page.locator('.sidebar-nav [aria-current="page"]').allTextContents();
      const geometry = await page.evaluate(() => ({ width: innerWidth, document: document.documentElement.scrollWidth, main: document.querySelector('.app-main')?.scrollWidth || 0, client: document.querySelector('.app-main')?.clientWidth || 0 }));
      if (response?.status() !== 200 || navCount !== 9 || active.length !== 1 || active[0].trim() !== label || geometry.document > width + 2 || geometry.main > geometry.client + 2)
        throw new Error(`${width} ${route}: ${JSON.stringify({ status: response?.status(), navCount, active, geometry })}`);
      checks.push({ width, route, heading, active: label });
      if (width === 1440 && route === '/reports') await page.screenshot({ path: '/data/Apitest/e2e/module-redesign-public-reports-1440.png', fullPage: true });
      if (width === 375 && route === '/documents') {
        await page.getByRole('button', { name: '打开导航菜单' }).click();
        if (!(await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: 'AI 分析' }).isVisible())) throw new Error('mobile ninth module hidden');
        await page.waitForFunction(() => (document.querySelector('.app-sidebar')?.getBoundingClientRect().left || -1) >= -1);
        await page.screenshot({ path: '/data/Apitest/e2e/module-redesign-public-nav-375.png' });
        await page.getByRole('complementary', { name: '主导航' }).getByRole('button', { name: '关闭导航菜单' }).click();
      }
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + '/reports', { waitUntil: 'networkidle' });
  const reportRows = await page.locator('table tbody tr').count();
  if (!reportRows) throw new Error('populated project has no report rows');
  await page.getByRole('searchbox', { name: '搜索报告' }).fill('THIS-REPORT-DOES-NOT-EXIST');
  await page.waitForURL(/q=THIS-REPORT-DOES-NOT-EXIST/);
  await page.getByText('没有匹配的报告').waitFor();
  await page.getByRole('searchbox', { name: '搜索报告' }).fill('');
  if (reportRows) {
    await page.locator('table tbody tr').first().getByRole('link', { name: /查看报告/ }).click();
    await page.waitForURL(/\/tasks\/[^/]+\?view=results/);
    await page.getByRole('navigation', { name: '测试任务阶段' }).waitFor();
  }

  await page.goto(base + '/defects', { waitUntil: 'networkidle' });
  const defectRows = await page.locator('table tbody tr').count();
  if (!defectRows) throw new Error('populated project has no defect rows');
  if (defectRows) {
    await page.locator('table tbody tr').first().getByRole('link', { name: /查看与复测/ }).click();
    await page.waitForURL(/view=regression&defect=/);
  }
  await page.goto(base + '/ai-analysis', { waitUntil: 'networkidle' });
  const aiRows = await page.locator('table tbody tr').count();
  if (!aiRows) throw new Error('populated project has no AI history rows');
  if (aiRows) {
    await page.locator('table tbody tr').first().getByRole('link', { name: /查看证据/ }).click();
    await page.waitForURL(/view=diagnosis&case=/);
  }

  await page.goto(base + '/reports', { waitUntil: 'networkidle' });
  const otherProject = '29e0de1a-2964-4ccb-bcab-c41793bc9382';
  await page.getByRole('combobox', { name: '当前项目' }).selectOption(otherProject);
  await page.waitForFunction(() => document.querySelector('.page-subtitle')?.textContent?.includes('接口资产分页验收'));
  if (!page.url().endsWith('/reports')) throw new Error('project switch lost report module');
  await page.getByRole('combobox', { name: '当前项目' }).selectOption(populatedProject);
  await page.getByRole('row', { name: /TrainTicket/ }).first().waitFor();

  await page.goto(base + '/projects', { waitUntil: 'networkidle' });
  const select = page.getByRole('combobox', { name: '当前项目' });
  const projectId = await select.inputValue();
  if (!projectId) throw new Error('no project selected');
  if (projectId !== populatedProject) throw new Error('project context lost after module navigation');
  await page.goto(`${base}/projects/${projectId}?view=apis`, { waitUntil: 'networkidle' });
  await page.waitForURL(/\/documents$/);
  await page.goto(base + '/tasks?view=runs', { waitUntil: 'networkidle' });
  await page.waitForURL(/\/runs$/);
  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  return { moduleStates: checks.length, modules: modules.length, widths: [1440, 1024, 768, 375], reportRows, defectRows, aiRows, legacyRedirects: 2, projectSwitch: true, pageErrors: errors.length };
}
