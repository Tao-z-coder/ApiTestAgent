async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/projects/${project}?view=apis`, { waitUntil: 'networkidle' });
  const colors = {};
  for (const method of ['GET','POST','PUT','PATCH','DELETE']) {
    await page.getByRole('combobox', { name: '筛选 HTTP 方法' }).selectOption(method);
    const badge = page.locator(`.api-row .method-badge[data-method="${method}"]`).first();
    await badge.waitFor();
    colors[method] = await badge.evaluate((node) => ({ background: getComputedStyle(node).backgroundColor, foreground: getComputedStyle(node).color }));
  }
  if (new Set(Object.values(colors).map((item) => item.background)).size !== 5) throw new Error('HTTP method background colors are not distinct');
  await page.getByRole('combobox', { name: '筛选 HTTP 方法' }).selectOption('POST');
  await page.screenshot({ path: '/data/Apitest/e2e/ux-interface-post-1440.png', fullPage: true });
  await page.getByRole('combobox', { name: '筛选 HTTP 方法' }).selectOption('');
  await page.getByRole('searchbox', { name: '搜索接口' }).fill('routes');
  await page.getByRole('button', { name: '清空接口搜索' }).click();
  const count = await page.locator('.api-row').count();
  if (count !== 24) throw new Error(`search clear did not restore 24 operations: ${count}`);
  return { methodColors: colors, restoredOperationCount: count };
}
