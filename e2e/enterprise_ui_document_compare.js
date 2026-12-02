async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const latest = '40801d77-651d-410b-8b52-0eca66db9c93';
  await page.goto(`${base}/projects/${project}`, { waitUntil: 'networkidle' });
  await page.goto(`${base}/documents/${latest}/compare`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '文档版本对比' }).waitFor();
  await page.getByText('新增接口').waitFor();
  const counts = await page.locator('.metric-card strong').allInnerTexts();
  if (counts.slice(0, 3).join(',') !== '0,0,0') throw new Error(`identical Swagger versions differ: ${counts}`);
  const changedProject = '3a3bb8bd-8131-45b3-a918-01eb16752d52';
  const changedVersion = 'c326cd25-4cb5-4d9a-9222-57a8f78b3c9f';
  await page.goto(`${base}/projects/${changedProject}`, { waitUntil: 'networkidle' });
  await page.goto(`${base}/documents/${changedVersion}/compare`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '文档版本对比' }).waitFor();
  await page.locator('.metric-card').filter({ hasText: '新增接口' }).locator('strong').getByText('1').waitFor();
  const changedCounts = await page.locator('.metric-card strong').allInnerTexts();
  if (changedCounts.slice(0, 3).join(',') !== '1,1,1') throw new Error(`changed Swagger versions mismatch: ${changedCounts}`);
  await page.screenshot({ path: '/data/Apitest/e2e/enterprise-ui-document-diff.png', fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload({ waitUntil: 'networkidle' });
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2)) throw new Error('mobile document compare overflow');
  return { project, latest, identical: [0, 0, 0], changed: [1, 1, 1], mobileOverflow: false };
}
