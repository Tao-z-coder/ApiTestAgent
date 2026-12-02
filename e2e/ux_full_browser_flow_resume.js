async (page) => {
  const url = new URL(page.url());
  const runId = url.pathname.split('/').pop();
  const defectId = url.searchParams.get('defect');
  if (!runId || !defectId || url.searchParams.get('view') !== 'regression') throw new Error('not on saved defect');
  await page.getByRole('button', { name: '启动复测' }).click();
  await page.getByRole('dialog', { name: '启动原计划复测' }).getByRole('button', { name: '确认启动' }).click();
  await page.getByRole('button', { name: '核对原缺陷是否仍出现' }).waitFor({ timeout: 90000 });
  await page.getByRole('button', { name: '核对原缺陷是否仍出现' }).click();
  await page.getByText('仍可复现').first().waitFor();
  await page.screenshot({ path: '/data/Apitest/e2e/ux-browser-full-regression.png', fullPage: true });
  await page.reload({ waitUntil: 'networkidle' });
  if (!page.url().includes('view=regression') || !page.url().includes(`defect=${defectId}`)) throw new Error('refresh lost defect context');
  const response = await page.request.get(`http://127.0.0.1:30012/api/defects/${defectId}`);
  const defect = await response.json();
  if (defect.status !== 'reopened' || defect.occurrences.length < 2) throw new Error(`wrong regression status ${defect.status}`);
  return { runId, defectId, status: defect.status, occurrences: defect.occurrences.length, refreshPreserved: true };
}
