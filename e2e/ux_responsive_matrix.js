async (page) => {
  const base = 'http://127.0.0.1:30012';
  const project = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080';
  const run = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  const routes = ['/', '/projects',
    ...['overview','apis','environment','quality'].map((view) => `/projects/${project}?view=${view}`),
    '/tasks?view=plans','/tasks?view=runs','/tasks/new',
    ...['definition','run','results','diagnosis','regression'].map((view) => `/tasks/${run}?view=${view}`)];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const results = [];
  await page.goto(`${base}/projects/${project}`, { waitUntil: 'networkidle' });
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 812 });
    for (const route of routes) {
      const response = await page.goto(base + route, { waitUntil: 'networkidle' });
      const geometry = await page.evaluate(() => {
        const main = document.querySelector('.app-main');
        return { document: document.documentElement.scrollWidth, mainScroll: main?.scrollWidth || 0,
          mainClient: main?.clientWidth || 0, viewport: innerWidth, content: main?.textContent?.trim().length || 0 };
      });
      if (response?.status() !== 200 || geometry.document > width + 2 || geometry.mainScroll > geometry.mainClient + 2 || geometry.content < 40)
        throw new Error(`${width} ${route}: ${JSON.stringify(geometry)}`);
      results.push({ width, route });
      if ((width === 375 || width === 1440) && ['/', `/projects/${project}?view=apis`, `/tasks/${run}?view=diagnosis`].includes(route)) {
        const key = route === '/' ? 'home' : route.includes('view=apis') ? 'apis' : 'diagnosis';
        await page.screenshot({ path: `/data/Apitest/e2e/ux-final-${key}-${width}.png`, fullPage: true });
      }
    }
  }
  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  return { checked: results.length, widths: [375,768,1024,1440], routes: routes.length, overflow: false, pageErrors: 0 };
}
