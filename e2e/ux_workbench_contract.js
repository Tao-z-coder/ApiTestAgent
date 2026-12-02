async (page) => {
  await page.goto('http://127.0.0.1:30012/projects/ffa52ca7-ab26-4b8e-9851-4b9fa0352080', { waitUntil: 'networkidle' });
  await page.goto('http://127.0.0.1:30012/', { waitUntil: 'networkidle' });
  if (await page.locator('.workbench-priority').count() !== 1) throw new Error('next action missing');
  if (await page.locator('#plans-heading').count()) throw new Error('full plan list duplicated on workbench');
  const navCount = await page.locator('.sidebar-nav .nav-item').count();
  if (navCount !== 3) throw new Error(`expected 3 primary navigation items, got ${navCount}`);
  return { nextAction: true, planListOwnedByTasks: true, navCount };
}
