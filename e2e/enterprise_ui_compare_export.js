async (page) => {
  const base = 'http://127.0.0.1:30012';
  const fixtureProject = 'f822410c-4037-454d-9f9e-4ee879267116';
  const defectId = 'c7a488f9-6d91-4568-8e73-6a530f1cc44a';
  const fixedRun = 'c6a96ed5-f1e6-4a31-a6da-baad23a1f4c7';
  const priorFailure = '2d74364c-dc8c-48bd-8b9c-cb748f14aaaf';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/defects/${defectId}`, { waitUntil: 'networkidle' });
  await page.waitForFunction((id) => document.querySelector('#topbar-project')?.value === id, fixtureProject);
  await page.goto(`${base}/reports/compare?left=${fixedRun}&right=${priorFailure}`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '历史报告对比' }).waitFor();
  await page.getByRole('cell', { name: '未再出现' }).waitFor();
  const resolved = await page.locator('.metric-card').filter({ hasText: '本次未再出现' }).locator('strong').innerText();
  if (resolved !== '1') throw new Error(`resolved failure count mismatch: ${resolved}`);
  await page.screenshot({ path: '/data/Apitest/e2e/enterprise-ui-report-compare.png', fullPage: true });
  await page.goto(`${base}/report/${fixedRun}`, { waitUntil: 'networkidle' });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载 JSON' }).click();
  const download = await downloadPromise;
  if (!download.suggestedFilename().endsWith(`${fixedRun}.json`)) throw new Error('JSON filename mismatch');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${base}/reports/compare?left=${fixedRun}&right=${priorFailure}`, { waitUntil: 'networkidle' });
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2)) throw new Error('mobile comparison overflow');
  await page.screenshot({ path: '/data/Apitest/e2e/enterprise-ui-mobile-report-compare.png', fullPage: true });
  return { fixedRun, resolvedFailures: 1, jsonExport: download.suggestedFilename(), mobileOverflow: false };
}
