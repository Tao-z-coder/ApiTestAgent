async (page) => {
  const base='http://127.0.0.1:30012';
  await page.setViewportSize({width:1440,height:900});
  await page.goto(base+'/plans',{waitUntil:'networkidle'});
  await page.getByRole('combobox',{name:'当前项目'}).selectOption('6252a115-6bb2-4c91-8906-544230bd51ce');
  const plan='a896b601-65f2-4dd3-a4ef-d09ac190ae76';
  const row=page.locator('.plan-row').filter({has:page.locator(`a[href="/plans/${plan}/edit"]`)});
  await row.getByRole('button',{name:'执行',exact:true}).click();
  await page.waitForURL(/\/tasks\/[0-9a-f-]{36}\?view=run$/);
  const runId=new URL(page.url()).pathname.split('/').pop();
  let result;
  for(let i=0;i<35;i++){
    result=await (await page.request.get(`${base}/api/runs/${runId}`)).json();
    if(!['queued','running'].includes(result.status)) break;
    await page.waitForTimeout(1000);
  }
  if(result.status!=='passed'||result.generatedCases<1) throw new Error(`normal plan regression: ${result.status}`);

  await page.goto(base+'/plans/new',{waitUntil:'networkidle'});
  await page.locator('#wizard-project').selectOption('ffa52ca7-ab26-4b8e-9851-4b9fa0352080');
  await page.getByRole('textbox',{name:'计划名称 *'}).fill('只读深度策略检查');
  await page.getByRole('button',{name:'下一步'}).click();
  await page.getByRole('checkbox',{name:/GET \/api\/v1\/travelservice\/routes\/\{tripId\}/}).first().check();
  await page.getByRole('button',{name:'下一步'}).click();
  await page.getByRole('button',{name:'下一步'}).click();
  await page.getByRole('button',{name:/深度测试/}).click();
  await page.getByText('高级执行参数').click();
  if(await page.getByRole('checkbox',{name:'状态探索'}).count()) throw new Error('stateful phase still available in new plan');
  return {normalRunId:runId,normalRunStatus:result.status,generatedCases:result.generatedCases,deepPresetStatefulOff:true};
}
