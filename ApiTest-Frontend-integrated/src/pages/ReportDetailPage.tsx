import { Suspense, lazy } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import StatusChip from '../components/ui/StatusChip'
import { defectStatusLabels } from '../utils/defectStatus'
import { formatDateTime } from '../utils/format'

const ReportDashboard = lazy(() => import('./ReportDashboard'))
const TaskDiagnosisPanel = lazy(() => import('./TaskDiagnosisPanel'))

export default function ReportDetailPage() {
  const { runId = '' } = useParams()
  const [params] = useSearchParams()
  const { projectId } = useProject()
  const run = useQuery({ queryKey: ['run', runId], queryFn: () => api.getRun(runId), enabled: Boolean(runId),
    refetchInterval: (query) => ['queued', 'running'].includes(query.state.data?.status || '') ? 1500 : false })
  const terminal = Boolean(run.data && !['queued', 'running'].includes(run.data.status))
  const cases = useQuery({ queryKey: ['reportCases', runId], queryFn: () => api.getRunCases(runId), enabled: terminal })
  const defects = useQuery({ queryKey: ['defects', run.data?.projectId], queryFn: () => enterpriseApi.listDefects(run.data!.projectId!), enabled: Boolean(run.data?.projectId) && params.get('view') === 'regression' })
  if (run.isLoading) return <div className="page-wrap"><div className="panel-state" role="status">正在读取报告上下文…</div></div>
  if (run.isError || !run.data) return <div className="page-wrap"><div className="inline-alert" role="alert">报告不存在或读取失败。<Link className="surface-link" to="/reports">返回报告中心</Link></div></div>
  const item = run.data
  const failures = (cases.data || []).filter((entry) => ['failed', 'error'].includes(entry.status))
  const selectedCaseId = params.get('case')
  const regression = params.get('view') === 'regression'
  const active = regression ? 'regression' : selectedCaseId || params.get('view') === 'diagnosis' ? 'case' : 'overview'
  const relatedDefects = (defects.data || []).filter((defect) => defect.occurrences.some((occurrence) => occurrence.runId === runId))
  return <div className="page-wrap report-detail-page">
    <div className="report-detail-intro"><div><Link className="surface-link text-xs" to="/reports">← 全部报告</Link><p className="page-eyebrow mt-4">TEST REPORT</p><h1 className="page-title mt-2">{item.planName}</h1><p className="page-subtitle">{formatDateTime(item.finishedAt || item.startedAt)} · Run {item.runId.slice(0, 8)}</p></div><div className="report-detail-intro-actions"><StatusChip status={item.status} /><Link className="btn-secondary" to={`/tasks/${runId}?view=run`}>执行过程</Link></div></div>
    <nav className="report-detail-nav" aria-label="报告分析视图"><Link to={`/reports/${runId}`} data-active={active === 'overview'} aria-current={active === 'overview' ? 'page' : undefined}><strong>结果总览</strong><span>统计与异常分类</span></Link>{failures.length ? <Link to={`/reports/${runId}?case=${encodeURIComponent(selectedCaseId || failures[0].id)}`} data-active={active === 'case'} aria-current={active === 'case' ? 'page' : undefined}><strong>失败诊断 <b>{failures.length}</b></strong><span>请求证据与 AI 分析</span></Link> : <span className="report-detail-nav-disabled"><strong>失败诊断</strong><span>{cases.isLoading ? '正在读取用例…' : '本次无失败用例'}</span></span>}<Link to={`/reports/${runId}?view=regression`} data-active={active === 'regression'} aria-current={active === 'regression' ? 'page' : undefined}><strong>缺陷与回归</strong><span>保存记录和复测</span></Link></nav>
    {active === 'overview' && <Suspense fallback={<div className="panel-state" role="status">正在加载报告…</div>}><ReportDashboard embedded /></Suspense>}
    {active === 'case' && <Suspense fallback={<div className="panel-state" role="status">正在加载失败证据…</div>}><TaskDiagnosisPanel runId={runId} projectId={item.projectId || projectId} running={!terminal} /></Suspense>}
    {active === 'regression' && <section className="workspace-section"><div className="workspace-section-head"><div><p className="page-eyebrow">REGRESSION</p><h2>关联缺陷与回归</h2></div><Link className="surface-link" to="/defects">全部缺陷 →</Link></div>{defects.isLoading ? <div className="panel-state" role="status">正在读取关联缺陷…</div> : defects.isError ? <div className="inline-alert" role="alert">缺陷读取失败：{defects.error.message}</div> : !relatedDefects.length ? <div className="workspace-muted">本次报告尚未保存缺陷。请在失败诊断中选择用例并保存。</div> : <div className="workspace-simple-list">{relatedDefects.map((defect) => <Link key={defect.id} to={`/defects/${defect.id}`}><span>{defect.title}<small>{defect.occurrences.length} 次出现 · {defectStatusLabels[defect.status] || defect.status}</small></span><strong>查看与复测 →</strong></Link>)}</div>}</section>}
  </div>
}
