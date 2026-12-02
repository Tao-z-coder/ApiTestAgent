async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  await page.goto(`${base}/projects/${project}`, { waitUntil: 'networkidle' });
  await page.goto(`${base}/plans`, { waitUntil: 'networkidle' });
  await page.getByRole('searchbox', { name: '搜索计划' }).fill('不可能命中的计划');
  await page.getByText('没有匹配的计划。').waitFor();
  await page.getByRole('searchbox', { name: '搜索计划' }).fill('');
  await page.locator('.plan-row').first().waitFor();
  await page.goto(`${base}/reports`, { waitUntil: 'networkidle' });
  await page.getByRole('combobox', { name: '筛选报告状态' }).selectOption('passed');
  await page.getByText('没有匹配的报告。').waitFor();
  await page.getByRole('combobox', { name: '筛选报告状态' }).selectOption('failed');
  await page.getByRole('link', { name: '报告详情 →' }).first().waitFor();
  await page.goto(`${base}/not-found`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '页面不存在' }).waitFor();
  return { planSearch: true, reportStatusFilter: true, notFoundFeedback: true };
}
