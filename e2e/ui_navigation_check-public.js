async (page) => {
  await page.setViewportSize({ width: 1024, height: 812 });
  await page.goto('http://152.136.19.189:30002/', { waitUntil: 'networkidle' });
  const rows = page.locator('section[aria-labelledby="plans-heading"] .plan-row');
  const firstPageRows = await rows.count();
  if (firstPageRows !== 10) throw new Error(`expected 10 rows on page one, got ${firstPageRows}`);
  await page.getByRole('button', { name: '下一页' }).click();
  const secondPageRows = await rows.count();
  if (secondPageRows < 1 || secondPageRows > 10 || !page.url().includes('page=2')) throw new Error('pagination failed');

  const ownPlan = `UI 删除回归 ${Date.now()}`;
  const created = await page.request.post('http://152.136.19.189:30002/api/plans', { data: {
    name: ownPlan,
    schema: { type: 'url', url: 'http://127.0.0.1:19090/openapi-pass.json' },
  } });
  if (created.status() !== 201) throw new Error(`could not create disposable plan: ${created.status()}`);
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('textbox', { name: '搜索计划' }).fill(ownPlan);
  await page.getByRole('button', { name: '搜索' }).click();
  const row = rows.filter({ hasText: ownPlan });
  await row.waitFor();
  await row.getByRole('button', { name: '删除' }).click();
  const dialog = page.getByRole('dialog', { name: '删除测试计划' });
  await dialog.waitFor();
  await dialog.getByRole('button', { name: '取消' }).click();
  await row.waitFor();
  await row.getByRole('button', { name: '删除' }).click();
  await dialog.getByRole('button', { name: '删除计划' }).click();
  await row.waitFor({ state: 'hidden' });

  await page.goto('http://152.136.19.189:30002/repos', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '此功能暂未开放' }).waitFor();
  await page.goto('http://152.136.19.189:30002/does-not-exist', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '页面不存在' }).waitFor();
  return { firstPageRows, secondPageRows, deleteConfirmed: true, unavailablePage: true, notFoundPage: true };
}
