async (page) => {
  const routes = [
    '/',
    '/plans/new',
    '/plans/201b4add-adca-44e7-9ffb-f450196a9c97/edit',
    '/runs',
    '/runs/06efc56d-0296-4c02-a3ac-b54282d56050',
    '/report/06efc56d-0296-4c02-a3ac-b54282d56050',
  ];
  const widths = [375, 768, 1024, 1440];
  const results = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 812 });
    for (const route of routes) {
      await page.goto('http://152.136.19.189:30002' + route, { waitUntil: 'networkidle' });
      const result = await page.evaluate(() => ({
        viewport: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        title: document.title,
        heading: document.querySelector('h1')?.textContent?.trim() || '',
      }));
      results.push({ width, route, ...result, overflow: result.documentWidth > result.viewport });
    }
  }
  return results;
}
