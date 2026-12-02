async (page) => {
  const base = 'http://152.136.19.189:30002';
  const result = [];
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 812 });
    for (const route of ['/', '/projects', '/documents', '/plans/new', '/runs', '/reports', '/reports/compare', '/ai-analysis', '/defects']) {
      const response = await page.goto(base + route, { waitUntil: 'networkidle' });
      const state = await page.evaluate(() => ({ title: document.title, width: document.documentElement.scrollWidth, viewport: innerWidth, main: document.querySelector('main')?.textContent?.trim().length || 0 }));
      if (response?.status() !== 200 || state.width > width + 2 || state.main < 20) throw new Error(`${route} ${width}: ${JSON.stringify({ status: response?.status(), ...state })}`);
      result.push({ route, width, title: state.title });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + '/report/60c1d89f-dcb9-463e-abc7-bfe4c44f07da', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: '查看证据 →' }).first().click();
  await page.getByRole('heading', { name: '失败用例详情' }).waitFor();
  await page.getByRole('button', { name: '保存失败样本为缺陷' }).click();
  await page.waitForURL(/\/defects\/[0-9a-f-]{36}$/);
  await page.getByRole('heading', { name: /GET.*routes/ }).waitFor();
  await page.getByRole('link', { name: '查看完整用例 →' }).click();
  await page.getByRole('link', { name: 'AI 辅助分析 →' }).click();
  await page.getByText('分析历史').waitFor();
  await page.locator('.ai-markdown').waitFor();
  if (!(await page.locator('main').innerText()).includes('deepseek-flash')) throw new Error('AI result missing on public endpoint');
  await page.screenshot({ path: '/data/Apitest/e2e/enterprise-public-ai.png', fullPage: true });
  await page.goto(base + '/projects/3a3bb8bd-8131-45b3-a918-01eb16752d52', { waitUntil: 'networkidle' });
  await page.goto(base + '/documents/c326cd25-4cb5-4d9a-9222-57a8f78b3c9f/compare', { waitUntil: 'networkidle' });
  await page.locator('.metric-card').filter({ hasText: '新增接口' }).locator('strong').getByText('1').waitFor();
  await page.goto(base + '/defects/c7a488f9-6d91-4568-8e73-6a530f1cc44a', { waitUntil: 'networkidle' });
  await page.getByText('已验证').first().waitFor();
  await page.goto(base + '/reports/compare?left=c6a96ed5-f1e6-4a31-a6da-baad23a1f4c7&right=2d74364c-dc8c-48bd-8b9c-cb748f14aaaf', { waitUntil: 'networkidle' });
  await page.getByRole('cell', { name: '未再出现' }).waitFor();
  return { publicPages: result.length, reportFailureDefectAiChain: true, documentDiff: true, reportDiff: true };
}
