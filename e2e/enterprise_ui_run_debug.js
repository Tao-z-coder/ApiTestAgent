async (page) => {
  const base = page.url().startsWith('http://152.136.19.189:30002')
    ? 'http://152.136.19.189:30002' : 'http://127.0.0.1:30012';
  const responses = [];
  page.on('response', async (response) => {
    if (response.url().endsWith('/api/runs') && response.request().method() === 'POST') {
      responses.push({ status: response.status(), body: (await response.text()).slice(0, 220) });
    }
  });
  await page.goto(`${base}/projects/6252a115-6bb2-4c91-8906-544230bd51ce`, { waitUntil: 'networkidle' });
  await page.goto(`${base}/plans`, { waitUntil: 'networkidle' });
  const row = page.locator('.plan-row').filter({ has: page.locator('a[href="/plans/a896b601-65f2-4dd3-a4ef-d09ac190ae76/edit"]') });
  await row.getByRole('button', { name: '执行' }).click();
  await page.waitForTimeout(500);
  return { url: page.url(), responses, alerts: await page.locator('[role="alert"]').allInnerTexts(), notification: await page.locator('.app-toast').allInnerTexts() };
}
