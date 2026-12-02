async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = '1e15c156-8cba-4a6d-ba4e-753481061fa1';
  await page.goto(`${base}/projects/${project}`, { waitUntil: 'networkidle' });
  await page.goto(`${base}/tasks/new`, { waitUntil: 'networkidle' });
  const name = `环境往返草稿 ${Date.now()}`;
  await page.getByRole('textbox', { name: '计划名称 *' }).fill(name);
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '管理环境 →' }).click();
  await page.waitForURL(/view=environment&returnDraft=/);
  const draftId = new URL(page.url()).searchParams.get('returnDraft');
  if (!draftId) throw new Error('draft was not saved before navigation');
  await page.getByRole('link', { name: /返回计划草稿/ }).click();
  await page.waitForURL(/\/tasks\/new\?draft=/);
  await page.getByRole('heading', { name: '目标环境与鉴权' }).waitFor();
  await page.getByRole('button', { name: '上一步' }).click();
  if (!await page.getByText('已选 1 / 1 个接口').count()) throw new Error('selected operation lost');
  await page.getByRole('button', { name: '上一步' }).click();
  if (await page.getByRole('textbox', { name: '计划名称 *' }).inputValue() !== name) throw new Error('draft name lost');
  return { project, draftId, nameRestored: true, scopeRestored: true, stepRestored: true };
}
