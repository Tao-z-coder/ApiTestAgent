async (page) => {
  const planName = `UI 文件导入回归 ${Date.now()}`;
  await page.goto('http://152.136.19.189:30002/plans/new', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('例如：用户 API 模糊测试').fill(planName);
  await page.getByRole('combobox').first().selectOption('file');
  await page.locator('input[type="file"]').setInputFiles('/data/Apitest/e2e/openapi-pass.json');
  await page.getByText('尚未选择接口 · 共 2 个').waitFor();
  await page.getByPlaceholder('https://api.example.com').fill('http://127.0.0.1:19090');
  await page.getByRole('checkbox', { name: /GET.*\/items\/\{id\}/ }).check();
  await page.getByRole('button', { name: '创建计划' }).click();
  await page.waitForURL('http://152.136.19.189:30002/');
  await page.getByRole('textbox', { name: '搜索计划' }).fill(planName);
  await page.getByRole('button', { name: '搜索' }).click();
  const row = page.locator('section[aria-labelledby="plans-heading"] .plan-row').filter({ hasText: planName });
  await row.waitFor();
  const editPath = await row.getByRole('link', { name: planName }).getAttribute('href');
  return { planName, planId: editPath?.split('/')[2], uploadedFileVisible: true, selectedOperations: 1 };
}
