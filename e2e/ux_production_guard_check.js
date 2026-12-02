async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = '1e15c156-8cba-4a6d-ba4e-753481061fa1';
  const existing = await (await page.request.get(`${base}/api/projects/${project}/environment-profiles`)).json();
  let environment = existing.find((item) => item.name === '生产环境风险验证');
  if (!environment) {
    const created = await page.request.post(`${base}/api/projects/${project}/environment-profiles`, { data: {
      name: '生产环境风险验证', baseUrl: 'http://127.0.0.1:19090', environmentType: 'production', auth: { type: 'none' },
    } });
    if (created.status() !== 201) throw new Error(`could not prepare test environment: ${created.status()}`);
    environment = await created.json();
  }
  await page.goto(`${base}/projects/${project}`, { waitUntil: 'networkidle' });
  await page.goto(`${base}/tasks/new`, { waitUntil: 'networkidle' });
  await page.getByRole('textbox', { name: '计划名称 *' }).fill(`生产标记风险取消 ${Date.now()}`);
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('combobox', { name: '项目环境' }).selectOption(environment.id);
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: /快速测试/ }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '保存并执行' }).click();
  const dialog = page.getByRole('dialog', { name: '确认高风险测试执行' });
  await dialog.waitFor();
  if (!(await dialog.innerText()).includes('生产环境')) throw new Error('production warning absent');
  await dialog.getByRole('button', { name: '取消' }).click();
  if (!page.url().endsWith('/tasks/new')) throw new Error('cancel mutated navigation');
  return { productionGuard: true, cancelLeavesPlanUncreated: true };
}
