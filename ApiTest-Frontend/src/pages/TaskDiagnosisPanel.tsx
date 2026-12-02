import { isValidElement, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { api } from '../api/client'
import { enterpriseApi } from '../api/enterprise'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import CodeBlock from '../components/ui/CodeBlock'
import { useToast } from '../components/ui/ToastProvider'
import { extractReproduceCommand, isMultiRequestCommand, parseCurlCommand, stripReproduceSection } from '../utils/reproduce'
import { operationRisk } from '../utils/operationRisk'
import { defectStatusLabels, defectSeverityLabels } from '../utils/defectStatus'
import type { RunCaseResultDto } from '../types/api'
import { checkCodes, checkInfo } from '../utils/checkDescriptions'

function facts(item: RunCaseResultDto) {
  const message = item.failures?.map((failure) => failure.message).filter(Boolean).join('\n') || item.failureMessage || ''
  const codes = checkCodes(message)
  const actual = message.match(/(?:returned|Received:)\s*(\d{3})/i)?.[1] || message.match(/\[(\d{3})\]/)?.[1]
  const expected = message.match(/expected\s+(\d{3})/i)?.[1] || (codes.includes('ST301') ? '404' : undefined) || message.match(/Documented:\s*([^\n]+)/i)?.[1]
  const curl = extractReproduceCommand(message) || item.curl
  const rawJson = message.match(/`(\{[^`]+\})`/s)?.[1]
  let responseJson: Record<string, unknown> | null = null
  if (rawJson) { try { const parsed = JSON.parse(rawJson); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) responseJson = parsed } catch { /* non-JSON evidence remains in raw view */ } }
  const schemaLocation = message.match(/(?:Response|Schema) at:\s*([^\n]+)/i)?.[1]
  return { message, codes, actual, expected, curl, responseJson, schemaLocation }
}

function sections(markdown: string) {
  const result: Array<{ label: string; body: string }> = []
  let label = '问题摘要'
  let body: string[] = []
  const flush = () => { if (body.join('').trim()) result.push({ label, body: body.join('\n').trim() }); body = [] }
  for (const line of markdown.split('\n')) {
    const plain = line.replace(/^#{1,5}\s*/, '').replace(/^\d+[.、]\s*/, '').replace(/\*\*/g, '').trim()
    const heading = /^(测试证据|可能原因|影响|可执行的排查|修复建议|复测方法|排查与修复建议)/.exec(plain)
    if (heading && plain.length < 70) { flush(); label = heading[1]; continue }
    body.push(line)
  }
  flush()
  return result
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ''
}

function MarkdownPre({ children }: { children?: ReactNode }) {
  const codeElement = Array.isArray(children) ? children.find(isValidElement) : children
  const props = isValidElement<{ className?: string; children?: ReactNode }>(codeElement) ? codeElement.props : null
  return <CodeBlock code={textOf(props?.children).replace(/\n$/, '')} language={props?.className || ''} />
}

export default function TaskDiagnosisPanel({ runId, projectId, running }: { runId: string; projectId: string; running: boolean }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const cases = useQuery({ queryKey: ['reportCases', runId], queryFn: () => api.getRunCases(runId), enabled: !running })
  const failures = useMemo(() => (cases.data ?? []).filter((item) => item.status === 'failed' || item.status === 'error'), [cases.data])
  const selected = failures.find((item) => item.id === params.get('case')) || failures[0]
  const detail = selected ? facts(selected) : null
  const provider = useQuery({ queryKey: ['ai-status'], queryFn: enterpriseApi.aiStatus, staleTime: 30000 })
  const jobs = useQuery({ queryKey: ['ai-jobs', projectId], queryFn: () => enterpriseApi.listAiJobs(projectId), enabled: Boolean(projectId), refetchInterval: (query) => query.state.data?.some((job) => job.status === 'queued' || job.status === 'running') ? 2000 : false })
  const relatedJobs = (jobs.data ?? []).filter((item) => item.runId === runId && item.caseId === selected?.id)
  const jobId = relatedJobs.some((item) => item.id === params.get('analysis')) ? params.get('analysis')! : relatedJobs[0]?.id || ''
  const currentJob = useQuery({ queryKey: ['ai-job', jobId], queryFn: () => enterpriseApi.getAiJob(jobId), enabled: Boolean(jobId), refetchInterval: (query) => ['queued','running'].includes(query.state.data?.status || '') ? 1500 : false })
  const defects = useQuery({ queryKey: ['defects', projectId], queryFn: () => enterpriseApi.listDefects(projectId), enabled: Boolean(projectId) })
  const relatedDefect = defects.data?.find((item) => item.occurrences.some((entry) => entry.runId === runId && entry.caseId === selected?.id))
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const [saveBusy, setSaveBusy] = useState(false)
  const [reproBusy, setReproBusy] = useState(false)
  const [reproError, setReproError] = useState('')
  const [reproResult, setReproResult] = useState<{ status: number; body: string } | null>(null)
  const [confirmRepro, setConfirmRepro] = useState(false)
  const setContext = (change: Record<string, string | null>) => { const next = new URLSearchParams(params); Object.entries(change).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key)); setParams(next) }
  const choose = (id: string) => { setAiError(''); setReproError(''); setReproResult(null); setContext({ case: id, analysis: null }) }
  const analyze = async () => {
    if (!selected) return
    setAiBusy(true); setAiError('')
    try {
      const job = await enterpriseApi.startAiJob(runId, selected.id)
      setContext({ case: selected.id, analysis: job.id })
      await queryClient.invalidateQueries({ queryKey: ['ai-jobs', projectId] })
      toast.show('AI 分析已提交', 'success')
    } catch (err) { setAiError((err as Error).message) } finally { setAiBusy(false) }
  }
  const saveDefect = async () => {
    if (!selected) return
    setSaveBusy(true)
    try {
      const defect = await enterpriseApi.saveDefect(projectId, runId, selected.id)
      await queryClient.invalidateQueries({ queryKey: ['defects', projectId] })
      toast.show('失败用例已关联缺陷', 'success')
      navigate(`/defects/${defect.id}`)
    } catch (err) { toast.show(`保存失败：${(err as Error).message}`, 'error') } finally { setSaveBusy(false) }
  }
  const reproduce = async () => {
    if (!detail?.curl) return
    setReproBusy(true); setReproError(''); setReproResult(null); setConfirmRepro(false)
    try {
      const parsed = parseCurlCommand(detail.curl)
      const response = await api.reproduce(parsed)
      setReproResult(response)
    } catch (err) { setReproError((err as Error).message) } finally { setReproBusy(false) }
  }
  const multiStep = isMultiRequestCommand(detail?.curl)
  const canReproduce = Boolean(detail?.curl && !multiStep && !detail.curl.includes('[Filtered]') && !detail.curl.includes('[REDACTED]'))
  const risk = detail?.curl && !multiStep ? (() => { try { const parsed = parseCurlCommand(detail.curl); return operationRisk(parsed.method, new URL(parsed.url).pathname) } catch { return null } })() : null
  const blocks = sections(currentJob.data?.resultMarkdown || '')

  return <div className="task-diagnosis"><div className="workspace-panel-heading"><div><h2>失败诊断</h2><p>请求和响应按接口文档校验得到的结果为测试证据；AI 只提供辅助推断。</p></div><Link className="surface-link" to={`/reports/${runId}`}>返回结果 →</Link></div>
    {running ? <div className="workspace-empty"><strong>测试仍在执行</strong><p>完成后这里会显示失败证据与诊断入口。</p></div> : cases.isLoading ? <div className="panel-state" role="status">正在读取失败证据…</div> : cases.isError ? <div className="inline-alert" role="alert">读取失败：{cases.error.message}<button type="button" className="surface-link" onClick={() => cases.refetch()}>重试</button></div> : !failures.length ? <div className="workspace-empty"><strong>没有需要诊断的失败用例</strong><p>报告没有记录 Failure 或 Error。</p><Link className="btn-secondary" to={`/reports/${runId}`}>查看结果</Link></div> : <>
      <div className="diagnosis-layout"><nav className="diagnosis-list" aria-label="失败接口">{failures.map((item) => { const itemFacts = facts(item); return <button key={item.id} type="button" className="diagnosis-list-item" data-active={selected?.id === item.id} onClick={() => choose(item.id)}><span>{item.method ? <span className="method-badge" data-method={item.method}>{item.method}</span> : <span className="status-chip" data-tone="warning">多步场景</span>}<strong>{item.path === 'Stateful tests' ? '自动关联测试场景' : item.path}</strong></span><small>{itemFacts.codes[0] ? `${checkInfo(itemFacts.codes[0]).name} · ${itemFacts.codes[0]}` : '执行错误'} · {item.testCaseIds?.join(', ') || item.id.slice(0, 8)}</small></button> })}</nav>
        {selected && detail && <div className="diagnosis-main"><section className="diagnosis-summary"><div><span className="status-chip" data-tone="danger">{selected.status === 'error' ? '执行错误' : '校验失败'}</span>{relatedDefect && <span className="status-chip" data-tone={relatedDefect.severity === 'critical' || relatedDefect.severity === 'high' ? 'danger' : 'warning'}>严重程度 {defectSeverityLabels[relatedDefect.severity]}</span>}<span className="font-mono text-xs text-slate-500">Case {selected.testCaseIds?.join(', ') || selected.id.slice(0, 8)}</span></div><h3>{selected.path === 'Stateful tests' ? '自动关联测试场景' : `${selected.method} ${selected.path}`}</h3><p>{detail.codes[0] ? `${checkInfo(detail.codes[0]).name} · ${detail.codes[0]}` : stripReproduceSection(selected.failureMessage).split('\n').find(Boolean) || '报告未提供失败摘要'}</p>{detail.codes.length > 0 && <div className="diagnosis-checks" aria-label="校验类型">{detail.codes.map((code) => <span key={code} title={checkInfo(code).detail}><strong>{checkInfo(code).name}</strong><code>{code}</code></span>)}</div>}<div className="diagnosis-check-explanations">{detail.codes.map((code) => <p key={code}><strong>{checkInfo(code).name}（{code}）</strong>{checkInfo(code).detail}</p>)}</div><div className="diagnosis-fact-grid"><div><span>预期行为</span><strong>{detail.expected ? `HTTP ${detail.expected}` : '以 Schema 校验结果为准'}</strong></div><div><span>实际结果</span><strong data-tone="danger">{detail.actual ? `HTTP ${detail.actual}` : '检查失败'}</strong></div><div><span>校验类型</span><strong>{detail.codes.map((code) => checkInfo(code).name).join('、') || selected.check || '未标注'}</strong></div></div></section>
          <section className="diagnosis-evidence"><div className="workspace-section-head"><div><p className="page-eyebrow">TEST EVIDENCE</p><h3>请求与响应证据</h3></div><span className="status-chip" data-tone="neutral">来自 JUnit</span></div>{detail.curl && <div className="diagnosis-code"><div><strong>{multiStep ? '原始请求链' : '可复现请求'}</strong></div><CodeBlock code={detail.curl} language="bash" />{canReproduce ? <button className="btn-secondary" type="button" disabled={reproBusy} onClick={() => risk ? setConfirmRepro(true) : void reproduce()}>{reproBusy ? '请求中…' : '执行复现'}</button> : multiStep ? <p className="text-xs text-amber-700">此失败涉及多步接口调用。当前平台不支持一键按序复现；请按上方请求链逐步核对。平台不会只重放其中一步。</p> : <p className="text-xs text-amber-700">报告中的鉴权值已脱敏；请在环境中配置有效凭据并重新执行关联计划。</p>}{reproError && <p className="inline-alert" role="alert">{reproError}</p>}{reproResult && <div className="diagnosis-response"><span>实际响应 HTTP {reproResult.status}</span><CodeBlock code={reproResult.body || '(空响应)'} language={reproResult.body?.trim().startsWith('{') ? 'json' : ''} /></div>}</div>}{detail.schemaLocation && <div className="diagnosis-location"><strong>Schema 定位</strong><code>{detail.schemaLocation}</code></div>}{detail.responseJson && <div className="diagnosis-json"><strong>响应 JSON 关键字段</strong><div>{Object.entries(detail.responseJson).map(([key, value]) => <div key={key} data-error={/error|message|detail/i.test(key)}><code>{key}</code><span>{typeof value === 'string' ? value : JSON.stringify(value)}</span></div>)}</div></div>}<details className="diagnosis-raw"><summary>查看原始校验消息</summary><pre>{detail.message}</pre></details><p className="text-xs text-slate-500 mt-4">JUnit 未标注 Shrinking 最小样本时，只展示原报告给出的复现请求，不将其称为最小失败样本。</p></section>
          <section className="diagnosis-ai"><div className="workspace-section-head"><div><p className="page-eyebrow">ASSISTED DIAGNOSIS</p><h3>AI 辅助分析</h3></div><button type="button" className="btn-secondary" disabled={aiBusy || provider.data?.keyConfigured === false || currentJob.data?.status === 'running' || currentJob.data?.status === 'queued'} onClick={() => void analyze()}>{aiBusy ? '提交中…' : relatedJobs.length ? '重新分析' : '分析此用例'}</button></div><p className="text-xs text-slate-500 mt-2">模型推断与上方测试证据分开保存；分析结果不会改变测试判定。{provider.isLoading ? '正在检查模型…' : provider.data?.keyConfigured ? `当前模型：${provider.data.model}` : '模型未配置或状态不可用'}</p>{aiError && <p className="inline-alert mt-3" role="alert">{aiError}</p>}{jobId && (currentJob.isError ? <div className="inline-alert mt-3" role="alert">分析记录读取失败：{currentJob.error.message}<button type="button" className="surface-link ml-2" onClick={() => currentJob.refetch()}>重试</button></div> : currentJob.isLoading || ['queued','running'].includes(currentJob.data?.status || '') ? <div className="panel-state !min-h-20" role="status">{currentJob.data?.status === 'queued' ? '排队等待模型…' : '模型正在分析，刷新后可恢复状态…'}</div> : currentJob.data?.status === 'error' ? <div className="inline-alert mt-3" role="alert">{currentJob.data.errorMessage || '分析失败'}</div> : <div className="ai-sections">{blocks.map((block, index) => <article key={`${block.label}-${index}`} data-kind={block.label.includes('可能') ? 'inference' : 'analysis'}><span>{block.label.includes('可能') ? '模型推断' : '模型分析'}</span><h4>{block.label}</h4><div className="ai-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ pre: MarkdownPre }}>{block.body}</ReactMarkdown></div></article>)}</div>)}{relatedJobs.length > 1 && <details className="mt-4"><summary className="surface-link cursor-pointer">历史分析 {relatedJobs.length} 条</summary><div className="flex flex-wrap gap-2 mt-2">{relatedJobs.map((job) => <button type="button" className="btn-secondary" key={job.id} onClick={() => setContext({ analysis: job.id })}>{job.model} · {job.id.slice(0, 8)}</button>)}</div></details>}</section>
          <div className="diagnosis-next">{relatedDefect ? <><span>已关联缺陷 · {defectStatusLabels[relatedDefect.status] || relatedDefect.status}</span><Link className="surface-link" to={`/defects/${relatedDefect.id}`}>查看复测 →</Link></> : <><span>需要跟踪此问题？</span><button className="btn-primary" type="button" disabled={saveBusy} onClick={() => void saveDefect()}>{saveBusy ? '保存中…' : '保存为缺陷并进入复测'}</button></>}</div>
        </div>}</div>
    </>}
    {confirmRepro && <ConfirmDialog title="确认发送复现请求" description={`将再次向目标发送 ${risk || '可能修改数据的'} 请求。请确认测试环境和数据影响。`} actionLabel="确认复现" onClose={() => setConfirmRepro(false)} onConfirm={() => void reproduce()} />}
  </div>
}
