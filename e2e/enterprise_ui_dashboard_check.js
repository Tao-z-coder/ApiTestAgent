async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/projects/${project}`, { waitUntil: 'networkidle' });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('.metric-card').filter({ hasText: '接口资产' }).locator('strong').getByText('24').waitFor();
  await page.locator('.metric-card').filter({ hasText: '待处理缺陷' }).locator('strong').getByText('1').waitFor();
  await page.screenshot({ path: '/data/Apitest/e2e/enterprise-ui-dashboard-final.png', fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload({ waitUntil: 'networkidle' });
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2)) throw new Error('dashboard mobile overflow');
  await page.screenshot({ path: '/data/Apitest/e2e/enterprise-ui-dashboard-final-mobile.png', fullPage: true });
  return { project, currentOperations: 24, openDefects: 1, mobileOverflow: false };
}
