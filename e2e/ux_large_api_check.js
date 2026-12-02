async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = '29e0de1a-2964-4ccb-bcab-c41793bc9382';
  const documentId = '935fde5c-0441-49bf-adca-fdbc633bdc46';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/projects/${project}?view=apis&doc=${documentId}`, { waitUntil: 'networkidle' });
  await page.locator('.api-row').first().waitFor();
  const initial = await page.locator('.api-row').count();
  if (initial !== 50) throw new Error(`expected 50 initial rows, got ${initial}`);
  await page.getByRole('button', { name: '再显示 10 个接口' }).click();
  const expanded = await page.locator('.api-row').count();
  if (expanded !== 60) throw new Error(`expected 60 rows after load more, got ${expanded}`);
  await page.getByRole('searchbox', { name: '搜索接口' }).fill('item59');
  if (await page.locator('.api-row').count() !== 1) throw new Error('search did not narrow to one operation');
  await page.getByRole('button', { name: '清空接口搜索' }).click();
  if (await page.locator('.api-row').count() !== 50) throw new Error('clear did not reset load-more state');
  await page.getByRole('checkbox', { name: '选择当前筛选接口' }).check();
  if (!(await page.locator('.api-selection-bar').innerText()).includes('60')) throw new Error('bulk selection missed hidden rows');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload({ waitUntil: 'networkidle' });
  const overflow = await page.evaluate(() => { const main = document.querySelector('.app-main'); return main.scrollWidth > main.clientWidth + 2 });
  if (overflow) throw new Error('mobile 60-operation page overflows');
  return { project, initialRows: initial, expandedRows: expanded, selectedAcrossFilter: 60, mobileOverflow: false };
}
