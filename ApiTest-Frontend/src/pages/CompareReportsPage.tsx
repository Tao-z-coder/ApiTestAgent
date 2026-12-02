import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import type { RunCaseResultDto } from '../types/api'
import { formatDateTime } from '../utils/format'

function signature(item: RunCaseResultDto) {
  const codes = [...new Set((item.failureMessage || '').match(/ST\d{3}/g) || [])].sort()
  return `${item.method} ${item.path}|${codes.length ? codes.join(',') : `${item.status}|${item.check || ''}`}`
}

function failedMap(cases: RunCaseResultDto[]) {
  return new Map(cases.filter((item) => item.status === 'failed' || item.status === 'error')
    .map((item) => [signature(item), item]))
}

export default function CompareReportsPage() {
  const { projectId, currentProject } = useProject()
  const [params, setParams] = useSearchParams()
  const runs = useQuery({ queryKey: ['project-runs', projectId], queryFn: () => enterpriseApi.listRuns(projectId), enabled: Boolean(projectId) })
  const complete = useMemo(() => (runs.data ?? []).filter((item) => ['passed', 'failed'].includes(item.status)), [runs.data])
  const leftId = params.get('left') || complete[0]?.runId || ''
  const left = complete.find((item) => item.runId === leftId)
  const candidates = complete.filter((item) => item.planId === left?.planId && item.runId !== leftId)
  const rightId = candidates.some((item) => item.runId === params.get('right')) ? params.get('right')! : candidates[0]?.runId || ''
  const right = complete.find((item) => item.runId === rightId)
  const leftCases = useQuery({ queryKey: ['reportCases', leftId], queryFn: () => api.getRunCases(leftId), enabled: Boolean(leftId) })
  const rightCases = useQuery({ queryKey: ['reportCases', rightId], queryFn: () => api.getRunCases(rightId), enabled: Boolean(rightId) })
  const current = failedMap(leftCases.data ?? [])
  const previous = failedMap(rightCases.data ?? [])
  const keys = [...new Set([...current.keys(), ...previous.keys()])]
  const rows = keys.map((key) => ({ key, now: current.get(key), before: previous.get(key),
    kind: current.has(key) ? previous.has(key) ? '持续存在' : '新增' : '未再出现' }))
  const count = (kind: string) => rows.filter((row) => row.kind === kind).length

  return <div className="page-wrap"><div className="page-header"><div><Link className="surface-link text-xs" to="/reports">← 报告中心</Link><p className="page-eyebrow mt-4">HISTORY / 执行对比</p><h1 className="page-title mt-1">历史报告对比</h1><p className="page-subtitle">当前项目：{currentProject?.name || '请选择项目'}。按相同计划、接口与校验代码比较失败类型。</p></div></div>
    <section className="card-saas p-5"><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="field-label" htmlFor="compare-current">当前运行</label><select id="compare-current" className="field-control" value={leftId} onChange={(event) => setParams({ left: event.target.value })}><option value="">请选择运行</option>{complete.map((item) => <option key={item.runId} value={item.runId}>{item.planName} · {formatDateTime(item.startedAt)} · {item.runId.slice(0, 8)}</option>)}</select></div><div><label className="field-label" htmlFor="compare-previous">对比运行（同一计划）</label><select id="compare-previous" className="field-control" value={rightId} onChange={(event) => setParams({ left: leftId, right: event.target.value })}><option value="">请选择更早或其他运行</option>{candidates.map((item) => <option key={item.runId} value={item.runId}>{formatDateTime(item.startedAt)} · {item.runId.slice(0, 8)}</option>)}</select></div></div>
      {runs.isError && <p role="alert" className="inline-alert mt-3">读取运行失败：{runs.error.message}</p>}{left && !right && <p className="text-sm text-slate-500 mt-4">该计划还没有第二次完成的运行。重新执行后可比较变化。</p>}{left && right && <p className="text-xs text-slate-500 mt-4">当前：{left.stats?.total ?? 0} 个接口、{left.generatedCases ?? 0} 个 HTTP 输入；对比：{right.stats?.total ?? 0} 个接口、{right.generatedCases ?? 0} 个 HTTP 输入。两个批次的范围或策略变化需结合计划配置判断。</p>}
    </section>
    {left && right && <><section className="metric-grid mt-5" aria-label="失败变化"><div className="metric-card" data-tone="danger"><span className="metric-card-label">新增失败类型</span><strong>{count('新增')}</strong></div><div className="metric-card" data-tone="warning"><span className="metric-card-label">持续存在</span><strong>{count('持续存在')}</strong></div><div className="metric-card" data-tone="success"><span className="metric-card-label">本次未再出现</span><strong>{count('未再出现')}</strong></div><div className="metric-card"><span className="metric-card-label">两次运行的接口</span><strong>{left.stats?.total ?? 0} / {right.stats?.total ?? 0}</strong></div></section>
      <section className="card-saas mt-5 overflow-hidden"><div className="panel-heading mb-0 px-5 py-4 border-b border-slate-200"><div><p className="panel-eyebrow">FAILURE SIGNATURES</p><h2>校验变化</h2></div><div className="flex gap-3 text-xs"><Link className="surface-link" to={`/reports/${rightId}`}>对比报告 →</Link><Link className="surface-link" to={`/reports/${leftId}`}>当前报告 →</Link></div></div>{leftCases.isLoading || rightCases.isLoading ? <div className="panel-state" role="status">正在读取两次报告…</div> : leftCases.isError || rightCases.isError ? <div className="panel-state" role="alert">报告读取失败。请确认 JUnit 文件仍可访问。</div> : !rows.length ? <div className="panel-state">两次运行均未记录失败校验。</div> : <div className="overflow-x-auto"><table className="data-table min-w-[760px]"><thead><tr><th>变化</th><th>接口</th><th>校验代码</th><th>原始证据</th></tr></thead><tbody>{rows.map((row) => { const evidence = row.now || row.before!; return <tr key={row.key}><td><span className="status-chip" data-tone={row.kind === '新增' ? 'danger' : row.kind === '持续存在' ? 'warning' : 'success'}>{row.kind}</span></td><td className="font-mono text-xs break-all">{evidence.method} {evidence.path}</td><td className="font-mono text-xs">{row.key.split('|')[1] || '未标注'}</td><td className="whitespace-nowrap flex flex-wrap gap-3">{row.before && <Link className="surface-link" to={`/reports/${rightId}?case=${row.before.id}`}>上次 →</Link>}{row.now && <Link className="surface-link" to={`/reports/${leftId}?case=${row.now.id}`}>本次 →</Link>}</td></tr> })}</tbody></table></div>}</section>
      <p className="text-xs text-slate-500 mt-4">“本次未再出现”表示当前运行未出现相同接口与校验代码；如果测试范围、策略或环境不同，需要进一步确认，不能单凭对比视为缺陷未再出现。</p></>}
  </div>
}
