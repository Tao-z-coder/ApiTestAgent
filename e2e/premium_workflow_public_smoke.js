async (page) => {
  const base = 'http://152.136.19.189:30002';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const run = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({width:1440,height:900});
  await page.goto(base + '/', {waitUntil:'networkidle'});
  await page.getByRole('combobox',{name:'当前项目'}).selectOption(project);
  const routes = [
    ['/', ''], ['/projects','项目管理'],
    [`/projects/${project}?view=overview`,'TrainTicket'],
    [`/projects/${project}?view=apis`,'TrainTicket'],
    [`/projects/${project}?view=environment`,'TrainTicket'],
    [`/projects/${project}?view=tasks`,'TrainTicket'],
    ['/plans','测试计划'], ['/runs','执行中心'],
    ['/reports','测试报告'], ['/reports?view=ai','测试报告'],
    [`/reports/${run}`,'TrainTicket'],
    [`/tasks/${run}?view=run`,'TrainTicket'],
    ['/defects','缺陷管理'], ['/plans/new','创建测试计划'],
  ];
  let states=0;
  for (const width of [1440,1024,768,375]) {
    await page.setViewportSize({width,height:900});
    for (const [route, heading] of routes) {
      const response=await page.goto(base+route,{waitUntil:'networkidle'});
      const title=(await page.locator('h1').first().textContent())||'';
      const navCount=await page.locator('.sidebar-nav .nav-item').count();
      const geo=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,main:document.querySelector('.app-main')?.scrollWidth||0,client:document.querySelector('.app-main')?.clientWidth||0}));
      if(response?.status()!==200||!title.includes(heading)||navCount!==6||geo.doc>width+2||geo.main>geo.client+2)
        throw new Error(`${width} ${route}: ${JSON.stringify({status:response?.status(),title,navCount,geo})}`);
      states++;
      if (width===1440 && route===`/tasks/${run}?view=run`) await page.screenshot({path:'/data/Apitest/e2e/premium-public-run-flow-1440.png',fullPage:true});
      if (width===1440 && route===`/projects/${project}?view=overview`) await page.screenshot({path:'/data/Apitest/e2e/premium-public-project-1440.png',fullPage:true});
      if (width===375 && route===`/reports/${run}`) await page.screenshot({path:'/data/Apitest/e2e/premium-public-report-375.png',fullPage:true});
    }
  }
  await page.setViewportSize({width:1440,height:900});
  await page.goto(`${base}/tasks/${run}?view=run`,{waitUntil:'networkidle'});
  if(await page.getByText('执行日志',{exact:true}).count()) throw new Error('raw log heading still shown');
  if(await page.locator('.run-flow-stages li').count()!==3) throw new Error('run stages are missing');
  await page.getByRole('link',{name:/查看测试报告/}).click();
  await page.waitForURL(new RegExp(`/reports/${run}$`));
  await page.getByRole('link',{name:'查看证据 →'}).first().click();
  await page.waitForURL(/\/reports\/[^?]+\?case=/);
  await page.locator('.ai-sections article').first().waitFor();
  await page.reload({waitUntil:'networkidle'});
  if(!page.url().includes('?case=')) throw new Error('report case context lost after refresh');
  await page.goto(base+'/reports?view=ai',{waitUntil:'networkidle'});
  await page.getByRole('link',{name:/查看诊断/}).first().click();
  await page.waitForURL(/\/reports\/[^?]+\?case=/);
  await page.goto(base+'/plans/new',{waitUntil:'networkidle'});
  await page.getByText('接口序列测试',{exact:true}).waitFor();
  await page.getByText('规划中 · 暂不可创建').waitFor();
  if(errors.length) throw new Error(errors.join(' | '));
  return {states,navItems:6,runStages:3,rawLogVisible:false,reportCaseRefresh:true,aiHistoryDeepLink:true,sequenceMarkedPlanned:true,pageErrors:0};
}
