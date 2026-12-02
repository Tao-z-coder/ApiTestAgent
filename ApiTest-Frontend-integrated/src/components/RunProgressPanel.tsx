import { Link } from 'react-router-dom'
import type { RunResponse } from '../types/api'
import StatusChip from './ui/StatusChip'

type StageState = 'waiting' | 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
const stageText: Record<StageState, string> = { waiting: '等待中', queued: '排队中', running: '执行中', completed: '已完成', failed: '执行异常', cancelled: '已取消' }

/** The current backend exposes queue/running/terminal transitions, not a per-operation percentage. */
export function deriveRunStages(run: Pick<RunResponse, 'status'>): [StageState, StageState, StageState] {
  if (run.status === 'queued') return ['queued', 'waiting', 'waiting']
  if (run.status === 'running') return ['completed', 'running', 'waiting']
  if (run.status === 'passed' || run.status === 'failed') return ['completed', 'completed', 'completed']
  if (run.status === 'cancelled') return ['completed', 'cancelled', 'waiting']
  return ['completed', 'failed', 'waiting']
}

export default function RunProgressPanel({ run, runtimeSeconds }: { run: RunResponse; runtimeSeconds: number }) {
  const stages = deriveRunStages(run)
  const finished = run.status === 'passed' || run.status === 'failed'
  const active = run.status === 'queued' ? '等待测试任务启动' : run.status === 'running' ? '正在生成请求并检验响应' : finished ? '结果已汇总并可查看报告' : run.status === 'cancelled' ? '任务已取消' : '执行未能完成'
  const measured = run.progressType === 'determinate' && typeof run.progressPercent === 'number' && run.status === 'running'
  const percent = finished ? 100 : measured ? Math.max(0, Math.min(100, run.progressPercent!)) : null
  const stageDefs = [
    { title: '等待执行', note: '任务已保存并等待执行资源' },
    { title: '接口测试', note: '生成输入、发送请求并进行校验' },
    { title: '结果就绪', note: 'JUnit 结果已解析并关联报告' },
  ] as const
  return <section className="run-flow" aria-label="测试执行流程">
    <div className="run-flow-header"><div><p className="page-eyebrow">EXECUTION FLOW</p><h2>测试执行流程</h2><p>任务状态来自后端；界面不推测单接口实时进度。</p></div><StatusChip status={run.status} /></div>
    <div className="run-flow-current" data-outcome={run.status} role="status"><div className="run-flow-current-title"><span className="run-flow-pulse" data-running={run.status === 'running'} aria-hidden="true" /><strong>{active}</strong>{percent !== null && <span className="run-flow-percent">{Math.round(percent)}%</span>}</div><div className="run-flow-track" role="progressbar" aria-label="任务总体进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined} aria-valuetext={percent == null ? '后端未提供可量化进度' : `${Math.round(percent)}%`}>{percent === null ? run.status === 'running' ? <span className="run-flow-indeterminate" /> : null : <span className="run-flow-fill" style={{ width: `${percent}%` }} />}</div><p>{run.status === 'running' ? `已运行 ${Math.round(runtimeSeconds)} 秒 · 生成请求数与接口结果将在完成后更新` : run.status === 'queued' ? '正在等待执行；无需保持此页面打开' : run.statusMessage || '任务已结束'}</p></div>
    <ol className="run-flow-stages" aria-label="执行阶段">{stageDefs.map((stage, index) => <li key={stage.title} className="run-flow-stage" data-state={stages[index]}><span className="run-flow-stage-number" aria-hidden="true">{stages[index] === 'completed' ? '✓' : String(index + 1).padStart(2, '0')}</span><div><strong>{stage.title}</strong><small>{stage.note}</small></div><span className="run-flow-stage-state">{stageText[stages[index]]}</span></li>)}</ol>
    <div className="run-flow-outcome"><div><span>已测接口</span><strong>{finished ? run.stats?.total ?? 0 : '—'}</strong></div><div><span>通过</span><strong data-tone="success">{finished ? run.stats?.passed ?? 0 : '—'}</strong></div><div><span>失败 / 错误</span><strong data-tone="danger">{finished ? (run.stats?.failed ?? 0) + (run.stats?.error ?? 0) : '—'}</strong></div><div><span>生成 HTTP 输入</span><strong>{finished ? run.generatedCases ?? 0 : '—'}</strong></div></div>
    {finished && <div className="run-flow-finish" data-outcome={run.status}><div><strong>{run.status === 'failed' ? '发现需要诊断的接口结果' : '测试已完成'}</strong><p>完整统计、失败证据和 AI 分析在测试报告中查看。</p></div><Link className="btn-primary" to={`/reports/${run.runId}`}>查看测试报告 →</Link></div>}
    {['error', 'cancelled'].includes(run.status) && <div className="run-flow-error" role="alert"><strong>{run.status === 'cancelled' ? '测试任务已取消' : '测试执行异常'}</strong><p>{run.statusMessage || '任务未产生可判定的报告。'} 请核对文档地址、环境连通性与请求超时；详细技术日志由服务器保留供管理员排查。</p></div>}
  </section>
}
