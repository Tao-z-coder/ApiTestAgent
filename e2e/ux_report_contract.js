async (page) => {
  const base = 'http://127.0.0.1:30012';
  const runId = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  await page.goto(`${base}/tasks/${runId}?view=results`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '测试结果' }).waitFor();
  if (await page.locator('.report-outcome').count() !== 1) throw new Error('stable report outcome strip missing');
  if (await page.locator('.task-stat-strip').count() !== 1) throw new Error('task metrics missing');
  if (await page.locator('.run-metric-grid').count()) throw new Error('duplicate report metrics');
  if (await page.locator('.recharts-surface').count()) throw new Error('animated chart remains');
  await page.getByRole('link', { name: '查看证据 →' }).first().click();
  await page.waitForURL(/view=diagnosis/);
  return { runId, metricCopies: 1, stableChart: true, failureLink: true };
}
