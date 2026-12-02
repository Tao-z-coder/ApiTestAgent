async (page) => {
  const base = page.url().startsWith('http://152.136.19.189:30002')
    ? 'http://152.136.19.189:30002' : 'http://127.0.0.1:30012';
  const project = '6252a115-6bb2-4c91-8906-544230bd51ce';
  const planId = 'a896b601-65f2-4dd3-a4ef-d09ac190ae76';
  await page.goto(`${base}/projects/${project}`, { waitUntil: 'networkidle' });
  await page.goto(`${base}/plans`, { waitUntil: 'networkidle' });
  const row = page.locator('.plan-row').filter({ has: page.locator(`a[href="/plans/${planId}/edit"]`) });
  await row.getByRole('button', { name: '执行' }).click();
  await page.waitForURL(/\/runs\/[0-9a-f-]{36}$/, { timeout: 8000 });
  return { planId, runId: page.url().split('/').pop(), uiRunStarted: true };
}
