async (page) => {
  const base = 'http://152.136.19.189:30002';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const runId = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/projects/${project}?view=apis`, { waitUntil: 'networkidle' });
  await page.getByRole('combobox', { name: '筛选 HTTP 方法' }).selectOption('');
  if (await page.getByRole('button', { name: '清空接口搜索' }).count()) await page.getByRole('button', { name: '清空接口搜索' }).click();
  await page.getByRole('button', { name: /GET.*routes\/\{tripId\}/ }).first().waitFor();
  await page.getByRole('checkbox', { name: '选择 GET /api/v1/travelservice/routes/{tripId}' }).check();
  await page.getByRole('link', { name: /以选中接口创建测试/ }).click();
  await page.waitForURL(/\/plans\/new\?/);
  await page.getByRole('textbox', { name: '计划名称 *' }).fill('UI 流程只读范围验证');
  await page.getByRole('button', { name: '下一步' }).click();
  const selected = await page.getByText(/已选 1 \/ 24 个接口/).count();
  if (!selected) throw new Error('API selection did not reach plan wizard');

  await page.goto(`${base}/tasks/${runId}?view=results`, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: '查看证据 →' }).first().click();
  await page.waitForURL(/view=diagnosis&case=/);
  await page.getByText('HTTP 405').first().waitFor();
  await page.getByText('HTTP 500').first().waitFor();
  await page.locator('.ai-sections article').first().waitFor();
  const aiSections = await page.locator('.ai-sections article').count();
  await page.reload({ waitUntil: 'networkidle' });
  if (!page.url().includes('view=diagnosis&case=')) throw new Error('stage/case did not survive refresh');
  await page.getByRole('link', { name: /回归验证/ }).first().click();
  await page.waitForURL(/view=regression/);

  const redirects = [
    [`/runs/${runId}`, 'view=run'],
    [`/report/${runId}`, 'view=results'],
    [`/report/${runId}/failures/9cc633ad-5fc0-3d47-be50-5765ab006fe7`, 'view=diagnosis'],
    [`/ai-analysis?runId=${runId}&caseId=9cc633ad-5fc0-3d47-be50-5765ab006fe7`, 'view=diagnosis'],
    ['/documents/40801d77-651d-410b-8b52-0eca66db9c93', 'doc=40801d77-651d-410b-8b52-0eca66db9c93'],
  ];
  for (const [route, expected] of redirects) {
    await page.goto(base + route, { waitUntil: 'networkidle' });
    if (!page.url().includes(expected)) throw new Error(`legacy route failed: ${route} -> ${page.url()}`);
  }
  if (errors.length) throw new Error(errors.join(' | '));
  return { navCount: await page.locator('.sidebar-nav .nav-item').count(), preselectedOperations: 1,
    resultToDiagnosisClicks: 1, aiSections, refreshedCaseContext: true, legacyRedirects: redirects.length };
}
