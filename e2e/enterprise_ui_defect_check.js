async (page) => {
  const base = 'http://127.0.0.1:30012';
  const targetRun = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  const targetCase = '9cc633ad-5fc0-3d47-be50-5765ab006fe7';
  const fixtureDefect = 'c7a488f9-6d91-4568-8e73-6a530f1cc44a';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/report/${targetRun}/failures/${targetCase}`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '保存失败样本为缺陷' }).click();
  await page.waitForURL(/\/defects\/[0-9a-f-]{36}$/);
  const targetDefect = page.url().split('/').pop();
  await page.getByRole('heading', { name: /GET.*routes/ }).waitFor();
  await page.getByRole('link', { name: '← 缺陷列表' }).click();
  await page.getByRole('heading', { name: '缺陷管理' }).waitFor();
  await page.getByRole('link', { name: '详情 →' }).first().waitFor();
  await page.goto(`${base}/defects/${fixtureDefect}`, { waitUntil: 'networkidle' });
  await page.getByText('已验证').first().waitFor();
  await page.getByText('3 条').waitFor();
  await page.screenshot({ path: '/data/Apitest/e2e/enterprise-ui-defect-verified.png', fullPage: true });
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 812 });
    for (const route of ['/defects', `/defects/${fixtureDefect}`]) {
      await page.goto(base + route, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
      if (overflow) throw new Error(`overflow ${route} at ${width}`);
      if (width === 375) await page.screenshot({ path: `/data/Apitest/e2e/enterprise-ui-mobile-${route.replaceAll('/', '')}.png`, fullPage: true });
    }
  }
  return { targetDefect, fixtureDefect, savedFromReport: true, verifiedHistoryVisible: true, responsivePages: 8 };
}
