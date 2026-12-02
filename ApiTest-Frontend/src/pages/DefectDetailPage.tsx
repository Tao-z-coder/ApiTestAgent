import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'
import StatusChip from '../components/ui/StatusChip'
import { formatDateTime } from '../utils/format'

const statusOptions = [['open', '待处理'], ['investigating', '处理中'], ['resolved', '待复测'], ['verified', '已验证'], ['reopened', '仍可复现']]
const severityOptions = [['low', '低'], ['medium', '中'], ['high', '高'], ['critical', '严重']]

export default function DefectDetailPage({ embedded = false, defectIdOverride }: { embedded?: boolean; defectIdOverride?: string }) {
  const { defectId: routeDefectId = '' } = useParams()
  const defectId = defectIdOverride || routeDefectId
  const { projectId, setProjectId } = useProject()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [status, setStatus] = useState('open')
  const [severity, setSeverity] = useState('medium')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmRetest, setConfirmRetest] = useState(false)
  const defect = useQuery({ queryKey: ['defect', defectId], queryFn: () => enterpriseApi.getDefect(defectId), enabled: Boolean(defectId) })
  const latest = useQuery({ queryKey: ['run', defect.data?.latestRunId], queryFn: () => api.getRun(defect.data!.latestRunId!), enabled: Boolean(defect.data?.latestRunId), refetchInterval: (query) => ['queued', 'running'].includes(query.state.data?.status ?? '') ? 1500 : false })
  useEffect(() => { if (defect.data) { setStatus(defect.data.status); setSeverity(defect.data.severity); if (defect.data.projectId !== projectId) setProjectId(defect.data.projectId) } }, [defect.data?.id, defect.data?.status, defect.data?.severity, projectId])
  const refresh = async () => { await queryClient.invalidateQueries({ queryKey: ['defect', defectId] }); await queryClient.invalidateQueries({ queryKey: ['defects', projectId] }) }
  const update = async () => {
    setBusy(true); setError('')
    try { await enterpriseApi.updateDefect(defectId, { status, severity }); await refresh(); toast.show('缺陷已更新', 'success') }
    catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  const retest = async () => {
    setBusy(true); setError('')
    try {
      const config = await api.getPlan(defect.data!.planId)
      if (config.phases?.includes('stateful')) { setError('该历史计划包含状态测试阶段；当前平台暂未支持多步结果定位与安全复现。请先移除该阶段。'); return }
      const run = await enterpriseApi.retestDefect(defectId)
      await refresh()
      toast.show(`复测任务已启动：${run.runId.slice(0, 8)}`, 'success')
    }
    catch (err) { setError((err as Error).message) } finally { setBusy(false); setConfirmRetest(false) }
  }
  const verify = async () => {
    if (!defect.data?.latestRunId) return
    setBusy(true); setError('')
    try { const result = await enterpriseApi.verifyDefect(defectId, defect.data.latestRunId); await refresh(); toast.show(result.status === 'verified' ? '复测未再发现相同失败，已标记验证通过' : '相同失败仍可复现', result.status === 'verified' ? 'success' : 'error') }
    catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  if (defect.isLoading) return <div className="page-wrap"><div className="card-saas panel-state" role="status">正在读取缺陷…</div></div>
  if (defect.isError || !defect.data) return <div className="page-wrap"><div className="card-saas panel-state" role="alert">缺陷不存在或读取失败。<Link className="surface-link" to="/defects">返回缺陷列表</Link></div></div>
  const item = defect.data
  const canVerify = Boolean(item.latestRunId && item.latestRunId !== item.runId && ['passed', 'failed'].includes(latest.data?.status || ''))
  return <div className={embedded ? 'workspace-embedded' : 'page-wrap'}>{!embedded && <div className="page-header"><div><Link className="surface-link text-xs" to="/defects">← 缺陷列表</Link><p className="page-eyebrow mt-4">DEFECT / 复测追踪</p><h1 className="page-title mt-1 break-all">{item.title}</h1><p className="page-subtitle">指纹 {item.fingerprint.slice(0, 12)} · 创建于 {formatDateTime(item.createdAt)}</p></div><div className="flex flex-wrap gap-2"><span className="status-chip" data-tone={item.status === 'verified' ? 'success' : item.status === 'reopened' ? 'danger' : 'warning'}>{statusOptions.find(([value]) => value === item.status)?.[1]}</span><button className="btn-primary" type="button" disabled={busy} onClick={() => setConfirmRetest(true)}>启动复测</button></div></div>}{embedded && <div className="workspace-panel-heading"><div><p className="page-eyebrow">REGRESSION</p><h2>{item.title}</h2><p>出现历史与当前复测状态；原始证据位于问题诊断阶段</p></div><button className="btn-primary" type="button" disabled={busy} onClick={() => setConfirmRetest(true)}>启动复测</button></div>}
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start"><div className="space-y-5 min-w-0">{!embedded && <section className="card-saas p-5"><div className="panel-heading"><div><p className="panel-eyebrow">ORIGINAL EVIDENCE</p><h2>原始失败证据</h2></div><Link className="surface-link text-xs" to={`/reports/${item.runId}?case=${item.caseId}`}>查看完整用例 →</Link></div><pre className="font-mono text-xs whitespace-pre-wrap break-words bg-slate-50 rounded-lg border border-slate-200 p-4 max-h-80 overflow-auto">{item.failureSummary}</pre><div className="flex flex-wrap gap-3 mt-4"><Link className="surface-link text-xs" to={`/reports/${item.runId}`}>原始报告 →</Link><Link className="surface-link text-xs" to={`/reports/${item.runId}?case=${item.caseId}`}>AI 辅助分析 →</Link></div></section>}
      <section className="card-saas p-5"><div className="panel-heading"><div><p className="panel-eyebrow">REGRESSION</p><h2>复测与验证</h2></div></div>{!item.latestRunId ? <p className="text-sm text-slate-500">尚未启动复测。复测会重新执行原测试计划，并生成独立报告。</p> : <div className="space-y-3"><div className="flex flex-wrap gap-2 items-center"><span className="font-mono text-xs break-all">{item.latestRunId}</span><StatusChip status={latest.data?.status} /><Link className="surface-link text-xs" to={`/runs/${item.latestRunId}`}>监控任务 →</Link><Link className="surface-link text-xs" to={`/reports/${item.latestRunId}`}>查看报告 →</Link></div>{latest.isLoading && <p role="status" className="text-xs text-slate-500">正在读取复测进度…</p>}{latest.isError && <p role="alert" className="inline-alert">复测状态读取失败：{latest.error.message}</p>}{canVerify && <button type="button" className="btn-primary" disabled={busy} onClick={() => void verify()}>核对原缺陷是否仍出现</button>}{['error', 'cancelled'].includes(latest.data?.status || '') && <p className="inline-alert" role="alert">任务异常或取消，无法据此判定缺陷已修复。请在执行中心查看任务错误摘要。</p>}</div>}</section>
      <section className="card-saas p-5"><div className="panel-heading"><div><p className="panel-eyebrow">OCCURRENCES</p><h2>出现历史</h2></div><span className="text-xs text-slate-500">{item.occurrences.length} 条</span></div><div className="divide-y divide-slate-200">{item.occurrences.map((occurrence) => <div key={occurrence.id} className="py-3 flex flex-wrap justify-between gap-2 text-xs"><span>{formatDateTime(occurrence.createdAt)} · <span className="font-mono">{occurrence.caseId.slice(0, 8)}</span></span><Link className="surface-link" to={`/reports/${occurrence.runId}?case=${occurrence.caseId}`}>查看该次证据 →</Link></div>)}</div></section></div>
      <aside className="card-saas p-5"><div className="panel-heading"><div><p className="panel-eyebrow">TRIAGE</p><h2>缺陷处理</h2></div></div><div className="space-y-4"><div><label className="field-label" htmlFor="defect-status">处理状态</label><select id="defect-status" className="field-control" value={status} onChange={(event) => setStatus(event.target.value)}>{statusOptions.filter(([value]) => value !== 'verified' || item.status === 'verified').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><div><label className="field-label" htmlFor="defect-severity">严重程度</label><select id="defect-severity" className="field-control" value={severity} onChange={(event) => setSeverity(event.target.value)}>{severityOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><button className="btn-secondary" type="button" disabled={busy || (status === item.status && severity === item.severity)} onClick={() => void update()}>{busy ? '保存中…' : '保存分类'}</button>{error && <p role="alert" className="inline-alert">{error}</p>}</div><p className="text-xs text-slate-500 mt-5">系统根据相同接口与规则校验编号归并；“已验证”只由完成复测后的核对设置。</p></aside></div>
    {confirmRetest && <ConfirmDialog title="启动原计划复测" description="将再次向原计划的目标环境发送真实接口测试请求。请先确认目标数据与鉴权配置仍然有效。" actionLabel="确认启动" busy={busy} onClose={() => setConfirmRetest(false)} onConfirm={() => void retest()} />}
  </div>
}
