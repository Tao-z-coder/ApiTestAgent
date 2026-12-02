import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import StatusChip from '../components/ui/StatusChip'
import { useDirectoryQuery } from '../components/ui/useDirectoryQuery'
import { formatDateTime } from '../utils/format'
import AiCenterPage from './AiCenterPage'

const PAGE_SIZE = 10

export default function ReportCenterPage() {
  const { projectId, currentProject } = useProject()
  const [params] = useSearchParams()
  const aiHistory = params.get('view') === 'ai'
  const filters = useDirectoryQuery()
  const runs = useQuery({ queryKey: ['project-runs', projectId], queryFn: () => enterpriseApi.listRuns(projectId), enabled: Boolean(projectId) && !aiHistory })
  const reports = (runs.data ?? []).filter((run) => ['passed', 'failed'].includes(run.status))
    .sort((a, b) => new Date(b.finishedAt || b.startedAt || 0).getTime() - new Date(a.finishedAt || a.startedAt || 0).getTime())
  const failed = reports.filter((run) => run.status === 'failed').length
  const matched = reports.filter((run) => (!filters.status || run.status === filters.status) &&
    [run.planName, run.runId].some((value) => value?.toLocaleLowerCase().includes(filters.query.toLocaleLowerCase())))
  const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE))
  const page = Math.min(filters.page, pages)
  const visible = matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  return <div className="page-wrap directory-page">
    <div className="page-header"><div><p className="page-eyebrow">QUALITY / REPORTS</p><h1 className="page-title mt-2">测试报告</h1><p className="page-subtitle">{currentProject?.name || '请选择项目'} · 从测试结论进入失败证据、AI 诊断与回归。</p></div><Link className="btn-secondary" to="/reports/compare">比较历史报告 →</Link></div>
    <nav className="report-center-tabs" aria-label="报告中心"><Link to="/reports" aria-current={!aiHistory ? 'page' : undefined} data-active={!aiHistory}>运行报告</Link><Link to="/reports?view=ai" aria-current={aiHistory ? 'page' : undefined} data-active={aiHistory}>AI 分析历史</Link></nav>
    {!aiHistory && <section className="smart-report-bridge card-saas"><div><span className="smart-type-badge">购物流程回归 · 场景预览</span><strong>订单金额与购物车小计不一致</strong><p>购物车检查通过；订单状态码和结构通过，但金额关系需要核查。此记录不计入下方真实报告统计。</p></div><Link className="btn-secondary" to="/reports/shopping-regression">查看回归报告 →</Link></section>}
    {aiHistory ? <AiCenterPage embedded /> : !projectId ? <div className="workspace-empty"><strong>先选择项目</strong><p>报告与项目下的历史运行关联。</p><Link className="btn-primary" to="/projects">选择项目</Link></div> : <>
      <div className="directory-summary" aria-label="报告统计"><div><span>已完成报告</span><strong>{runs.isLoading ? '…' : reports.length}</strong><small>通过或发现问题的运行</small></div><div><span>发现问题</span><strong>{runs.isLoading ? '…' : failed}</strong><small>按运行批次计，不等于缺陷数</small></div><div><span>当前筛选</span><strong>{runs.isLoading ? '…' : matched.length}</strong><small>可打开的历史报告</small></div></div>
      <section className="card-saas overflow-hidden"><div className="directory-toolbar"><div><p className="panel-eyebrow">REPORT ARCHIVE</p><h2>报告列表</h2></div><div className="directory-filters"><label className="sr-only" htmlFor="report-search">搜索报告</label><input id="report-search" className="field-control" type="search" placeholder="计划名称或 Run ID" value={filters.query} onChange={(event) => filters.setQuery(event.target.value)} /><label className="sr-only" htmlFor="report-status">筛选报告结果</label><select id="report-status" className="field-control" value={filters.status} onChange={(event) => filters.setStatus(event.target.value)}><option value="">全部结果</option><option value="failed">发现问题</option><option value="passed">通过</option></select></div></div>
        {runs.isLoading ? <div className="panel-state" role="status">正在读取报告…</div> : runs.isError ? <div className="panel-state" role="alert">报告读取失败：{runs.error.message}<button className="surface-link ml-2" type="button" onClick={() => runs.refetch()}>重试</button></div> : !visible.length ? <div className="panel-state">{filters.query || filters.status ? '没有匹配的报告。请调整筛选条件。' : '还没有完成的测试报告。'}<Link className="surface-link" to="/runs">前往执行中心 →</Link></div> : <div className="overflow-x-auto"><table className="data-table min-w-[760px]"><thead><tr><th>测试计划 / Run ID</th><th>结果</th><th>测试项判定</th><th>生成输入</th><th>完成时间</th><th>报告</th></tr></thead><tbody>{visible.map((run) => <tr key={run.runId}><td><strong className="text-slate-900">{run.planName}</strong><small className="block font-mono text-slate-500">{run.runId.slice(0, 8)}</small></td><td><StatusChip status={run.status} /></td><td className="whitespace-nowrap">{run.stats?.passed ?? 0} 通过 · {(run.stats?.failed ?? 0) + (run.stats?.error ?? 0)} 异常</td><td>{run.generatedCases ?? '—'}</td><td className="whitespace-nowrap">{formatDateTime(run.finishedAt)}</td><td><Link className="surface-link whitespace-nowrap" to={`/reports/${run.runId}`}>查看报告 →</Link></td></tr>)}</tbody></table></div>}
        {matched.length > PAGE_SIZE && <div className="plan-table-footer px-5 pb-3"><span>显示 {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, matched.length)} / {matched.length}</span><div className="flex gap-2"><button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => filters.setPage(page - 1)}>上一页</button><button type="button" className="btn-secondary" disabled={page >= pages} onClick={() => filters.setPage(page + 1)}>下一页</button></div></div>}</section>
      <p className="directory-note">执行异常与取消记录保留在<Link className="surface-link" to="/runs">执行中心</Link>；报告统计只包含已完成且有测试判定的运行。</p>
    </>}
  </div>
}
