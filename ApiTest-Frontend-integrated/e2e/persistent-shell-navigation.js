async (page) => {
  page.setDefaultTimeout(10000);
  const base='http://127.0.0.1:30017';
  const expected=['工作台','系统管理','任务中心','专业测试','影响与覆盖','测试资产','测试知识','变更影响分析智能体','代码知识图谱','模型管理','智能体管理','Skills 管理','沙箱管理','权限管理','运行监控','外部集成'];
  const modules=[['工作台','/agents/api'],['测试计划','/plans'],['执行中心','/runs'],['用例库','/cases'],['测试报告','/reports'],['缺陷管理','/defects']];
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const check=(value,message)=>{if(!value)throw new Error(message)};
  const visit=async path=>{const r=await page.goto(base+path,{waitUntil:'networkidle'});check(r.status()===200,`HTTP ${r.status()} ${path}`)};
  const primary=()=>page.locator('.sidebar-nav > ul > li > .nav-item');
  const names=async()=>primary().evaluateAll(items=>items.map(item=>item.getAttribute('aria-label')));
  const screenshot=async name=>page.screenshot({path:`output/playwright/${name}.png`,fullPage:true,animations:'disabled'});
  const assertShell=async()=>{
    check(await page.locator('.app-topbar').count()===1&&await page.locator('.app-sidebar').count()===1,'one Header and one sidebar');
    check((await names()).join('|')===expected.join('|'),'complete primary navigation persists');
    check(!/待接入|已接入|尚未接入/.test(await page.locator('.app-sidebar').innerText()),'no auxiliary integration status in navigation');
  };
  await page.setViewportSize({width:1440,height:1000});
  await visit('/');
  await assertShell();
  check((await page.locator('.sidebar-nav > ul > .nav-group-label').allTextContents()).join('|')==='工作空间|管理与运维','primary groups');
  const project=await page.locator('#topbar-project').inputValue();
  await page.locator('.sidebar-nav').getByRole('button',{name:'专业测试',exact:true}).click();
  check(await page.locator('#professional-agent-navigation .professional-agent-item svg').count()===6,'all agent entries have icons');
  await screenshot('20261130-global-navigation');
  if (await page.locator('.api-agent-entry').getByRole('button',{name:'接口测试智能体',exact:true}).getAttribute('aria-expanded') !== 'true') await page.locator('.api-agent-entry').getByRole('button',{name:'接口测试智能体',exact:true}).click();
  await page.locator('#api-function-navigation').getByRole('link',{name:'工作台',exact:true}).click();
  await page.waitForURL(base+'/agents/api');
  await assertShell();
  check(await page.locator('#topbar-project').inputValue()===project,'project retained');
  const secondary=page.getByRole('navigation',{name:'接口测试功能',exact:true});
  check(await secondary.count()===1,'third-level function navigation');
  check(await page.locator('.api-agent-entry').getByRole('navigation',{name:'接口测试功能',exact:true}).count()===1,'API functions are third-level children of the agent');
  check(await page.locator('.app-content-column .agent-module-navigation').count()===0,'top function navigation removed');
  check((await secondary.locator('.agent-module-group-label').allTextContents()).join('|')==='概览|测试过程|结果分析','API groups preserved');
  check((await secondary.getByRole('link').allTextContents()).join('|')===modules.map(i=>i[0]).join('|'),'six API modules');
  await screenshot('20261130-api-workbench');
  for(const [label,path] of modules){
    await secondary.getByRole('link',{name:label,exact:true}).click();
    await page.waitForURL(base+path);
    await page.waitForLoadState('networkidle');
    await assertShell();
    check(await secondary.locator('[aria-current="page"]').getAttribute('href')===path,`secondary selection ${label}`);
    check(await page.locator('.sidebar-nav').getByRole('button',{name:'专业测试',exact:true}).getAttribute('aria-expanded')==='true','professional context expanded');
  }
  await secondary.getByRole('link',{name:'测试计划',exact:true}).click();
  await secondary.getByRole('link',{name:'执行中心',exact:true}).click();
  await page.goBack();await page.waitForURL(base+'/plans');
  await page.goForward();await page.waitForURL(base+'/runs');
  await page.reload({waitUntil:'networkidle'});await assertShell();
  check(await secondary.locator('[aria-current="page"]').getAttribute('href')==='/runs','refresh and history');
  await page.getByRole('button',{name:'折叠主导航',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.app-sidebar').getBoundingClientRect().width===64);
  check(await secondary.isHidden(),'collapsed primary rail hides the third-level navigation');
  await screenshot('20261130-collapsed-navigation');
  await page.getByRole('button',{name:'展开主导航',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.app-sidebar').getBoundingClientRect().width===208);
  for(const label of ['模型管理','Skills 管理','权限管理','代码知识图谱']){
    await page.locator('.sidebar-nav').getByRole('link',{name:label,exact:true}).click();
    await page.waitForLoadState('networkidle');
    await page.getByRole('heading',{name:label,exact:true}).waitFor();
    await assertShell();
    check(await secondary.locator('[aria-current="page"]').count()===0,'global navigation clears API leaf selection');
  }
  await visit('/tool/management');await page.waitForURL(base+'/tool/agents');
  const routes=['/','/professional','/tool/systems','/tool/tasks','/tool/impact','/tool/assets','/tool/knowledge','/tool/change-impact','/tool/code-graph','/tool/models','/tool/agents','/tool/skills','/tool/sandbox','/tool/permissions','/tool/monitoring','/tool/integrations',...modules.map(i=>i[1]),'/plans/new'];
  let states=0;
  for(const width of [1440,1024,768,375]){
    await page.setViewportSize({width,height:1000});
    for(const path of routes){
      await visit(path);await assertShell();
      const sizes=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,width:innerWidth,main:document.querySelector('.app-main').scrollWidth,client:document.querySelector('.app-main').clientWidth}));
      check(sizes.doc<=width+2&&sizes.main<=sizes.client+2,`overflow ${width} ${path} ${JSON.stringify(sizes)}`);
      states++;
    }
  }
  await page.setViewportSize({width:375,height:900});await visit('/reports');
  const reportLink=page.getByRole('navigation',{name:'接口测试功能',exact:true}).getByRole('link',{name:'测试报告',exact:true});
  await page.getByRole('button',{name:'打开导航菜单',exact:true}).click();
  const visible=await reportLink.evaluate(el=>{const a=el.getBoundingClientRect(),b=el.closest('.sidebar-nav').getBoundingClientRect();return a.top>=b.top-1&&a.bottom<=b.bottom+1});
  check(visible,'active secondary item revealed on direct mobile visit');
  await screenshot('20261130-mobile-api-navigation');
  check(await page.locator('.app-content-column').evaluate(el=>el.inert),'mobile drawer isolates secondary navigation and business content');
  await screenshot('20261130-mobile-primary-navigation');
  await page.locator('.sidebar-nav').getByRole('link',{name:'任务中心',exact:true}).click();
  await page.waitForURL(base+'/tool/tasks');
  check(await page.locator('.app-sidebar').evaluate(el=>el.inert),'mobile selection closes drawer');
  await page.setViewportSize({width:1440,height:1000});await visit('/agents/api');
  await page.locator('.sidebar-nav').getByRole('link',{name:'模型管理',exact:true}).focus();
  await page.keyboard.press('Enter');await page.waitForURL(base+'/tool/models');
  check(!errors.length,errors.join('; '));
  return {primaryItems:16,groups:2,agents:6,secondaryModules:6,primaryPersists:true,oneSidebar:true,noStatusText:true,projectRetained:true,historyAndRefresh:true,collapsed:true,keyboard:true,mobile:true,states,pageErrors:errors};
}
