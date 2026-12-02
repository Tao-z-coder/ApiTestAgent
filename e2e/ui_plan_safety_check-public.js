async (page) => {
  await page.setViewportSize({ width: 1024, height: 812 });
  await page.goto('http://152.136.19.189:30002/plans/new', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('例如：用户 API 模糊测试').fill('UI 范围确认测试');
  await page.getByPlaceholder('https://api.example.com/openapi.json').fill('http://116.63.51.45:30001/v2/api-docs');
  await page.getByText('尚未选择接口 · 共 49 个').waitFor();
  const initiallySelected = await page.locator('input[type="checkbox"]:checked').count();
  if (initiallySelected !== 0) throw new Error(`expected no operation selected, found ${initiallySelected}`);

  await page.getByRole('searchbox', { name: '搜索接口' }).fill('createTripUsingPOST');
  const operation = page.getByRole('checkbox', { name: /POST.*createTrip/ });
  await operation.check();
  await page.getByRole('button', { name: '创建计划' }).click();
  const dialog = page.getByRole('dialog', { name: '确认高风险接口范围' });
  await dialog.waitFor();
  const warning = await dialog.innerText();
  if (!warning.includes('可能修改数据')) throw new Error('risk confirmation did not explain the impact');
  await dialog.getByRole('button', { name: '取消' }).click();
  if (!page.url().endsWith('/plans/new')) throw new Error('cancel unexpectedly submitted the plan');
  return { initiallySelected, riskDialogShown: true, cancelPreservedPage: true };
}
