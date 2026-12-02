async (page) => {
  const base = 'http://152.136.19.189:30002';
  const projectId = 'e8b20521-9406-4a71-a128-925db3f31267';
  const runId = '0042a396-02e5-4152-b380-1772b0eeaaa4';
  const planId = 'd249e5f2-1a50-4814-9939-6f80e74f8219';
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({width:1440,height:900});
  await page.goto(`${base}/reports/${runId}`, {waitUntil:'networkidle'});
  await page.getByText('此历史记录来自自动关联的多步接口测试。', {exact:false}).waitFor();
  await page.getByRole('button', {name:/删除后仍可读取资源/}).waitFor();
  await page.getByRole('link', {name:'查看证据 →'}).first().click();
  await page.waitForURL(/\?case=/);
  await page.getByText('原始请求链').waitFor();
  const commands = await page.locator('.diagnosis-code .code-block pre').first().textContent();
  const curlCount = (commands?.match(/curl -X /g) || []).length;
  if(curlCount!==3) throw new Error(`sequence commands lost: ${curlCount}`);
  if(await page.getByRole('button',{name:'执行复现'}).count()) throw new Error('unsafe one-step reproduction is still available');
  await page.getByText('平台不会只重放其中一步。',{exact:false}).waitFor();

  await page.goto(base+'/plans', {waitUntil:'networkidle'});
  await page.getByRole('combobox',{name:'当前项目'}).selectOption(projectId);
  await page.waitForFunction(()=>document.querySelector('.page-subtitle')?.textContent?.includes('状态测试能力验收'));
  const before = (await (await page.request.get(`${base}/api/projects/${projectId}/runs`)).json()).length;
  const row = page.locator('.plan-row').filter({has:page.locator(`a[href="/plans/${planId}/edit"]`)});
  await row.getByRole('button',{name:'执行',exact:true}).click();
  await page.getByText('该历史计划包含状态测试阶段。请先编辑计划并移除该阶段，再启动测试。').waitFor();
  const after = (await (await page.request.get(`${base}/api/projects/${projectId}/runs`)).json()).length;
  if(before!==after) throw new Error('blocked plan still created a run');

  await page.goto(base+'/plans/new', {waitUntil:'networkidle'});
  await page.getByText('接口序列测试',{exact:true}).waitFor();
  await page.getByText('规划中 · 暂不可创建').waitFor();
  if(errors.length) throw new Error(errors.join(' | '));
  return {historicalSequenceReport:true,recordedCurlCommands:curlCount,oneStepReplayBlocked:true,legacyPlanRunBlocked:true,runCountUnchanged:before,sequenceModeUnavailable:true,pageErrors:0};
}
