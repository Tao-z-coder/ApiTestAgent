import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import { useDirectoryQuery } from '../components/ui/useDirectoryQuery'
import { formatDateTime } from '../utils/format'

const PAGE_SIZE = 10
const labels: Record<string, string> = { queued: '等待分析', running: '分析中', completed: '分析完成', error: '分析失败' }

export default function AiCenterPage({ embedded = false }: { embedded?: boolean }) {
  const { projectId, currentProject } = useProject()
  const filters = useDirectoryQuery()
  const jobs = useQuery({ queryKey: ['ai-jobs', projectId], queryFn: () => enterpriseApi.listAiJobs(projectId), enabled: Boolean(projectId),
    refetchInterval: (query) => query.state.data?.some((job) => ['queued', 'running'].includes(job.status)) ? 3000 : false })
  const all = [...(jobs.data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  const matched = all.filter((job) => (!filters.status || job.status === filters.status) &&
    [job.runId, job.caseId, job.model].some((value) => value?.toLocaleLowerCase().includes(filters.query.toLocaleLowerCase())))
  const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE))
  const page = Math.min(filters.page, pages)
  const visible = matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  return <div className={embedded ? 'directory-page' : 'page-wrap directory-page'}>
    {!embedded && <div className="page-header"><div><p className="page-eyebrow">QUALITY / AI ANALYSIS</p><h1 className="page-title mt-2">AI 分析历史</h1><p className="page-subtitle">{currentProject?.name || '请选择项目'} · 结论与原始失败用例在同一报告中核对。</p></div><Link className="btn-secondary" to="/reports">从报告选择失败用例 →</Link></div>}
    {!projectId ? <div className="workspace-empty"><strong>先选择项目</strong><p>AI 分析任务与项目下的失败用例关联。</p><Link className="btn-primary" to="/projects">选择项目</Link></div> : <>
      <div className="directory-summary" aria-label="AI 分析统计"><div><span>分析任务</span><strong>{jobs.isLoading ? '…' : all.length}</strong><small>历史分析记录</small></div><div><span>正在处理</span><strong>{jobs.isLoading ? '…' : all.filter((job) => ['queued','running'].includes(job.status)).length}</strong><small>自动刷新状态</small></div><div><span>分析完成</span><strong>{jobs.isLoading ? '…' : all.filter((job) => job.status === 'completed').length}</strong><small>模型推断，须核对测试证据</small></div></div>
      <section className="card-saas overflow-hidden"><div className="directory-toolbar"><div><p className="panel-eyebrow">ANALYSIS HISTORY</p><h2>分析记录</h2></div><div className="directory-filters"><label className="sr-only" htmlFor="ai-search">搜索分析记录</label><input id="ai-search" className="field-control" type="search" placeholder="Run ID、Case ID 或模型" value={filters.query} onChange={(event) => filters.setQuery(event.target.value)} /><label className="sr-only" htmlFor="ai-status">筛选分析状态</label><select id="ai-status" className="field-control" value={filters.status} onChange={(event) => filters.setStatus(event.target.value)}><option value="">全部状态</option>{Object.entries(labels).map(([status, label]) => <option value={status} key={status}>{label}</option>)}</select></div></div>
        {jobs.isLoading ? <div className="panel-state" role="status">正在读取分析记录…</div> : jobs.isError ? <div className="panel-state" role="alert">分析记录读取失败：{jobs.error.message}<button className="surface-link ml-2" type="button" onClick={() => jobs.refetch()}>重试</button></div> : !visible.length ? <div className="panel-state">{filters.query || filters.status ? '没有匹配的分析记录。请调整筛选条件。' : '还没有 AI 分析。先在测试报告中选择一个真实失败用例。'}<Link className="surface-link" to="/reports">查看报告 →</Link></div> : <div className="overflow-x-auto"><table className="data-table min-w-[760px]"><thead><tr><th>关联运行</th><th>失败用例</th><th>模型</th><th>状态</th><th>发起时间</th><th>诊断</th></tr></thead><tbody>{visible.map((job) => <tr key={job.id}><td className="font-mono text-xs">{job.runId.slice(0, 8)}</td><td className="font-mono text-xs">{job.caseId.slice(0, 8)}</td><td>{job.model}</td><td><span className="status-chip" data-tone={job.status === 'completed' ? 'success' : job.status === 'error' ? 'danger' : job.status === 'running' ? 'info' : 'neutral'}>{labels[job.status] || job.status}</span>{job.status === 'error' && job.errorMessage && <small className="block text-rose-700 mt-1 max-w-52 break-words" title={job.errorMessage}>{job.errorMessage}</small>}</td><td className="whitespace-nowrap">{formatDateTime(job.createdAt)}</td><td><Link className="surface-link whitespace-nowrap" to={`/reports/${job.runId}?case=${encodeURIComponent(job.caseId)}`}>查看诊断 →</Link></td></tr>)}</tbody></table></div>}
        {matched.length > PAGE_SIZE && <div className="plan-table-footer px-5 pb-3"><span>显示 {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, matched.length)} / {matched.length}</span><div className="flex gap-2"><button className="btn-secondary" type="button" disabled={page <= 1} onClick={() => filters.setPage(page - 1)}>上一页</button><button className="btn-secondary" type="button" disabled={page >= pages} onClick={() => filters.setPage(page + 1)}>下一页</button></div></div>}</section>
      <p className="directory-note">AI 分析是辅助推断；确定性的测试判定和请求响应证据以<Link className="surface-link" to="/reports">测试报告</Link>为准。</p>
    </>}
  </div>
}
