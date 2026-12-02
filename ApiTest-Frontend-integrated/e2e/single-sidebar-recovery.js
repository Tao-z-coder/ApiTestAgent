async (page) => {
  page.setDefaultTimeout(15000);
  const base='http://127.0.0.1:30017';
  const check=(condition,message)=>{if(!condition)throw new Error(message)};
  const get=async path=>{const response=await page.request.get(base+path);check(response.ok(),`HTTP ${response.status()} ${path}`);return response.json()};
  const visit=async path=>{await page.goto(base+path,{waitUntil:'networkidle'})};
  const screenshot=async name=>page.screenshot({path:`output/playwright/${name}.png`,fullPage:true,animations:'disabled',style:'.app-shell{height:auto!important;min-height:100vh}.app-frame{min-height:calc(100vh - 64px)}.app-main{overflow:visible!important}'});
  const projectId=await page.locator('#topbar-project').inputValue();
  const project=await get(`/api/projects/${projectId}`);
  check(project.name.startsWith('单侧栏融合验收_'),'Use only the dedicated acceptance project');
  const plans=await get(`/api/projects/${projectId}/plans`);
  const plan=plans.find(item=>item.name.endsWith('计划_已编辑'));
  check(Boolean(plan),'edited plan missing');
  const config=await get(`/api/plans/${plan.planId}`);
  check(config.baseUrl==='http://127.0.0.1:19090','Retest must target only the controlled local fixture');
  const defects=await get(`/api/projects/${projectId}/defects`);
  const defect=defects.find(item=>item.planId===plan.planId);
  check(defect?.severity==='high','defect classification persistence');
  await page.setViewportSize({width:1440,height:1000});
  await visit(`/defects/${defect.id}`);
  await page.getByRole('button',{name:'启动复测',exact:true}).click();
  await page.getByRole('dialog',{name:'启动原计划复测'}).getByRole('button',{name:'确认启动',exact:true}).click();
  await page.getByRole('dialog',{name:'启动原计划复测'}).waitFor({state:'hidden'});
  await page.getByRole('button',{name:'核对原缺陷是否仍出现',exact:true}).waitFor({timeout:45000});
  await page.getByRole('button',{name:'核对原缺陷是否仍出现',exact:true}).click();
  let updated;
  for(let i=0;i<20;i++){updated=await get(`/api/defects/${defect.id}`);if(updated.status==='reopened')break;await page.waitForTimeout(300)}
  check(updated.status==='reopened','controlled failure should remain reproducible');
  await screenshot('business-defect-retest');
  const runId=defect.runId;
  const caseId=defect.caseId;
  const oldRoutes=[
    [`/runs/${runId}`,`/tasks/${runId}?view=run`],
    [`/report/${runId}`,`/reports/${runId}`],
    [`/report/${runId}/failures/${caseId}`,`/reports/${runId}?case=${caseId}`],
    [`/ai-analysis?runId=${runId}&caseId=${caseId}`,`/reports/${runId}?case=${caseId}`],
    ['/tasks?view=runs','/runs'],
    ['/documents',`/projects/${projectId}?view=apis`],
    ['/environments',`/projects/${projectId}?view=environment`],
    [`/tasks/${runId}?view=results`,`/reports/${runId}`],
  ];
  for(const [from,to] of oldRoutes){await visit(from);await page.waitForURL(base+to)}
  const docs=await get(`/api/projects/${projectId}/documents`);
  await visit(`/documents/${docs[0].id}/compare?with=${docs[0].id}`);
  const other=await page.locator('#topbar-project option').evaluateAll(options=>options.find(option=>option.value&&!option.selected).value);
  await page.locator('#topbar-project').selectOption(other);
  await page.waitForURL(`${base}/projects/${other}?view=apis`);
  check(new URL(page.url()).searchParams.size===1,'stale document query retained');
  await page.locator('#topbar-project').selectOption(projectId);
  let detailStates=0;
  for(const width of [1440,1024,768,375]){
    await page.setViewportSize({width,height:1000});
    for(const path of [`/reports/${runId}?case=${caseId}`,`/defects/${defect.id}`,`/tasks/${runId}?view=run`,'/cases/shopping-order']){
      await visit(path);
      const sizes=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,main:document.querySelector('.app-main').scrollWidth,client:document.querySelector('.app-main').clientWidth}));
      check(sizes.doc<=width+2&&sizes.main<=sizes.client+2,`detail overflow ${width} ${path} ${JSON.stringify(sizes)}`);
      check(await page.locator('.app-sidebar').count()===1,'duplicate detail navigation shell');
      detailStates++;
    }
  }
  await page.setViewportSize({width:1440,height:1000});
  await visit('/professional');await screenshot('01-professional');
  await visit('/');await screenshot('00-global-workbench');
  await visit('/agents/api');await screenshot('02-api-workbench');
  return {legacyRoutes:oldRoutes.length,detailStates,documentProjectSwitch:true,defectSeverityPersisted:true,actualRetest:true,retestRunId:updated.latestRunId,defectStatus:updated.status};
}
