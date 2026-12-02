import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Icon from '../components/ui/Icon'
import { useProject } from '../components/ProjectContext'
import { enterpriseApi } from '../api/enterprise'
import { globalNavigation } from './navigation'
import { formatDateTime } from '../utils/format'
import StatusChip from '../components/ui/StatusChip'

export function GlobalWorkbench() {
  const { projects, projectId, currentProject, loading, error, refresh } = useProject()
  const metrics = useQuery({ queryKey: ['project-overview', projectId], queryFn: () => enterpriseApi.projectOverview(projectId), enabled: Boolean(projectId) })
  const runs = useQuery({ queryKey: ['project-runs', projectId], queryFn: () => enterpriseApi.listRuns(projectId), enabled: Boolean(projectId) })
  return <div className="page-wrap tool-page">
    <div className="page-header"><div><p className="page-eyebrow">TESTING WORKSPACE</p><h1 className="page-title mt-2">工作台</h1><p className="page-subtitle">集中管理测试工作，从专业能力到质量证据。</p></div><Link to="/projects" className="btn-secondary"><Icon name="project" />管理项目</Link></div>
    {error && <p className="inline-alert mb-4" role="alert">项目加载失败：{error} <button type="button" className="surface-link" onClick={refresh}>重新加载</button></p>}
    <section className="tool-welcome"><div><span className="tool-welcome-label"><Icon name="ai" />专业测试</span><h2>让每一次测试，都有清晰的路径</h2><p>选择测试智能体，在同一个工作空间完成计划、执行与分析。</p><Link to="/professional" className="btn-primary">选择测试智能体 <span aria-hidden="true">→</span></Link></div><div className="tool-welcome-flow" aria-label="测试工作流程"><span><Icon name="task" />制定计划</span><i aria-hidden="true">→</i><span><Icon name="play" />执行测试</span><i aria-hidden="true">→</i><span><Icon name="report" />分析结果</span></div></section>
    <div className="tool-section-heading"><h2>项目概览</h2><span>{currentProject?.name || (loading ? '正在加载…' : '尚未选择项目')} · 接口测试</span></div>
    <div className="tool-metrics">{[
      { label: '项目总数', value: loading ? '…' : error ? '—' : projects.length, to: '/projects', icon: 'project' as const },
      { label: '接口资产', value: metrics.isLoading ? '…' : metrics.data?.operationCount ?? '—', to: projectId ? `/projects/${projectId}?view=apis` : '/projects', icon: 'document' as const },
      { label: '累计执行', value: metrics.isLoading ? '…' : metrics.data?.runCount ?? '—', to: '/runs', icon: 'play' as const },
      { label: '待处理缺陷', value: metrics.isLoading ? '…' : metrics.data?.openDefectCount ?? '—', to: '/defects', icon: 'defect' as const },
    ].map(item => <Link className="tool-metric card-saas" key={item.label} to={item.to}><span>{item.label}<Icon name={item.icon} /></span><strong>{item.value}</strong><small>查看详情 →</small></Link>)}</div>
    {metrics.isError && <p className="inline-alert mt-4" role="alert">项目指标暂时无法读取：{metrics.error.message}</p>}
    <div className="tool-workspace-grid"><section className="card-saas p-5"><div className="panel-heading"><h2>常用入口</h2></div><div className="tool-shortcuts"><Link to="/professional"><Icon name="ai" /><span><strong>专业测试</strong><small>选择测试智能体</small></span><span aria-hidden="true">→</span></Link><Link to="/plans/new"><Icon name="plus" /><span><strong>创建接口测试计划</strong><small>定义范围与测试策略</small></span><span aria-hidden="true">→</span></Link><Link to="/reports"><Icon name="report" /><span><strong>查看测试报告</strong><small>回溯结果与失败证据</small></span><span aria-hidden="true">→</span></Link></div></section>
    <section className="card-saas p-5"><div className="panel-heading"><h2>最近执行</h2><Link className="surface-link" to="/runs">查看全部 →</Link></div>{runs.isLoading ? <div className="panel-state" role="status">正在读取执行记录…</div> : runs.isError ? <p className="inline-alert" role="alert">执行记录读取失败：{runs.error.message}</p> : !runs.data?.length ? <div className="panel-state">当前项目还没有执行记录<Link to="/plans/new" className="surface-link">创建第一个计划 →</Link></div> : <div className="workspace-simple-list">{runs.data.slice(0,4).map(run => <Link to={`/tasks/${run.runId}?view=run`} key={run.runId}><span>{run.planName}<small>{formatDateTime(run.startedAt)}</small></span><StatusChip status={run.status} /></Link>)}</div>}</section></div>
  </div>
}

const resources: Record<string, { description: string; entries: { label: string; detail: string; to: string }[] }> = {
  systems: { description: '管理接口测试项目及其环境配置。', entries: [{ label: '接口项目管理', detail: '创建项目、维护接口与环境', to: '/projects' }] },
  tasks: { description: '查看接口测试任务，追踪执行状态与结果。', entries: [{ label: '接口执行中心', detail: '查看当前项目的运行与执行结果', to: '/runs' }, { label: '测试计划', detail: '管理测试范围与执行策略', to: '/plans' }] },
  impact: { description: '从接口文档变更与历史结果中定位需要复查的范围。', entries: [{ label: '项目接口资产', detail: '在文档详情中比较文档版本', to: '/projects' }, { label: '历史报告对比', detail: '比较两次运行的结果差异', to: '/reports/compare' }] },
  assets: { description: '集中访问项目接口、测试用例与报告。', entries: [{ label: '接口资产与环境', detail: '查看项目中的接口文档与环境配置', to: '/projects' }, { label: '接口用例库', detail: '查看已生成的测试用例', to: '/cases' }, { label: '测试报告', detail: '查看结果与质量证据', to: '/reports' }] },
  knowledge: { description: '复查接口测试报告中的诊断与分析记录。', entries: [{ label: 'AI 分析历史', detail: '查看已有报告关联的分析结果', to: '/reports?view=ai' }] },
  'change-impact': { description: '关联变更范围、接口资产与历史测试结果。', entries: [{ label: '接口资产与文档版本', detail: '查看项目文档与版本差异', to: '/projects' }, { label: '历史报告对比', detail: '查看两次运行的结果差异', to: '/reports/compare' }] },
  'code-graph': { description: '代码知识图谱的统一导航入口。', entries: [{ label: '变更影响分析智能体', detail: '查看当前可用的变更关联入口', to: '/tool/change-impact' }] },
  models: { description: '模型相关配置与分析记录的统一入口。', entries: [{ label: 'AI 分析历史', detail: '查看已有测试报告的分析记录', to: '/reports?view=ai' }] },
  agents: { description: '集中查看测试智能体及其工作入口。', entries: [{ label: '专业测试', detail: '选择测试智能体', to: '/professional' }, { label: '接口测试智能体', detail: '查看接口测试工作台', to: '/agents/api' }] },
  skills: { description: '查看可复用的测试计划与用例资源。', entries: [{ label: '测试计划', detail: '查看已有测试策略与执行范围', to: '/plans' }, { label: '用例库', detail: '查看当前可用的测试用例', to: '/cases' }] },
  sandbox: { description: '测试环境与执行资源的统一入口。', entries: [{ label: '项目环境', detail: '在项目中维护目标环境与请求配置', to: '/projects' }, { label: '执行中心', detail: '查看已有测试任务', to: '/runs' }] },
  permissions: { description: '项目与测试资源管理的统一入口。', entries: [{ label: '项目管理', detail: '查看当前项目与测试资源', to: '/projects' }] },
  monitoring: { description: '追踪已有接口测试任务的运行状态与结果。', entries: [{ label: '执行中心', detail: '查看执行状态与历史记录', to: '/runs' }, { label: '测试报告', detail: '查看执行结果与失败证据', to: '/reports' }] },
  integrations: { description: '查看接口文档与目标环境的关联配置。', entries: [{ label: '接口文档与环境', detail: '在项目中查看和维护测试输入', to: '/projects' }] },
  management: { description: '当前融合版本的项目与专业测试入口。', entries: [{ label: '项目管理', detail: '管理当前接口测试项目', to: '/projects' }, { label: '专业测试', detail: '查看智能体接入状态', to: '/professional' }] },
}
export function GlobalModulePage() {
  const { module = '' } = useParams()
  const current = globalNavigation.find(item => item.id === module)
  const content = resources[module]
  if (!current || !content) return <div className="page-wrap"><h1 className="page-title">页面不存在</h1><Link to="/" className="surface-link">返回工作台</Link></div>
  return <div className="page-wrap tool-page"><div className="page-header"><div><p className="page-eyebrow">TESTING TOOL</p><h1 className="page-title mt-2">{current.label}</h1><p className="page-subtitle">{content.description}</p></div></div><section className="card-saas p-6"><div className="tool-module-note"><Icon name={current.icon} size={24} /><div><h2>当前可用的关联入口</h2><p>这里提供接口测试相关能力；原智能测试工具的完整{current.label}功能尚未接入本版本。</p></div></div><div className="tool-module-links">{content.entries.map(entry => <Link key={entry.to} to={entry.to}><span><strong>{entry.label}</strong><small>{entry.detail}</small></span><span aria-hidden="true">→</span></Link>)}</div></section></div>
}
