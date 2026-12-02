import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { useProject } from '../components/ProjectContext'
import StatusChip from '../components/ui/StatusChip'
import { formatDateTime } from '../utils/format'
import type { RunCaseResultDto } from '../types/api'
import { checkCodes, checkInfo } from '../utils/checkDescriptions'

const labels: Record<string, string> = { passed: '通过', failed: '校验失败', error: '执行错误', skipped: '跳过' }
const kinds = ['passed', 'failed', 'error', 'skipped']
const operationKey = (item: RunCaseResultDto) => !item.method && item.path === 'Stateful tests' ? '自动关联测试场景' : `${item.method} ${item.path}`
const codesForCase = (item: RunCaseResultDto) => checkCodes([item.failureMessage, ...(item.failures || []).map((failure) => failure.message)].filter(Boolean).join('\n'))

export default function ReportDashboard({ embedded = false }: { embedded?: boolean }) {
  const { runId = '' } = useParams()
  const { projectId, setProjectId } = useProject()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const summaryQuery = useQuery({ queryKey: ['runSummary', runId], queryFn: () => api.getRunSummary(runId), enabled: Boolean(runId),
    refetchInterval: (query) => ['queued', 'running'].includes(query.state.data?.status ?? '') ? 1500 : false })
  const summary = summaryQuery.data
  useEffect(() => { if (summary?.projectId && summary.projectId !== projectId) setProjectId(summary.projectId) }, [summary?.projectId, projectId])
  const terminal = Boolean(summary && !['queued', 'running'].includes(summary.status))
  const casesQuery = useQuery({ queryKey: ['reportCases', runId], queryFn: () => api.getRunCases(runId), enabled: Boolean(runId) && terminal })
  const artifactQuery = useQuery({ queryKey: ['junitArtifact', runId], queryFn: async () => (await fetch(api.getArtifactUrl(runId, 'junit'), { method: 'HEAD' })).ok,
    enabled: Boolean(runId) && terminal && Boolean(summary?.stats?.total), staleTime: Infinity })
  const cases = useMemo(() => casesQuery.data ?? [], [casesQuery.data])
  const hasMultiStepRun = cases.some((item) => !item.method && item.path === 'Stateful tests')
  const counts = Object.fromEntries(kinds.map((kind) => [kind, cases.filter((item) => item.status === kind).length])) as Record<string, number>
  const operations = useMemo(() => {
    const map = new Map<string, { key: string; passed: number; failed: number; error: number; skipped: number; first?: RunCaseResultDto }>()
    for (const item of cases) {
      const key = operationKey(item)
      const current = map.get(key) || { key, passed: 0, failed: 0, error: 0, skipped: 0, first: item }
      if (item.status in current) current[item.status as 'passed' | 'failed' | 'error' | 'skipped']++
      map.set(key, current)
    }
    return [...map.values()].sort((a, b) => b.failed + b.error - a.failed - a.error)
  }, [cases])
  const failures = cases.filter((item) => item.status === 'failed' || item.status === 'error')
  const failureTypes = Object.entries(failures.flatMap(codesForCase).reduce<Record<string, number>>((result, code) => {
    result[code] = (result[code] || 0) + 1; return result
  }, {})).sort((a, b) => b[1] - a[1])
  const visible = failures.filter((item) => (!filter || codesForCase(item).includes(filter)) &&
    [item.method, item.path, item.testCaseIds?.join(' ')].some((value) => value?.toLocaleLowerCase().includes(search.toLocaleLowerCase())))
  const pages = Math.max(1, Math.ceil(visible.length / 10))
  const pageRows = visible.slice((Math.min(page, pages) - 1) * 10, Math.min(page, pages) * 10)
  const downloadJson = () => {
    if (!summary) return
    const blob = new Blob([JSON.stringify({ summary, cases }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a'); link.href = url; link.download = `apitest-report-${runId}.json`; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  if (!runId) return <div className="panel-state">缺少运行 ID。<Link className="surface-link" to="/runs">返回执行记录</Link></div>
  if (summaryQuery.isLoading) return <div className="panel-state" role="status">正在读取运行报告…</div>
  if (summaryQuery.isError || !summary) return <div className="inline-alert" role="alert">报告读取失败：{summaryQuery.error?.message || '运行不存在'} <button className="surface-link" type="button" onClick={() => summaryQuery.refetch()}>重试</button></div>
  return <div className={embedded ? 'task-report-embed' : 'page-wrap'}>
    <div className={embedded ? 'workspace-panel-heading' : 'page-header'}><div>{!embedded && <Link className="surface-link text-xs" to={`/tasks/${runId}?view=run`}>← 执行详情</Link>}<p className="page-eyebrow">RUN REPORT</p>{embedded ? <h2>测试结果</h2> : <h1 className="page-title mt-2">测试报告</h1>}<p className="text-xs text-slate-500 mt-1">{embedded ? '结果与失败证据集中在此；选择失败用例可继续查看中文校验说明与分析。' : `${summary.planName} · ${runId}`}</p></div><div className="flex flex-wrap gap-2 items-center"><StatusChip status={summary.status} /><Link className="btn-secondary" to={`/reports/compare?left=${runId}`}>历史对比</Link><button className="btn-secondary" type="button" disabled={!terminal || casesQuery.isLoading || casesQuery.isError} onClick={downloadJson}>下载 JSON</button>{artifactQuery.data && <a className="btn-secondary" href={api.getArtifactUrl(runId, 'junit')} download>下载 JUnit XML</a>}</div></div>
    {!embedded && <div className="run-meta-bar"><span>开始于 {formatDateTime(summary.startedAt)}</span><span>运行 {summary.durationSeconds?.toFixed(1) ?? '—'} 秒</span><span>生成输入 {summary.generatedCases ?? 0}</span></div>}
    {hasMultiStepRun && <p className="operation-risk mb-4" role="note">此历史记录来自自动关联的多步接口测试。当前报告按测试套件汇总，尚未拆分每一步；平台不会提供不完整的一键复现。</p>}
    {!terminal ? <div className="workspace-empty" role="status"><strong>测试仍在执行</strong><p>任务完成后报告会自动出现。</p></div> : casesQuery.isLoading ? <div className="panel-state" role="status">正在解析 JUnit 证据…</div> : casesQuery.isError ? <div className="inline-alert" role="alert">用例结果加载失败：{casesQuery.error.message} <button className="surface-link" type="button" onClick={() => casesQuery.refetch()}>重试</button></div> : !cases.length ? <div className="workspace-empty"><strong>本次未生成接口级结果</strong><p>{summary.status === 'error' ? '请在执行中心查看结构化错误状态；服务端日志保留供管理员排查。' : 'Schema 未生成可展示的 Operation 结果。'}</p></div> : <>
      <div className="report-insight-grid"><section className="report-insight"><div className="workspace-section-head"><div><p className="page-eyebrow">OUTCOME</p><h3>结果分布</h3></div><span>{hasMultiStepRun ? '按测试套件计数' : '按接口结果计数'}</span></div><div className="report-outcome" role="img" aria-label={kinds.map((kind) => `${labels[kind]} ${counts[kind]}`).join('，')}>{kinds.filter((kind) => counts[kind]).map((kind) => <span key={kind} data-status={kind} style={{ width: `${counts[kind] / cases.length * 100}%` }} />)}</div><div className="report-outcome-legend">{kinds.map((kind) => <span key={kind}><i data-status={kind} />{labels[kind]} <strong>{counts[kind]}</strong></span>)}</div><p className="report-insight-note">{hasMultiStepRun ? `已记录 ${summary.stats?.total ?? cases.length} 个多步测试套件；请求步骤尚未逐项拆分。` : `已测 ${summary.stats?.total ?? cases.length} 个接口；真实 HTTP 输入 ${summary.generatedCases ?? 0} 个，两个口径分别统计。`}</p></section>
        <section className="report-insight"><div className="workspace-section-head"><div><p className="page-eyebrow">OPERATIONS</p><h3>{hasMultiStepRun ? '测试场景结果' : '接口结果'}</h3></div><span>异常优先</span></div><div className="report-operation-bars">{operations.slice(0, 8).map((operation) => { const total = operation.passed + operation.failed + operation.error + operation.skipped; return <div key={operation.key}><span className="font-mono" title={operation.key}>{operation.key}</span><div className="report-bar-track"><i data-status="passed" style={{ width: `${operation.passed / total * 100}%` }} /><i data-status="failed" style={{ width: `${(operation.failed + operation.error) / total * 100}%` }} /><i data-status="skipped" style={{ width: `${operation.skipped / total * 100}%` }} /></div><strong>{operation.failed + operation.error ? `${operation.failed + operation.error} 异常` : operation.passed ? `${operation.passed} 通过` : '已跳过'}</strong></div> })}</div>{operations.length > 8 && <p className="report-insight-note">仅展示前 8 个测试项；下方失败列表可搜索。</p>}</section></div>
      {failureTypes.length > 0 && <section className="report-checks"><div><h3>接口规则校验</h3><p>将实际请求与响应和接口文档规则直接比对；同一失败可能触发多个类型。预期的 4xx 不会单凭状态码计为缺陷，这些结果与 AI 推测分开。</p></div><div>{failureTypes.map(([code, count]) => <button key={code} type="button" className="report-check-chip" data-active={filter === code} aria-pressed={filter === code} title={checkInfo(code).detail} aria-label={`${checkInfo(code).name}，编号 ${code}，${count} 条；${checkInfo(code).detail}`} onClick={() => { setFilter(filter === code ? '' : code); setPage(1) }}><span>{checkInfo(code).name}</span><code>{code}</code><strong>{count}</strong></button>)}</div><details className="report-check-guide"><summary>查看本次校验编号的中文说明</summary><dl>{failureTypes.map(([code]) => <div key={code}><dt>{checkInfo(code).name} <code>{code}</code></dt><dd>{checkInfo(code).detail}</dd></div>)}</dl></details></section>}
      <section className="report-findings"><div className="workspace-panel-heading"><div><p className="page-eyebrow">FINDINGS</p><h2>{hasMultiStepRun ? '失败场景' : '失败接口'} <span className="text-sm font-normal text-slate-500">{visible.length}</span></h2></div><div className="flex gap-2"><input className="field-control !w-auto" type="search" aria-label="搜索失败接口" placeholder="方法、路径或 Case ID" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />{search && <button type="button" className="btn-secondary" onClick={() => setSearch('')} aria-label="清空失败搜索">清空</button>}</div></div>{!failures.length ? <div className="workspace-muted">本次没有 Failure 或 Error。</div> : !visible.length ? <div className="workspace-muted">没有匹配的失败接口。<button className="surface-link" type="button" onClick={() => { setSearch(''); setFilter('') }}>清空筛选</button></div> : <div className="overflow-x-auto"><table className="data-table min-w-[760px]"><thead><tr><th>接口 / 场景</th><th>校验</th><th>Case ID</th><th>失败摘要</th><th>操作</th></tr></thead><tbody>{pageRows.map((item) => <tr key={item.id}><td>{item.method ? <span className="method-badge mr-2" data-method={item.method}>{item.method}</span> : <span className="status-chip mr-2" data-tone="warning">多步场景</span>}<code className="text-xs break-all">{item.path === 'Stateful tests' ? '自动关联测试场景' : item.path}</code></td><td className="font-mono text-xs">{codesForCase(item).length ? codesForCase(item).map((code) => `${checkInfo(code).name}（${code}）`).join('、') : item.check || '—'}</td><td className="font-mono text-xs">{item.testCaseIds?.join(', ') || '—'}</td><td className="max-w-[250px]"><span className="block truncate" title={item.failureMessage || ''}>{item.failureMessage?.split('\n').find((line) => line.trim()) || '—'}</span></td><td><Link className="surface-link whitespace-nowrap" to={`/reports/${runId}?case=${item.id}`}>查看证据 →</Link></td></tr>)}</tbody></table></div>}{visible.length > 10 && <div className="plan-table-footer"><span>{(Math.min(page, pages) - 1) * 10 + 1}–{Math.min(Math.min(page, pages) * 10, visible.length)} / {visible.length}</span><div className="flex gap-2"><button className="btn-secondary" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button><button className="btn-secondary" type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>下一页</button></div></div>}</section>
    </>}
  </div>
}
