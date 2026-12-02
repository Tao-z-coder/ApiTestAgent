import { useEffect } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { useProject } from '../components/ProjectContext'
import StatusChip from '../components/ui/StatusChip'
import RunProgressPanel from '../components/RunProgressPanel'
import { formatDateTime } from '../utils/format'
import { phaseLabel } from '../utils/phaseLabels'

export default function TaskWorkspace() {
  const { runId = '' } = useParams()
  const [params] = useSearchParams()
  const { projectId, setProjectId } = useProject()
  const view = params.get('view') || 'run'
  const run = useQuery({ queryKey: ['run', runId], queryFn: () => api.getRun(runId), enabled: Boolean(runId),
    refetchInterval: (query) => ['queued', 'running'].includes(query.state.data?.status || '') ? 1500 : false })
  const snapshot = useQuery({ queryKey: ['run-config', runId], queryFn: () => api.getRunConfiguration(runId), enabled: Boolean(runId) && view === 'definition', retry: false })
  useEffect(() => { if (run.data?.projectId && run.data.projectId !== projectId) setProjectId(run.data.projectId) }, [run.data?.projectId, projectId])
  if (view === 'results') return <Navigate replace to={`/reports/${runId}`} />
  if (view === 'diagnosis') { const next = new URLSearchParams(); if (params.get('case')) next.set('case', params.get('case')!); else next.set('view', 'diagnosis'); if (params.get('analysis')) next.set('analysis', params.get('analysis')!); return <Navigate replace to={`/reports/${runId}?${next}`} /> }
  if (view === 'regression') return <Navigate replace to={params.get('defect') ? `/defects/${encodeURIComponent(params.get('defect')!)}` : `/reports/${runId}?view=regression`} />
  if (run.isLoading) return <div className="page-wrap"><div className="panel-state" role="status">正在读取执行任务…</div></div>
  if (run.isError || !run.data) return <div className="page-wrap"><div className="inline-alert" role="alert">任务不存在或读取失败。<Link className="surface-link" to="/runs">返回执行中心</Link></div></div>
  const item = run.data
  const running = ['queued', 'running'].includes(item.status)
  const canReport = ['passed', 'failed'].includes(item.status)
  const runtime = item.durationSeconds ?? (item.startedAt ? Math.max(0, (Date.now() - new Date(item.startedAt).getTime()) / 1000) : 0)
  return <div className="page-wrap task-workspace">
    <div className="task-masthead"><div className="min-w-0"><Link className="surface-link text-xs" to="/runs">← 执行中心</Link><p className="page-eyebrow mt-4">TEST RUN / {runId.slice(0, 8)}</p><h1>{item.planName}</h1><div className="task-masthead-meta"><StatusChip status={item.status} /><span>开始于 {formatDateTime(item.startedAt)}</span><span>{running ? `已运行 ${Math.round(runtime)} 秒` : `${item.durationSeconds?.toFixed(1) ?? '—'} 秒`}</span><span className="font-mono break-all">{runId}</span></div></div></div>
    <nav className="task-stage-rail" aria-label="任务阶段"><Link to={`/tasks/${runId}?view=definition`} data-active={view === 'definition'} aria-current={view === 'definition' ? 'page' : undefined} className="task-stage"><span className="task-stage-index">01</span><span><strong>测试定义</strong><small>本次运行的配置快照</small></span></Link><Link to={`/tasks/${runId}?view=run`} data-active={view !== 'definition'} aria-current={view !== 'definition' ? 'page' : undefined} className="task-stage"><span className="task-stage-index">02</span><span><strong>执行过程</strong><small>真实状态与阶段</small></span></Link>{canReport ? <Link to={`/reports/${runId}`} className="task-stage"><span className="task-stage-index">03</span><span><strong>测试报告</strong><small>结果与智能诊断</small></span></Link> : <span className="task-stage" data-disabled="true"><span className="task-stage-index">03</span><span><strong>测试报告</strong><small>{running ? '执行完成后可查看' : '本次未生成报告'}</small></span></span>}</nav>
    {view === 'definition' ? <section className="task-definition"><div className="workspace-panel-heading"><div><h2>本次运行的测试定义</h2><p>启动时保存的配置快照；编辑计划不会修改历史运行。</p></div><Link className="surface-link" to={`/plans/${item.planId}/edit`}>编辑后续计划 →</Link></div>{snapshot.isLoading ? <div className="panel-state">正在读取配置快照…</div> : snapshot.isError || !snapshot.data ? <div className="workspace-empty"><strong>历史任务没有配置快照</strong><p>可查看原计划；旧记录不会被推断为新配置。</p></div> : <div className="task-config-grid"><div><span>目标环境</span><strong>{snapshot.data.baseUrl || '未指定'}</strong></div><div><span>关联文档</span><strong>{snapshot.data.documentId || '历史计划未绑定版本'}</strong></div><div><span>接口范围</span><strong>{snapshot.data.filters?.includeOperationId?.length ?? 0} 个明确选择</strong><small>{snapshot.data.filters?.includeOperationId?.join('、') || '使用历史筛选配置'}</small></div><div><span>测试阶段</span><strong>{snapshot.data.phases?.map(phaseLabel).join('、') || '引擎默认'}</strong></div><div><span>生成策略</span><strong>{snapshot.data.generation?.mode || '默认'} · 每接口最多 {snapshot.data.generation?.maxExamples ?? '默认'} 例</strong></div><div><span>并发 / 超时</span><strong>{snapshot.data.workers || '默认'} worker · {snapshot.data.network?.requestTimeout ?? '环境默认'} 秒</strong></div><div><span>请求头</span><strong>{snapshot.data.network?.headers?.map((header) => header.name).join('、') || '未配置'}</strong><small>敏感值不在此展示</small></div></div>}</section>
      : <RunProgressPanel run={item} runtimeSeconds={runtime} />}
  </div>
}
