async (page) => {
  const base = 'http://152.136.19.189:30002';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const emptyProject = 'f54dfaf1-25f9-48b9-90d3-f4ad95aa60b6';
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({width:1440,height:900});
  await page.goto(base+'/',{waitUntil:'networkidle'});
  await page.getByRole('combobox',{name:'当前项目'}).selectOption(project);
  const widths = [1440,1024,768,375];
  const states = [];
  for (const width of widths) {
    await page.setViewportSize({width,height:900});
    const response = await page.goto(base+'/',{waitUntil:'networkidle'});
    const order = await page.evaluate(() => {
      const ribbon = document.querySelector('.workbench-route')?.getBoundingClientRect();
      const metrics = document.querySelector('.workbench-stat-grid')?.getBoundingClientRect();
      const main = document.querySelector('.app-main');
      return { ribbonTop:ribbon?.top, ribbonBottom:ribbon?.bottom, metricsTop:metrics?.top,
        documentWidth:document.documentElement.scrollWidth, mainScroll:main?.scrollWidth, mainWidth:main?.clientWidth };
    });
    const stepCount = await page.locator('.workbench-route-step').count();
    const metricCount = await page.locator('.workbench-stat').count();
    const action = page.locator('.workbench-route-action');
    if(response?.status()!==200 || stepCount!==3 || metricCount!==4 || !order.ribbonTop || !order.metricsTop ||
      order.ribbonBottom > order.metricsTop || order.documentWidth > width+2 || (order.mainScroll||0) > (order.mainWidth||0)+2 || !(await action.isVisible()))
      throw new Error(`${width}: ${JSON.stringify({status:response?.status(),stepCount,metricCount,order})}`);
    if(width===1440 || width===375) await page.screenshot({path:`/data/Apitest/e2e/workbench-public-ribbon-${width}-20261111.png`,fullPage:true});
    states.push({width,steps:stepCount,metrics:metricCount,ribbonAboveMetrics:true});
  }
  await page.setViewportSize({width:1440,height:900});
  await page.goto(base+'/',{waitUntil:'networkidle'});
  const action = page.locator('.workbench-route-action');
  if(!(await action.getAttribute('href'))?.startsWith('/reports/')) throw new Error('report action has no report target');
  await action.click();
  await page.waitForURL(/\/reports\/[0-9a-f-]{36}$/);
  await page.goto(base+'/',{waitUntil:'networkidle'});
  await page.getByRole('combobox',{name:'当前项目'}).selectOption(emptyProject);
  await page.waitForFunction(() => document.querySelector('.workbench-route-action')?.textContent?.includes('准备接口'));
  const emptyStates = await page.locator('.workbench-route-step').evaluateAll((items) => items.map((item) => item.getAttribute('data-state')));
  if(emptyStates.join(',')!=='current,waiting,waiting') throw new Error(`empty project: ${emptyStates}`);
  await page.emulateMedia({reducedMotion:'reduce'});
  const animation = await page.locator('.workbench-route-step[data-state="current"] .workbench-route-node').evaluate((item) => getComputedStyle(item).animationName);
  if(animation!=='none') throw new Error(`reduced motion ignored: ${animation}`);
  if(errors.length) throw new Error(errors.join(' | '));
  return {routeStates:states,actionOpenedReport:true,emptyProjectStates:emptyStates,reducedMotion:true,pageErrors:0};
}
