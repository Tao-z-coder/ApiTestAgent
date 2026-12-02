async (page) => {
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const base = 'http://127.0.0.1:30012';
  await page.goto(`${base}/projects/${project}?view=apis`, { waitUntil: 'networkidle' });
  await page.getByRole('combobox', { name: '筛选 HTTP 方法' }).selectOption('POST');
  if (await page.locator('.api-row').count() !== 6) throw new Error('POST filter unexpected count');
  await page.getByRole('link', { name: /测试环境/ }).first().click();
  await page.getByRole('link', { name: /接口资产/ }).first().click();
  const restored = await page.getByRole('combobox', { name: '筛选 HTTP 方法' }).inputValue();
  if (restored !== 'POST') throw new Error(`filter lost after tab switch: ${restored}`);
  await page.reload({ waitUntil: 'networkidle' });
  const refreshed = await page.getByRole('combobox', { name: '筛选 HTTP 方法' }).inputValue();
  if (refreshed !== 'POST') throw new Error(`filter lost after refresh: ${refreshed}`);
  return { project, preservedAfterTab: true, preservedAfterRefresh: true };
}
