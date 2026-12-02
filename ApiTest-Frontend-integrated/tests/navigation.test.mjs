import { test } from 'node:test'
import assert from 'node:assert/strict'
import ts from '../node_modules/typescript/lib/typescript.js'
import { readFileSync } from 'node:fs'
const source = readFileSync(new URL('../src/shell/navigation.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
const { apiNavigation, resolveNavigation, projectSwitchTarget, safeAgentReturn } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)

test('global entry and professional directory keep the global navigation', () => {
  assert.equal(resolveNavigation('/', '').scope, 'global')
  assert.equal(resolveNavigation('/professional', '').activeId, 'professional')
  assert.equal(resolveNavigation('/tool/knowledge', '').activeId, 'knowledge')
})
test('API navigation has exactly the six requested direct destinations', () => {
  assert.deepEqual(apiNavigation.map(i => i.label), ['工作台', '测试计划', '执行中心', '用例库', '测试报告', '缺陷管理'])
})
for (const [path, search, active, last] of [
  ['/agents/api', '', 'overview', '工作台'],
  ['/plans/abc/edit', '', 'plans', '编辑测试计划'],
  ['/plans/ui-to-api/new', '', 'plans', '从 UI 测试生成'],
  ['/tasks/abc', '?view=definition', 'plans', '测试定义'],
  ['/tasks/abc', '?view=run', 'runs', '执行监控'],
  ['/tasks/abc', '?view=results', 'reports', '测试结果'],
  ['/tasks/shopping-ui-to-api', '?view=technical&panel=evidence', 'runs', '技术详情'],
  ['/reports/compare', '', 'reports', '历史报告对比'],
  ['/cases/shopping-order', '', 'cases', '用例详情'],
  ['/defects/id', '', 'defects', '缺陷详情'],
  ['/projects/id', '?view=environment', '', '测试环境'],
]) test(`direct access restores ${path}${search}`, () => {
  const nav = resolveNavigation(path, search)
  assert.equal(nav.scope, 'api')
  assert.equal(nav.activeId, active)
  assert.equal(nav.breadcrumbs[0].to, '/professional')
  assert.equal(nav.breadcrumbs.at(-1).label, last)
  assert.equal(nav.breadcrumbs.at(-1).to, undefined)
})
test('switching projects exits detail pages and preserves the project asset tab', () => {
  assert.equal(projectSwitchTarget('/documents/old/compare', '', 'new'), '/projects/new?view=apis')
  assert.equal(projectSwitchTarget('/projects/old', '?view=environment&doc=old', 'new'), '/projects/new?view=environment')
  assert.equal(projectSwitchTarget('/tasks/old', '?view=results', 'new'), '/runs')
  assert.equal(projectSwitchTarget('/plans/old/edit', '', 'new'), '/plans')
  assert.equal(projectSwitchTarget('/reports/old', '', 'new'), '/reports')
  assert.equal(projectSwitchTarget('/runs/shopping-regression', '', 'new'), '/runs')
  assert.equal(projectSwitchTarget('/cases/shopping-order', '', 'new'), '/cases')
  assert.equal(projectSwitchTarget('/professional', '', 'new'), null)
})

test('remembered route restores query context and rejects external or unknown URLs', () => {
  assert.equal(safeAgentReturn('/tasks/shopping-ui-to-api?view=technical&panel=evidence'), '/tasks/shopping-ui-to-api?view=technical&panel=evidence')
  for (const value of [null, '//evil.example', 'https://evil.example', '/professional', '/missing', '/\\evil.example']) assert.equal(safeAgentReturn(value), '/agents/api')
})
