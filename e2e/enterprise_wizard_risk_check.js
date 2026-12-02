async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = '6252a115-6bb2-4c91-8906-544230bd51ce';
  await page.goto(`${base}/projects/${project}`, { waitUntil: 'networkidle' });
  await page.goto(`${base}/plans/new`, { waitUntil: 'networkidle' });
  await page.getByRole('textbox', { name: '计划名称 *' }).fill(`写入风险确认 ${Date.now()}`);
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByText('POST /echo').waitFor();
  await page.getByRole('checkbox').nth(1).check();
  await page.getByText('已选 1 / 2 个接口').waitFor();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: /快速测试/ }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '确认并创建' }).click();
  await page.getByRole('dialog', { name: '确认高风险测试范围' }).waitFor();
  await page.getByRole('dialog', { name: '确认高风险测试范围' }).getByRole('button', { name: '取消' }).click();
  if (!page.url().endsWith('/plans/new')) throw new Error('cancel created a plan');
  return { project, writeOperationNeedsConfirmation: true, cancelKeepsWizard: true };
}
