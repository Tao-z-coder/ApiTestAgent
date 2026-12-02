import type { IconName } from '../components/ui/Icon'

export type NavigationItem = { id: string; label: string; to: string; icon: IconName; group?: string }
export type Breadcrumb = { label: string; to?: string }
export const apiNavigation: NavigationItem[] = [
  { id: 'overview', label: '工作台', to: '/agents/api', icon: 'overview', group: '概览' },
  { id: 'plans', label: '测试计划', to: '/plans', icon: 'task', group: '测试过程' },
  { id: 'runs', label: '执行中心', to: '/runs', icon: 'play', group: '测试过程' },
  { id: 'cases', label: '用例库', to: '/cases', icon: 'document', group: '结果分析' },
  { id: 'reports', label: '测试报告', to: '/reports', icon: 'report', group: '结果分析' },
  { id: 'defects', label: '缺陷管理', to: '/defects', icon: 'defect', group: '结果分析' },
]
export const globalNavigation: NavigationItem[] = [
  { id: 'workspace', label: '工作台', to: '/', icon: 'overview', group: '工作空间' },
  { id: 'systems', label: '系统管理', to: '/tool/systems', icon: 'monitor', group: '工作空间' },
  { id: 'tasks', label: '任务中心', to: '/tool/tasks', icon: 'task', group: '工作空间' },
  { id: 'professional', label: '专业测试', to: '/professional', icon: 'flask', group: '工作空间' },
  { id: 'impact', label: '影响与覆盖', to: '/tool/impact', icon: 'pulse', group: '工作空间' },
  { id: 'assets', label: '测试资产', to: '/tool/assets', icon: 'cube', group: '工作空间' },
  { id: 'knowledge', label: '测试知识', to: '/tool/knowledge', icon: 'book', group: '工作空间' },
  { id: 'change-impact', label: '变更影响分析智能体', to: '/tool/change-impact', icon: 'workflow', group: '工作空间' },
  { id: 'code-graph', label: '代码知识图谱', to: '/tool/code-graph', icon: 'graph', group: '工作空间' },
  { id: 'models', label: '模型管理', to: '/tool/models', icon: 'layers', group: '管理与运维' },
  { id: 'agents', label: '智能体管理', to: '/tool/agents', icon: 'bot', group: '管理与运维' },
  { id: 'skills', label: 'Skills 管理', to: '/tool/skills', icon: 'code', group: '管理与运维' },
  { id: 'sandbox', label: '沙箱管理', to: '/tool/sandbox', icon: 'cube', group: '管理与运维' },
  { id: 'permissions', label: '权限管理', to: '/tool/permissions', icon: 'shield', group: '管理与运维' },
  { id: 'monitoring', label: '运行监控', to: '/tool/monitoring', icon: 'chart', group: '管理与运维' },
  { id: 'integrations', label: '外部集成', to: '/tool/integrations', icon: 'link', group: '管理与运维' },
]

export function resolveNavigation(path: string, search = ''): { scope: 'api' | 'global'; activeId: string; breadcrumbs: Breadcrumb[]; agentId?: string } {
  path = path.replace(/\/+$/, '') || '/'
  if (path === '/tool/management') path = '/tool/agents'
  const globalItem = globalNavigation.find(item => item.to === path)
  if (globalItem || path === '/workspace') {
    const item = globalItem || globalNavigation[0]
    return { scope: 'global', activeId: item.id, breadcrumbs: [{ label: item.label }] }
  }
  const agent = agentRegistry.find(item => item.id !== 'api' && item.to === path)
  if (agent) return { scope: 'global', activeId: 'professional', agentId: agent.id, breadcrumbs: [{ label: '专业测试', to: '/professional' }, { label: agent.name }] }
  const view = new URLSearchParams(search).get('view') || ''
  let activeId = ''
  let detail = ''
  let label = ''
  if (path === '/agents/api') activeId = 'overview'
  else if (/^\/projects(?:\/|$)/.test(path)) {
    label = '项目管理'
    if (path !== '/projects') detail = ({ overview: '项目概览', apis: '接口资产', environment: '测试环境', ui: 'UI 测试资源', tasks: '项目任务' } as Record<string, string>)[view] || '项目概览'
  } else if (path.startsWith('/documents')) { label = '接口资产'; detail = path.endsWith('/compare') ? '文档版本对比' : '' }
  else if (path === '/environments') label = '测试环境'
  else if (path.startsWith('/plans') || path.startsWith('/smart') || path === '/tasks/new') {
    activeId = 'plans'
    detail = path === '/plans/ui-to-api/new' ? '从 UI 测试生成' : path.endsWith('/edit') ? '编辑测试计划' : path.endsWith('/new') ? '新建测试计划' : ''
  } else if (path === '/tasks') activeId = view === 'runs' ? 'runs' : 'plans'
  else if (path.startsWith('/tasks/')) {
    const smartTask = path === '/tasks/shopping-ui-to-api'
    activeId = smartTask ? 'runs' : ({ definition: 'plans', results: 'reports', diagnosis: 'reports', regression: 'defects' } as Record<string, string>)[view] || 'runs'
    detail = smartTask ? view === 'results' ? '生成结果' : view === 'technical' ? '技术详情' : '生成进度' : ({ definition: '测试定义', results: '测试结果', diagnosis: '结果诊断', regression: '缺陷复测' } as Record<string, string>)[view] || '执行监控'
  } else if (path.startsWith('/runs')) { activeId = 'runs'; detail = path === '/runs' ? '' : '执行详情' }
  else if (path.startsWith('/cases')) { activeId = 'cases'; detail = path === '/cases' ? '' : '用例详情' }
  else if (path.startsWith('/reports') || path.startsWith('/report/') || path === '/ai-analysis') {
    activeId = 'reports'
    detail = path === '/reports/compare' ? '历史报告对比' : path === '/ai-analysis' || view === 'ai' ? 'AI 分析历史' : path === '/reports' ? '' : '报告详情'
  } else if (path.startsWith('/defects')) { activeId = 'defects'; detail = path === '/defects' ? '' : '缺陷详情' }
  else return { scope: 'global', activeId: '', breadcrumbs: [{ label: '页面不存在' }] }
  const current = apiNavigation.find(item => item.id === activeId)
  const breadcrumbs: Breadcrumb[] = [{ label: '专业测试', to: '/professional' }, { label: '接口测试智能体', to: '/agents/api' }]
  breadcrumbs.push({ label: label || current?.label || '工作台', ...(detail ? { to: label ? '/projects' : current?.to } : {}) })
  if (detail) breadcrumbs.push({ label: detail })
  return { scope: 'api', activeId, breadcrumbs }
}

export function projectSwitchTarget(path: string, search: string, id: string): string | null {
  if (path.startsWith('/documents/')) return id ? `/projects/${encodeURIComponent(id)}?view=apis` : '/projects'
  if (path.startsWith('/projects/')) {
    const view = new URLSearchParams(search).get('view')
    return id ? `/projects/${encodeURIComponent(id)}${view ? `?view=${encodeURIComponent(view)}` : ''}` : '/projects'
  }
  if (path === '/tasks/new' || path.startsWith('/plans/') || path.startsWith('/smart/')) return '/plans'
  if (path.startsWith('/tasks/') || path.startsWith('/runs/')) return '/runs'
  if (path.startsWith('/cases/')) return '/cases'
  if (path.startsWith('/reports/') || path.startsWith('/report/')) return '/reports'
  if (path.startsWith('/defects/')) return '/defects'
  return null
}

export const agentRegistry = [
  { id: 'api', name: '接口测试智能体', short: 'API', icon: 'activity' as const, to: '/agents/api', available: true, description: '从接口准备到结果分析，让测试计划、执行与质量证据连成闭环。', tags: ['接口校验', '自动执行', '结果诊断'] },
  { id: 'performance', name: '性能测试与分析智能体', short: 'PERF', icon: 'play' as const, to: '/agents/performance', available: true, description: '面向负载、响应时间与系统容量的专业测试与分析。', tags: ['负载测试', '性能分析'] },
  { id: 'web', name: 'Web测试智能体', short: 'WEB', icon: 'browser' as const, to: '/agents/web', available: true, description: '面向 Web 应用的页面交互与业务流程测试。', tags: ['页面交互', '业务流程'] },
  { id: 'mobile', name: '移动端测试智能体', short: 'MOBILE', icon: 'mobile' as const, to: '/agents/mobile', available: true, description: '面向移动应用的交互、功能与设备场景测试。', tags: ['移动应用', '设备场景'] },
  { id: 'specification', name: '技术规范审查智能体', short: 'REVIEW', icon: 'book' as const, to: '/agents/specification', available: true, description: '围绕技术规范与约定检查实现的一致性。', tags: ['规范检查', '一致性审查'] },
  { id: 'compatibility', name: '兼容性适配智能体', short: 'COMPAT', icon: 'layers' as const, to: '/agents/compatibility', available: true, description: '面向不同环境与平台的兼容性验证。', tags: ['环境兼容', '平台适配'] },
]

// A remembered URL may only restore an existing API route on this origin.
export function safeAgentReturn(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/agents/api'
  try {
    const url = new URL(value, 'https://navigation.local')
    return url.origin === 'https://navigation.local' && resolveNavigation(url.pathname, url.search).scope === 'api' ? `${url.pathname}${url.search}${url.hash}` : '/agents/api'
  } catch { return '/agents/api' }
}
