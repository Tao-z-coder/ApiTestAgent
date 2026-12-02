import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import StatusChip from '../components/ui/StatusChip'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'
import { formatDateTime } from '../utils/format'
import { newIdempotencyKey } from '../utils/idempotency'
import type { PlanSummary } from '../types/api'

export default function PlanListPage({ embedded = false }: { embedded?: boolean }) {
  const { projectId, currentProject } = useProject()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<PlanSummary | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const runKeys = useRef<Record<string, string>>({})
  const plans = useQuery({ queryKey: ['project-plans', projectId], queryFn: () => enterpriseApi.listPlans(projectId), enabled: Boolean(projectId) })
  const drafts = useQuery({ queryKey: ['drafts', projectId], queryFn: () => enterpriseApi.listDrafts(projectId), enabled: Boolean(projectId) })
  const filtered = useMemo(() => (plans.data ?? []).filter((plan) => [plan.name, plan.schemaSource, plan.baseUrl].some((text) => text?.toLocaleLowerCase().includes(search.toLocaleLowerCase()))), [plans.data, search])
  const totalPages = Math.max(1, Math.ceil(filtered.length / 10))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * 10, currentPage * 10)
  const start = async (plan: PlanSummary) => {
    setBusyId(plan.planId)
    try {
      const config = await api.getPlan(plan.planId)
      if (config.phases?.includes('stateful')) { toast.show('该历史计划包含状态测试阶段。请先编辑计划并移除该阶段，再启动测试。', 'error'); return }
      const key = runKeys.current[plan.planId] ||= newIdempotencyKey()
      const run = await api.createRun({ planId: plan.planId }, key)
      delete runKeys.current[plan.planId]
      navigate(`/tasks/${run.runId}?view=run`)
    }
    catch (error) { toast.show(`启动失败：${(error as Error).message}`, 'error') }
    finally { setBusyId('') }
  }
  const copy = async (plan: PlanSummary) => {
    setBusyId(plan.planId)
    try { const duplicate = await api.copyPlan(plan.planId); await queryClient.invalidateQueries({ queryKey: ['project-plans', projectId] }); toast.show('已复制计划；鉴权值未复制', 'success'); navigate(`/plans/${duplicate.id}/edit`) }
    catch (error) { toast.show(`复制失败：${(error as Error).message}`, 'error') }
    finally { setBusyId('') }
  }
  const remove = async () => {
    if (!deleteTarget) return
    try { await api.deletePlan(deleteTarget.planId); await queryClient.invalidateQueries({ queryKey: ['project-plans', projectId] }); setDeleteTarget(null); toast.show('计划已删除，历史运行仍保留', 'success') }
    catch (error) { setDeleteError((error as Error).message) }
  }
  const removeDraft = async (id: string) => {
    try {
      await enterpriseApi.deleteDraft(projectId, id)
      await queryClient.invalidateQueries({ queryKey: ['drafts', projectId] })
      toast.show('草稿已删除', 'success')
    } catch (error) {
      toast.show(`删除草稿失败：${(error as Error).message}`, 'error')
    }
  }
  return <div className={embedded ? 'workspace-embedded' : 'page-wrap'}>{!embedded && <div className="page-header"><div><p className="page-eyebrow">TEST PLANS / 测试设计</p><h1 className="page-title mt-2">测试计划</h1><p className="page-subtitle">当前项目：{currentProject?.name || '请选择项目'}。计划负责测试范围与策略，运行结果保持独立。</p></div><Link className="btn-primary" to="/plans/new">创建计划</Link></div>}
    {!embedded && <section className="smart-plan-bridge card-saas" aria-label="测试任务类型"><div><p className="panel-eyebrow">TEST TASK TYPES</p><h2>选择测试路径</h2></div><div><Link className="btn-secondary" to="/plans/new">API接口测试</Link><Link className="btn-primary" to="/plans/ui-to-api/new">从 UI 操作序列生成 API 用例</Link></div></section>}
    {!projectId ? <div className="card-saas panel-state">请先<Link to="/projects" className="surface-link">选择项目 →</Link></div> : <>
      {Boolean(drafts.data?.length) && <section className="card-saas mb-5 p-5"><div className="panel-heading"><h2>未完成的草稿</h2><span className="text-xs text-slate-500">{drafts.data?.length} 条</span></div><div className="plan-list">{drafts.data?.map((draft) => <div className="plan-row" key={draft.id}><span className="plan-row-icon">✎</span><span className="plan-row-main"><strong className="plan-row-title">{draft.name || '未命名草稿'}</strong><span className="plan-row-sub">第 {draft.stepNo} 步 · 更新于 {formatDateTime(draft.updatedAt)}</span></span><div className="plan-row-actions"><Link className="btn-secondary" to={`/plans/new?draft=${draft.id}`}>继续填写</Link><button type="button" className="btn-secondary" onClick={() => void removeDraft(draft.id)}>删除</button></div></div>)}</div></section>}
      <section className="card-saas overflow-hidden"><div className="panel-heading mb-0 px-5 py-4 border-b border-slate-200 flex-wrap"><div><p className="panel-eyebrow">ACTIVE PLANS</p><h2>已创建计划 <span className="text-sm font-normal text-slate-500">{filtered.length}</span></h2></div><div className="flex gap-2"><label className="sr-only" htmlFor="project-plan-search">搜索计划</label><input className="field-control" id="project-plan-search" type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="搜索名称或目标" />{search && <button type="button" className="btn-secondary" aria-label="清空计划搜索" onClick={() => { setSearch(''); setPage(1) }}>清空</button>}</div></div>{plans.isLoading ? <div className="panel-state" role="status">正在加载测试计划…</div> : plans.isError ? <div className="panel-state" role="alert">加载失败：{plans.error.message}</div> : filtered.length === 0 ? <div className="panel-state">{search ? '没有匹配的计划。' : '还没有计划。先选择文档中的接口。'}<Link to="/plans/new" className="surface-link">创建计划 →</Link></div> : <div className="plan-list px-5">{visible.map((plan) => <div className="plan-row" key={plan.planId}><span className="plan-row-icon">◇</span><span className="plan-row-main"><Link className="plan-row-title" to={`/plans/${plan.planId}/edit`}>{plan.name}</Link><span className="plan-row-sub" title={plan.schemaSource}>{plan.schemaSource} · {plan.baseUrl || '未配置目标'}</span></span><span className="plan-row-meta"><StatusChip status={plan.lastRunStatus} /></span><div className="plan-row-actions"><button className="btn-primary" type="button" disabled={Boolean(busyId)} onClick={() => start(plan)}>{busyId === plan.planId ? '处理中…' : '执行'}</button><Link className="btn-secondary" to={`/plans/${plan.planId}/edit`}>编辑</Link><button className="btn-secondary" type="button" disabled={Boolean(busyId)} onClick={() => copy(plan)}>复制</button>{plan.lastRunId && <Link className="btn-secondary" to={`/reports/${plan.lastRunId}`}>报告</Link>}<button className="btn-secondary" type="button" onClick={() => { setDeleteError(''); setDeleteTarget(plan) }}>删除</button></div></div>)}</div>}{filtered.length > 10 && <div className="plan-table-footer px-5 pb-3"><span>显示 {(currentPage - 1) * 10 + 1}–{Math.min(currentPage * 10, filtered.length)} / {filtered.length}</span><div className="flex gap-2"><button className="btn-secondary" type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>上一页</button><button className="btn-secondary" type="button" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>下一页</button></div></div>}</section>
    </>}
    {deleteTarget && <ConfirmDialog title="删除测试计划" description={`确认删除「${deleteTarget.name}」？已执行的任务及报告仍会保留。`} actionLabel="删除计划" danger error={deleteError} onClose={() => setDeleteTarget(null)} onConfirm={remove} />}
  </div>
}
