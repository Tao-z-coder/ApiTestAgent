import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import { useToast } from '../components/ui/ToastProvider'
import StatusChip from '../components/ui/StatusChip'
import { formatDateTime } from '../utils/format'
import { newIdempotencyKey } from '../utils/idempotency'
import { readDemoSession } from '../features/testimony/commerceScenario'

/** Run listing and dispatch only; evidence belongs to the task detail workspace. */
export default function ExecutionCenter({ embedded = false }: { embedded?: boolean }) {
  const { projectId, currentProject } = useProject()
  const navigate = useNavigate()
  const toast = useToast()
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState(false)
  const runKeys = useRef<Record<string, string>>({})
  const smartDemo = readDemoSession()
  const plans = useQuery({ queryKey: ['project-plans', projectId], queryFn: () => enterpriseApi.listPlans(projectId), enabled: Boolean(projectId) })
  const runs = useQuery({ queryKey: ['project-runs', projectId], queryFn: () => enterpriseApi.listRuns(projectId), enabled: Boolean(projectId),
    refetchInterval: (query) => query.state.data?.some((item) => ['queued','running'].includes(item.status)) ? 2000 : false })
  const filtered = (runs.data ?? []).filter((item) => (!status || item.status === status) &&
    [item.planName, item.runId].some((value) => value?.toLocaleLowerCase().includes(search.toLocaleLowerCase())))
  const pages = Math.max(1, Math.ceil(filtered.length / 10))
  const visible = filtered.slice((Math.min(page, pages) - 1) * 10, Math.min(page, pages) * 10)
  const start = async () => {
    if (!selectedPlanId || busy) return
    setBusy(true)
    try {
      const config = await api.getPlan(selectedPlanId)
      if (config.phases?.includes('stateful')) { toast.show('该历史计划包含状态测试阶段。请先编辑计划并移除该阶段，再启动测试。', 'error'); return }
      const key = runKeys.current[selectedPlanId] ||= newIdempotencyKey()
      const result = await api.createRun({ planId: selectedPlanId }, key)
      delete runKeys.current[selectedPlanId]
      navigate(`/tasks/${result.runId}?view=run`)
    } catch (err) { toast.show(`启动失败：${(err as Error).message}`, 'error') }
    finally { setBusy(false) }
  }
  return <div className={embedded ? 'workspace-embedded' : 'page-wrap'}>
    {!embedded && <div className="page-header"><div><p className="page-eyebrow">TEST TASKS / RUNS</p><h1 className="page-title mt-2">执行中心</h1><p className="page-subtitle">当前项目：{currentProject?.name || '请选择项目'}。</p></div><Link className="btn-secondary" to="/plans/new">创建计划</Link></div>}
    {!embedded && smartDemo && <section className="smart-execution-bridge card-saas"><div><span className="smart-type-badge">UI 测试生成 · 场景预览</span><strong>{smartDemo.name}</strong><p>星选商城 · 6 个购物操作、2 条可用 API 测试。</p></div><Link className="btn-secondary" to="/tasks/shopping-ui-to-api?view=results">查看生成结果 →</Link></section>}
    {!embedded && <section className="smart-execution-bridge card-saas"><div><span className="smart-type-badge">购物流程回归 · 场景预览</span><strong>购物车与订单的回归记录</strong><p>购物车检查通过，订单金额需核查；进入后可按步骤查看结果。</p></div><Link className="btn-secondary" to="/runs/shopping-regression">查看回归过程 →</Link></section>}
    <section className="task-dispatch"><div><strong>启动测试</strong><p>选择已保存的计划，运行时会读取该计划绑定的环境与策略。</p></div>{plans.isLoading ? <span role="status">正在加载计划…</span> : !plans.data?.length ? <Link className="surface-link" to="/plans/new">先创建测试计划 →</Link> : <div className="task-dispatch-actions"><label className="sr-only" htmlFor="dispatch-plan">选择测试计划</label><select id="dispatch-plan" className="field-control" value={selectedPlanId} onChange={(event) => setSelectedPlanId(event.target.value)}><option value="">选择测试计划</option>{plans.data.map((item) => <option key={item.planId} value={item.planId}>{item.name}</option>)}</select><button type="button" className="btn-primary" disabled={!selectedPlanId || busy} aria-busy={busy} onClick={() => void start()}>{busy ? '启动中…' : '开始执行'}</button></div>}</section>
    <section className="card-saas mt-5 overflow-hidden"><div className="panel-heading mb-0 px-5 py-4 border-b border-slate-200 flex-wrap"><div><p className="panel-eyebrow">RUN HISTORY</p><h2>执行任务 <span className="text-sm font-normal text-slate-500">{filtered.length}</span></h2></div><div className="flex flex-wrap gap-2"><label className="sr-only" htmlFor="run-search">搜索执行任务</label><input id="run-search" className="field-control !w-auto" type="search" placeholder="计划名称或 Run ID" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />{search && <button type="button" className="btn-secondary" aria-label="清空执行搜索" onClick={() => { setSearch(''); setPage(1) }}>清空</button>}<select className="field-control !w-auto" aria-label="筛选任务状态" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option value="">全部状态</option><option value="queued">排队中</option><option value="running">运行中</option><option value="passed">通过</option><option value="failed">发现问题</option><option value="error">执行异常</option></select></div></div>
      {runs.isLoading ? <div className="panel-state" role="status">正在加载执行记录…</div> : runs.isError ? <div className="panel-state" role="alert">任务加载失败：{runs.error.message} <button type="button" className="surface-link" onClick={() => runs.refetch()}>重试</button></div> : !visible.length ? <div className="panel-state">{search || status ? '没有匹配的任务。' : '还没有运行记录；选择计划后即可执行。'}</div> : <div className="overflow-x-auto"><table className="data-table min-w-[800px]"><thead><tr><th>测试计划</th><th>状态</th><th>接口 / 输入</th><th>开始时间</th><th>进入任务</th></tr></thead><tbody>{visible.map((item) => <tr key={item.runId}><td><strong className="text-slate-900">{item.planName}</strong><small className="block font-mono text-slate-500">{item.runId.slice(0, 8)}</small></td><td><StatusChip status={item.status} /></td><td>{item.stats?.total ?? 0} 个接口 · {item.generatedCases ?? 0} 个输入</td><td className="whitespace-nowrap">{formatDateTime(item.startedAt)}</td><td><Link className="surface-link" to={['passed','failed'].includes(item.status) ? `/reports/${item.runId}` : `/tasks/${item.runId}?view=run`}>{['queued','running'].includes(item.status) ? '监控执行' : ['passed','failed'].includes(item.status) ? '查看报告' : '查看状态'} →</Link></td></tr>)}</tbody></table></div>}
      {filtered.length > 10 && <div className="plan-table-footer px-5 pb-3"><span>显示 {(Math.min(page, pages) - 1) * 10 + 1}–{Math.min(Math.min(page, pages) * 10, filtered.length)} / {filtered.length}</span><div className="flex gap-2"><button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button><button type="button" className="btn-secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>下一页</button></div></div>}</section>
  </div>
}
