async (page) => {
  page.setDefaultTimeout(10000);
  const base='http://127.0.0.1:30017';
  const modules=[['工作台','/agents/api'],['测试计划','/plans'],['执行中心','/runs'],['用例库','/cases'],['测试报告','/reports'],['缺陷管理','/defects']];
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const check=(value,message)=>{if(!value)throw new Error(message)};
  const visit=async path=>{await page.goto(base+path,{waitUntil:'networkidle'})};
  const tree=()=>page.locator('.api-agent-entry');
  const functions=()=>tree().getByRole('navigation',{name:'接口测试功能',exact:true});
  const shell=async()=>{
    check(await page.locator('.app-sidebar').count()===1&&await page.locator('.app-topbar').count()===1,'one sidebar and Header');
    check(await page.locator('.sidebar-nav > ul > li > .nav-item').count()===16,'global navigation retained');
    check(await page.locator('.app-content-column .agent-module-navigation').count()===0,'API function navigation must not be at the top of the content');
    check(!/待接入|已接入/.test(await page.locator('.app-sidebar').innerText()),'no auxiliary integration text');
  };
  await page.setViewportSize({width:1440,height:1000});await visit('/agents/api');await shell();
  const project=await page.locator('#topbar-project').inputValue();
  check(await functions().count()===1,'API functions are children of the API agent');
  check((await functions().locator('.agent-module-group-label').allTextContents()).join('|')==='概览|测试过程|结果分析','three function groups');
  check((await functions().getByRole('link').allTextContents()).join('|')===modules.map(i=>i[0]).join('|'),'six third-level functions');
  for(const [label,path] of modules){
    await functions().getByRole('link',{name:label,exact:true}).click();await page.waitForURL(base+path);await page.waitForLoadState('networkidle');await shell();
    check(await functions().locator('[aria-current="page"]').getAttribute('href')===path,'third-level selected route');
  }
  const toggle=tree().getByRole('button',{name:'接口测试智能体',exact:true});
  await toggle.click();check(await functions().isHidden(),'API function tree collapses');
  await tree().getByRole('button',{name:'接口测试智能体',exact:true}).click();
  await functions().getByRole('link',{name:'测试计划',exact:true}).focus();await page.keyboard.press('Enter');await page.waitForURL(base+'/plans');
  await functions().getByRole('link',{name:'执行中心',exact:true}).click();await page.goBack();await page.waitForURL(base+'/plans');await page.goForward();await page.waitForURL(base+'/runs');
  await page.reload({waitUntil:'networkidle'});await functions().getByRole('link',{name:'执行中心',exact:true}).waitFor({state:'visible'});
  check(await page.locator('#topbar-project').inputValue()===project,'project survives tree navigation and refresh');
  await page.getByRole('button',{name:'折叠主导航',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.app-sidebar').getBoundingClientRect().width===64);
  check(await functions().isHidden(),'collapsed main rail hides descendants');
  await page.locator('.sidebar-nav').getByRole('button',{name:'专业测试',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.app-sidebar').getBoundingClientRect().width===208);
  await functions().getByRole('link',{name:'执行中心',exact:true}).waitFor({state:'visible'});
  let states=0;
  for(const width of [1440,1024,768,375]){
    await page.setViewportSize({width,height:1000});
    for(const [label,path] of modules){
      await visit(path);await shell();
      if(width<=760)await page.getByRole('button',{name:'打开导航菜单',exact:true}).click();
      const link=functions().getByRole('link',{name:label,exact:true});await link.waitFor({state:'visible'});
      const size=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,main:document.querySelector('.app-main').scrollWidth,client:document.querySelector('.app-main').clientWidth,nav:document.querySelector('.sidebar-nav').scrollWidth,navClient:document.querySelector('.sidebar-nav').clientWidth}));
      check(size.doc<=width+2&&size.main<=size.client+2&&size.nav<=size.navClient+2,`overflow ${width} ${path} ${JSON.stringify(size)}`);
      if(width<=760){await link.click();check(await page.locator('.app-sidebar').evaluate(el=>el.inert),'mobile function choice closes navigation')}
      states++;
    }
  }
  await page.setViewportSize({width:1440,height:1100});await visit('/agents/api');
  await page.screenshot({path:'output/playwright/20261130-third-level-api-layout.png',fullPage:true,animations:'disabled'});
  await tree().screenshot({path:'output/playwright/20261130-third-level-api-tree.png',animations:'disabled'});
  check(!errors.length,errors.join('; '));
  return {hierarchy:['专业测试','接口测试智能体','六项功能'],topNavigationRemoved:true,globalItems:16,oneSidebar:true,groups:3,modules:6,collapsible:true,historyAndRefresh:true,projectRetained:true,keyboard:true,mobile:true,states,pageErrors:errors};
}
