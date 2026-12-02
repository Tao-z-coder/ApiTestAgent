async (page) => {
  const base='http://152.136.19.189:30002';
  const populated='ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const empty='f54dfaf1-25f9-48b9-90d3-f4ad95aa60b6';
  const run='60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  const errors=[];
  page.on('pageerror', error=>errors.push(error.message));
  const results=[];
  await page.setViewportSize({width:1440,height:900});
  await page.goto(base+'/',{waitUntil:'networkidle'});
  await page.getByRole('combobox',{name:'当前项目'}).selectOption(populated);
  for(const width of [1440,1024,768,375]) {
    await page.setViewportSize({width,height:900});
    await page.goto(base+'/',{waitUntil:'networkidle'});
    await page.getByText('让接口测试更高效，让接口质量风险更可控',{exact:true}).waitFor();
    const metrics=await page.locator('.workbench-stat').count();
    const states=await page.locator('.workbench-route-step').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-state')));
    const geometry=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,main:document.querySelector('.app-main')?.scrollWidth||0,client:document.querySelector('.app-main')?.clientWidth||0}));
    if(metrics!==4||states.join(',')!=='completed,completed,current'||geometry.doc>width+2||geometry.main>geometry.client+2) throw new Error(`${width}: ${JSON.stringify({metrics,states,geometry})}`);
    if(width===1440) await page.screenshot({path:'/data/Apitest/e2e/workbench-public-redesign-1440.png',fullPage:true});
    if(width===375) await page.screenshot({path:'/data/Apitest/e2e/workbench-public-redesign-375.png',fullPage:true});
    results.push({width,metrics,states});
  }
  await page.setViewportSize({width:1440,height:900});
  await page.goto(base+'/',{waitUntil:'networkidle'});
  await page.getByRole('combobox',{name:'当前项目'}).selectOption(empty);
  await page.waitForFunction(()=>document.querySelector('.workbench-route-step')?.getAttribute('data-state')==='current');
  const emptyStates=await page.locator('.workbench-route-step').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-state')));
  if(emptyStates.join(',')!=='current,waiting,waiting') throw new Error(`empty project states: ${emptyStates}`);
  await page.getByRole('combobox',{name:'当前项目'}).selectOption(populated);
  await page.goto(base+'/reports/'+run,{waitUntil:'networkidle'});
  const checks=page.locator('.report-check-chip');
  await checks.first().waitFor();
  const names=await checks.allTextContents();
  if(!names.some(x=>x.includes('服务端异常')&&x.includes('ST101'))||!names.some(x=>x.includes('未声明方法响应异常')&&x.includes('ST204'))) throw new Error(`check descriptions: ${names}`);
  await checks.filter({hasText:'未声明方法响应异常'}).click();
  if(await page.locator('.report-findings tbody tr').count()<1) throw new Error('translated check filter has no results');
  await page.getByRole('link',{name:'查看证据 →'}).first().click();
  await page.waitForURL(/\?case=/);
  await page.locator('.diagnosis-checks').getByText('服务端异常').first().waitFor();
  const mainText=await page.locator('main').innerText();
  if(/Schemathesis|模糊测试|接口接口测试平台/i.test(mainText)) throw new Error('old user-facing copy remains');
  await page.goto(base+'/',{waitUntil:'networkidle'});
  await page.emulateMedia({reducedMotion:'reduce'});
  const reduced=await page.locator('.workbench-route-step').first().evaluate(node=>getComputedStyle(node).animationName);
  if(reduced!=='none') throw new Error(`reduced motion was not respected: ${reduced}`);
  if(errors.length) throw new Error(errors.join(' | '));
  return {responsiveStates:results.length,emptyProjectStates:emptyStates,checkNames:names,filterWorked:true,detailTranslated:true,reducedMotion:true,pageErrors:0};
}
