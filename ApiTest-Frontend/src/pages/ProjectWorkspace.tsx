import { useEffect } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import StatusChip from '../components/ui/StatusChip'
import { formatDateTime } from '../utils/format'
import ProjectApisPanel from './ProjectApisPanel'
import EnvironmentsPage from './EnvironmentsPage'
import SmartProjectResources from '../features/testimony/SmartProjectResources'

type View = 'overview' | 'apis' | 'environment' | 'ui' | 'tasks'
const tabs: Array<{ id: View; label: string; detail: string }> = [
  { id: 'overview', label: '项目概览', detail: '准备进度与质量' },
  { id: 'apis', label: '接口资产', detail: '文档、接口与范围' },
  { id: 'environment', label: '测试环境', detail: '目标、请求与鉴权' },
  { id: 'ui', label: 'UI 测试资源', detail: '应用适配与录制输入' },
  { id: 'tasks', label: '项目任务', detail: '计划与执行历史' },
]

export default function ProjectWorkspace() {
  const { projectId = '' } = useParams()
  const [params] = useSearchParams()
  const { projectId: selectedProjectId, setProjectId } = useProject()
  const view = tabs.some((tab) => tab.id === params.get('view')) ? params.get('view') as View : 'overview'
  const project = useQuery({ queryKey: ['project', projectId], queryFn: () => enterpriseApi.getProject(projectId), enabled: Boolean(projectId) })
  const overview = useQuery({ queryKey: ['project-overview', projectId], queryFn: () => enterpriseApi.projectOverview(projectId), enabled: Boolean(projectId) })
  const documents = useQuery({ queryKey: ['documents', projectId], queryFn: () => enterpriseApi.listDocuments(projectId), enabled: Boolean(projectId) })
  const environments = useQuery({ queryKey: ['environment-profiles', projectId], queryFn: () => enterpriseApi.listEnvironmentProfiles(projectId), enabled: Boolean(projectId) })
  const plans = useQuery({ queryKey: ['project-plans', projectId], queryFn: () => enterpriseApi.listPlans(projectId), enabled: Boolean(projectId) && view === 'tasks' })
  const runs = useQuery({ queryKey: ['project-runs', projectId], queryFn: () => enterpriseApi.listRuns(projectId), enabled: Boolean(projectId) })
  useEffect(() => { if (project.data && project.data.id !== selectedProjectId) setProjectId(project.data.id) }, [project.data?.id, selectedProjectId])
  if (project.isLoading || (project.data && selectedProjectId !== projectId)) return <div className="page-wrap"><div className="panel-state" role="status">正在加载项目…</div></div>
  if (project.isError || !project.data) return <div className="page-wrap"><div className="inline-alert" role="alert">项目不存在或读取失败。<Link className="surface-link" to="/projects">返回项目列表</Link></div></div>
  if (params.get('view') === 'quality') return <Navigate replace to="/defects" />

  const data = overview.data
  const docsReady = (data?.documentCount ?? 0) > 0
  const defaultEnv = environments.data?.find((env) => env.isDefault)
  const envReady = Boolean(defaultEnv)
  const next = !docsReady ? { label: '导入接口文档', to: `/projects/${projectId}?view=apis`, detail: '建立可搜索的接口资产' }
    : !envReady ? { label: (data?.environmentCount ?? 0) > 0 ? '指定默认环境' : '配置测试环境', to: `/projects/${projectId}?view=environment`, detail: (data?.environmentCount ?? 0) > 0 ? '从已有环境中指定计划默认目标' : '保存目标地址与鉴权' }
      : { label: '选择接口并创建计划', to: `/projects/${projectId}?view=apis`, detail: '从已解析接口开始测试' }
  const returnDraft = params.get('returnDraft')
  const activeDoc = documents.data?.[0]
  return <div className="page-wrap project-workspace">
    <div className="workspace-masthead"><div><Link className="surface-link text-xs" to="/projects">← 全部项目</Link><p className="page-eyebrow mt-4">PROJECT WORKSPACE</p><h1>{project.data.name}</h1><p>{project.data.description || '在同一项目中准备接口、环境并发起测试。'}</p></div><Link className="btn-primary" to={returnDraft ? `/plans/new?draft=${encodeURIComponent(returnDraft)}` : next.to}>{returnDraft ? '返回计划草稿' : next.label} →</Link></div>

    <nav className="workspace-tabs" aria-label="项目工作空间">{tabs.map((tab) => <Link key={tab.id} className="workspace-tab" to={`/projects/${projectId}?view=${tab.id}`} data-active={view === tab.id} aria-current={view === tab.id ? 'page' : undefined}><strong>{tab.label}</strong><small>{tab.detail}</small></Link>)}</nav>

    {view === 'overview' && <>
      <section className="project-preparation" aria-labelledby="project-preparation-title"><div className="project-preparation-header"><div><p className="page-eyebrow">PROJECT SETUP</p><h2 id="project-preparation-title">从接口准备到发起测试</h2></div><span>{docsReady && envReady ? '准备就绪' : '继续完成准备'}</span></div><ol className="project-preparation-steps"><li data-state={docsReady ? 'done' : 'current'}><Link to={`/projects/${projectId}?view=apis`}><span className="project-preparation-index">{docsReady ? '✓' : '01'}</span><span><strong>导入与识别接口</strong><small>{docsReady ? `${data?.documentCount} 份文档 · ${data?.operationCount} 个接口` : '导入 OpenAPI / Swagger 文档'}</small></span></Link></li><li data-state={envReady ? 'done' : docsReady ? 'current' : 'waiting'}><Link to={`/projects/${projectId}?view=environment`}><span className="project-preparation-index">{envReady ? '✓' : '02'}</span><span><strong>配置测试环境</strong><small>{envReady ? `${data?.environmentCount} 个环境 · 默认 ${defaultEnv!.name}` : (data?.environmentCount ?? 0) > 0 ? `${data?.environmentCount} 个环境 · 尚未指定默认` : '保存目标地址与鉴权'}</small></span></Link></li><li data-state={docsReady && envReady ? 'current' : 'waiting'}><Link to={docsReady && envReady ? `/projects/${projectId}?view=apis` : next.to}><span className="project-preparation-index">03</span><span><strong>选择接口发起测试</strong><small>选定范围后进入计划向导</small></span></Link></li></ol></section>
      <div className="workspace-summary mt-5"><Link to={`/projects/${projectId}?view=apis`}><span>接口资产</span><strong>{overview.isLoading ? '…' : data?.operationCount ?? 0}</strong><small>最新文档版本去重</small></Link><Link to={`/projects/${projectId}?view=environment`}><span>测试环境</span><strong>{overview.isLoading ? '…' : data?.environmentCount ?? 0}</strong><small>项目级配置</small></Link><Link to={`/projects/${projectId}?view=tasks`}><span>测试计划</span><strong>{overview.isLoading ? '…' : data?.planCount ?? 0}</strong><small>当前项目</small></Link><Link to="/defects"><span>待处理缺陷</span><strong>{overview.isLoading ? '…' : data?.openDefectCount ?? 0}</strong><small>需要复查</small></Link></div>
      <div className="workspace-overview-grid mt-5"><section className="workspace-section"><div className="workspace-section-head"><div><p className="page-eyebrow">ASSETS</p><h2>接口与环境</h2></div><Link className="surface-link" to={next.to}>{next.label} →</Link></div><div className="project-resource-grid"><div><span>当前文档</span><strong>{activeDoc ? `${activeDoc.name} · v${activeDoc.versionNo}` : '尚未导入'}</strong><Link className="surface-link" to={`/projects/${projectId}?view=apis`}>查看接口 →</Link></div><div><span>默认环境</span><strong>{defaultEnv?.name || (environments.data?.length ? '尚未指定' : '尚未配置')}</strong><small>{defaultEnv?.baseUrl || '计划可继承目标与鉴权'}</small><Link className="surface-link" to={`/projects/${projectId}?view=environment`}>管理环境 →</Link></div></div></section><section className="workspace-section"><div className="workspace-section-head"><div><p className="page-eyebrow">RECENT RUNS</p><h2>最近执行</h2></div><Link className="surface-link" to="/runs">全部执行 →</Link></div>{runs.isLoading ? <div className="panel-state !min-h-20">正在读取任务…</div> : runs.isError ? <div className="inline-alert" role="alert">任务读取失败：{runs.error.message}</div> : !runs.data?.length ? <p className="workspace-muted">还没有运行记录。完成接口与环境准备后即可创建计划。</p> : <div className="workspace-simple-list">{runs.data.slice(0, 4).map((run) => <Link key={run.runId} to={['queued', 'running'].includes(run.status) ? `/tasks/${run.runId}?view=run` : `/reports/${run.runId}`}><span>{run.planName}<small>{formatDateTime(run.startedAt)}</small></span><StatusChip status={run.status} /></Link>)}</div>}</section></div>
      <div className="smart-project-next card-saas mt-5"><div><strong>把购物 UI 测试转成 API 业务检查</strong><p>从商品浏览、加入购物车到订单结果，查看输入要求与可生成的测试。</p></div><Link className="btn-secondary" to={`/projects/${projectId}?view=ui`}>查看 UI 测试资源 →</Link></div>
    </>}

    {view === 'apis' && <><div className="project-context-note" data-ready={envReady}><span>{envReady ? `默认环境：${defaultEnv?.name || '可在环境页指定'}` : '接口确认后，下一步配置测试环境与鉴权。'}</span><Link to={`/projects/${projectId}?view=environment`}>{envReady ? '查看环境' : '配置环境'} →</Link></div><ProjectApisPanel projectId={projectId} /></>}
    {view === 'environment' && <><div className="project-context-note" data-ready={envReady}><span>{docsReady ? `${data?.operationCount} 个接口已就绪。环境保存后可返回接口列表，选择范围发起测试。` : '先准备接口文档，计划才能从真实接口选择范围。'}</span><Link to={`/projects/${projectId}?view=apis`}>{docsReady ? '选择接口' : '导入接口'} →</Link></div><EnvironmentsPage embedded /></>}
    {view === 'ui' && <SmartProjectResources projectId={projectId} />}
    {view === 'tasks' && <div className="workspace-overview-grid"><section className="workspace-section"><div className="workspace-section-head"><div><p className="page-eyebrow">PLANS</p><h2>测试定义</h2></div><Link className="surface-link" to="/plans">全部计划 →</Link></div>{plans.isLoading ? <div className="panel-state !min-h-20">正在读取计划…</div> : !plans.data?.length ? <div className="workspace-muted">尚无计划。<Link className="surface-link" to={`/projects/${projectId}?view=apis`}>选择接口 →</Link></div> : <div className="workspace-simple-list">{plans.data.slice(0, 5).map((plan) => <Link key={plan.planId} to={`/plans/${plan.planId}/edit`}><span>{plan.name}<small>{plan.baseUrl || '继承项目环境'}</small></span><StatusChip status={plan.lastRunStatus} /></Link>)}</div>}</section><section className="workspace-section"><div className="workspace-section-head"><div><p className="page-eyebrow">RUNS</p><h2>执行记录</h2></div><Link className="surface-link" to="/runs">执行中心 →</Link></div>{runs.isLoading ? <div className="panel-state !min-h-20">正在读取执行…</div> : !runs.data?.length ? <p className="workspace-muted">暂无运行记录。</p> : <div className="workspace-simple-list">{runs.data.slice(0, 5).map((run) => <Link key={run.runId} to={['queued', 'running'].includes(run.status) ? `/tasks/${run.runId}?view=run` : `/reports/${run.runId}`}><span>{run.planName}<small>{formatDateTime(run.startedAt)}</small></span><StatusChip status={run.status} /></Link>)}</div>}</section></div>}
  </div>
}
