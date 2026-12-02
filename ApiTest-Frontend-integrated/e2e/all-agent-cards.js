async (page) => {
  page.setDefaultTimeout(10000);
  const base='http://127.0.0.1:30017';
  const agents=[['api','接口测试智能体'],['performance','性能测试与分析智能体'],['web','Web测试智能体'],['mobile','移动端测试智能体'],['specification','技术规范审查智能体'],['compatibility','兼容性适配智能体']];
  const check=(value,message)=>{if(!value)throw new Error(message)};
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.setViewportSize({width:1440,height:1000});
  await page.goto(base+'/professional',{waitUntil:'networkidle'});
  const cards=page.locator('.agent-card');
  check(await cards.count()===6,'six cards');
  check(await cards.getByText('已接入',{exact:true}).count()===6,'all cards show connected');
  check(await cards.getByRole('link',{name:'进入智能体',exact:true}).count()===6,'six enabled enter buttons');
  check(!/待接入|接入后将在这里开放/.test((await cards.allTextContents()).join('')),'no pending copy');
  const project=await page.locator('#topbar-project').inputValue();
  await page.locator('.agent-grid').screenshot({path:'output/playwright/20261130-all-agent-cards.png',animations:'disabled'});
  for(const [id,name] of agents){
    const card=page.locator('.agent-card').filter({has:page.getByRole('heading',{name,exact:true})});
    await card.getByRole('link',{name:'进入智能体',exact:true}).click();await page.waitForURL(base+'/agents/'+id);
    if(id==='api')check(await page.locator('.api-agent-entry').getByRole('button',{name,exact:true}).count()===1,'API name toggle preserved');
    else await page.getByRole('heading',{name,exact:true}).waitFor();
    check(await page.locator('.app-sidebar').count()===1&&await page.locator('.app-topbar').count()===1,'unified shell');
    check(await page.locator('#topbar-project').inputValue()===project,'project retained');
    await page.reload({waitUntil:'networkidle'});
    check(page.url()===base+'/agents/'+id,'entry reload');
    await page.locator('.sidebar-nav').getByRole('button',{name:'专业测试',exact:true}).click();await page.waitForURL(base+'/professional');
  }
  await page.setViewportSize({width:375,height:900});await page.reload({waitUntil:'networkidle'});
  check(await page.locator('.agent-card').getByText('已接入',{exact:true}).count()===6,'mobile connected cards');
  const size=await page.locator('.app-main').evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
  check(size.scroll<=size.client+2,'mobile content fits');
  check(!errors.length,errors.join('; '));
  return {cards:6,connectedBadges:6,enterButtons:6,workingEntries:6,reload:true,projectRetained:true,apiNavigationPreserved:true,mobile:true,pageErrors:errors};
}
