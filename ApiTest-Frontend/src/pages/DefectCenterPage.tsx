import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import { useDirectoryQuery } from '../components/ui/useDirectoryQuery'
import { defectSeverityLabels, defectStatusLabels } from '../utils/defectStatus'
import { formatDateTime } from '../utils/format'

const PAGE_SIZE = 10

export default function DefectCenterPage() {
  const { projectId, currentProject } = useProject()
  const filters = useDirectoryQuery()
  const defects = useQuery({ queryKey: ['defects', projectId], queryFn: () => enterpriseApi.listDefects(projectId), enabled: Boolean(projectId) })
  const all = [...(defects.data ?? [])].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  const open = all.filter((item) => ['open', 'investigating', 'reopened'].includes(item.status)).length
  const matched = all.filter((item) => (!filters.status || item.status === filters.status) &&
    [item.title, item.failureSummary, item.fingerprint].some((value) => value?.toLocaleLowerCase().includes(filters.query.toLocaleLowerCase())))
  const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE))
  const page = Math.min(filters.page, pages)
  const visible = matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  return <div className="page-wrap directory-page">
    <div className="page-header"><div><p className="page-eyebrow">QUALITY / DEFECTS</p><h1 className="page-title mt-2">缺陷管理</h1><p className="page-subtitle">{currentProject?.name || '请选择项目'} · 按缺陷归并失败证据，跟踪处理和复测状态。</p></div><Link className="btn-secondary" to="/reports">查看测试报告 →</Link></div>
    {!projectId ? <div className="workspace-empty"><strong>先选择项目</strong><p>缺陷记录归属于当前项目。</p><Link className="btn-primary" to="/projects">选择项目</Link></div> : <>
      <div className="directory-summary" aria-label="缺陷统计"><div><span>缺陷记录</span><strong>{defects.isLoading ? '…' : all.length}</strong><small>同一指纹归并为一条</small></div><div><span>需要处理</span><strong>{defects.isLoading ? '…' : open}</strong><small>待处理、处理中或仍可复现</small></div><div><span>已验证</span><strong>{defects.isLoading ? '…' : all.filter((item) => item.status === 'verified').length}</strong><small>经真实复测确认</small></div></div>
      <section className="card-saas overflow-hidden"><div className="directory-toolbar"><div><p className="panel-eyebrow">DEFECT REGISTER</p><h2>缺陷列表</h2></div><div className="directory-filters"><label className="sr-only" htmlFor="defect-search">搜索缺陷</label><input id="defect-search" className="field-control" type="search" placeholder="接口、摘要或指纹" value={filters.query} onChange={(event) => filters.setQuery(event.target.value)} /><label className="sr-only" htmlFor="defect-status">筛选缺陷状态</label><select id="defect-status" className="field-control" value={filters.status} onChange={(event) => filters.setStatus(event.target.value)}><option value="">全部状态</option>{Object.entries(defectStatusLabels).map(([status, label]) => <option value={status} key={status}>{label}</option>)}</select></div></div>
        {defects.isLoading ? <div className="panel-state" role="status">正在读取缺陷…</div> : defects.isError ? <div className="panel-state" role="alert">缺陷读取失败：{defects.error.message}<button className="surface-link ml-2" type="button" onClick={() => defects.refetch()}>重试</button></div> : !visible.length ? <div className="panel-state">{filters.query || filters.status ? '没有匹配的缺陷。请调整筛选条件。' : '暂无缺陷记录。可从报告的失败用例保存缺陷。'}<Link className="surface-link" to="/reports">前往报告中心 →</Link></div> : <div className="overflow-x-auto"><table className="data-table min-w-[800px]"><thead><tr><th>接口与问题</th><th>状态</th><th>级别</th><th>出现次数</th><th>最近更新</th><th>处理</th></tr></thead><tbody>{visible.map((item) => <tr key={item.id}><td className="max-w-[390px]"><strong className="block text-slate-900 break-all">{item.title}</strong><small className="block text-slate-500 line-clamp-2 break-all">{item.failureSummary}</small></td><td><span className="status-chip" data-tone={item.status === 'verified' ? 'success' : item.status === 'reopened' ? 'danger' : 'warning'}>{defectStatusLabels[item.status] || item.status}</span></td><td><span className="status-chip" data-tone={item.severity === 'critical' || item.severity === 'high' ? 'danger' : item.severity === 'medium' ? 'warning' : 'neutral'}>{defectSeverityLabels[item.severity] || item.severity}</span></td><td>{item.occurrences.length}</td><td className="whitespace-nowrap">{formatDateTime(item.updatedAt)}</td><td><Link className="surface-link whitespace-nowrap" to={`/defects/${encodeURIComponent(item.id)}`}>查看与复测 →</Link></td></tr>)}</tbody></table></div>}
        {matched.length > PAGE_SIZE && <div className="plan-table-footer px-5 pb-3"><span>显示 {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, matched.length)} / {matched.length}</span><div className="flex gap-2"><button className="btn-secondary" type="button" disabled={page <= 1} onClick={() => filters.setPage(page - 1)}>上一页</button><button className="btn-secondary" type="button" disabled={page >= pages} onClick={() => filters.setPage(page + 1)}>下一页</button></div></div>}</section>
      <p className="directory-note">报告负责呈现失败证据；本页负责缺陷去重、状态和回归入口。</p>
    </>}
  </div>
}
