async (page) => {
  const base = 'http://152.136.19.189:30002';
  const run = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da';
  await page.goto(`${base}/tasks/${run}?view=results`, { waitUntil: 'networkidle' });
  await page.locator('.report-outcome').waitFor();
  const jsonDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载 JSON' }).click();
  const json = await jsonDownload;
  if (json.suggestedFilename() !== `apitest-report-${run}.json`) throw new Error('JSON filename mismatch');
  const junitDownload = page.waitForEvent('download');
  await page.getByRole('link', { name: '下载 JUnit XML' }).click();
  const junit = await junitDownload;
  if (!junit.suggestedFilename().includes('junit')) throw new Error('JUnit filename mismatch');
  await page.getByRole('link', { name: '历史对比' }).click();
  await page.getByRole('heading', { name: '历史报告对比' }).waitFor();
  return { json: json.suggestedFilename(), junit: junit.suggestedFilename(), compareOpened: true };
}
