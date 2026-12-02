import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../../components/ui/ToastProvider'
import { apiCalls, candidates, commerce, demoTask, formatMoney, generatedCases, isDemoCaseSaved, markGenerationComplete, readDemoSession, saveDemoCase } from './commerceScenario'

const phases = [
  { title: '读取 UI 操作与接口请求', detail: '整理商品浏览、加购和下单六步操作及其请求响应。' },
  { title: '生成购物车与订单检查', detail: '关联商品 ID、购物车内容和本次订单 ID，提出业务检查。' },
  { title: '检查可执行条件', detail: '确认会话、购物车初始状态、请求顺序和动态值来源。' },
  { title: '运行验证并筛选用例', detail: '验证购物车和订单结果，保留可再次执行的测试。' },
]

export function SmartTaskProgress({ onComplete }: { onComplete?: () => void }) {
  const [completed, setCompleted] = useState(() => readDemoSession()?.completed !== false ? phases.length : 0)
  useEffect(() => {
    if (readDemoSession()?.completed !== false) return
    const delays = [600, 1300, 2050, 2800]
    const timers = delays.map((delay, index) => window.setTimeout(() => {
      setCompleted(index + 1)
      if (index === delays.length - 1) { markGenerationComplete(); onComplete?.() }
    }, delay))
    return () => timers.forEach(window.clearTimeout)
  }, [onComplete])
  return <div className="smart-simple-task-view">
    <div className="smart-simple-task-lead"><div><p className="panel-eyebrow">AUTOMATIC PROCESSING</p><h2>{completed === phases.length ? '生成完成，购物车与订单测试可用' : '正在处理购物 UI 测试'}</h2><p>商品、购物车和订单始终来自同一顾客的购物过程。系统自动关联请求、生成检查并筛选结果。</p></div><span className="status-chip" data-tone={completed === phases.length ? 'success' : 'info'}>{completed === phases.length ? '已完成' : '处理中'}</span></div>
    <ol className="smart-system-phases" aria-label="生成进度">{phases.map((phase, index) => <li key={phase.title} data-state={index < completed ? 'done' : index === completed ? 'current' : 'waiting'}><span className="smart-system-index">{index < completed ? '✓' : `0${index + 1}`}</span><div><strong>{phase.title}</strong><p>{phase.detail}</p></div><em>{index < completed ? '已完成' : index === completed ? '处理中' : '等待中'}</em></li>)}</ol>
    <div className="smart-progress-foot" role="status" aria-live="polite">{completed === phases.length ? <><div><strong>2 条 API 测试通过验证与复测</strong><p>包含 4 项业务检查；其他建议的原因可在结果页查看。</p></div><Link className="btn-primary" to="/tasks/shopping-ui-to-api?view=results">查看生成结果 →</Link></> : <><div><strong>正在处理第 {completed + 1} / {phases.length} 项</strong><p>任务阶段和结果可在同一工作台继续查看。</p></div><span className="smart-progress-spinner" aria-hidden="true" /></>}</div>
    <details className="smart-progress-technical"><summary>查看系统如何关联 UI 与 API</summary><p>操作记录、商品 ID、购物车内容、订单 ID 和验证依据保留在技术详情中。</p><Link className="surface-link" to="/tasks/shopping-ui-to-api?view=technical&panel=evidence">打开请求链 →</Link></details>
  </div>
}

const discardedLabels: Record<string, string> = {
  refuted: '检查不成立', 'not-evaluable': '无法完成检查', 'non-constructible': '缺少执行条件', timeout: '执行超时',
}

export function SmartTaskResults() {
  const toast = useToast()
  const [saved, setSaved] = useState(isDemoCaseSaved)
  const session = readDemoSession()
  const save = () => {
    saveDemoCase()
    setSaved(true)
    toast.show('2 条购物 API 测试已加入用例库', 'success')
  }
  return <div className="smart-simple-task-view smart-results-view">
    <div className="smart-results-summary"><div><p className="panel-eyebrow">GENERATED RESULT</p><h2>已生成 2 条可用于回归的 API 测试</h2><p>覆盖加入购物车与提交订单，检查商品、数量、金额及订单创建后的查询结果。后续回归中的订单金额差异已列为待复核线索。</p></div><span className="smart-result-count" aria-label="两条可用测试">2<span>条可用测试</span></span></div>
    <div className="shop-flow-summary" aria-label="本次购物过程"><div><small>商品</small><strong>{commerce.product.name}</strong><span>{formatMoney(commerce.product.unitPriceCents)} · 库存 {commerce.product.stock}</span></div><span aria-hidden="true">→</span><div><small>购物车</small><strong>{commerce.quantityAfter} 件</strong><span>小计 {formatMoney(commerce.subtotalCents)}</span></div><span aria-hidden="true">→</span><div><small>订单</small><strong>{commerce.orderId}</strong><span>应付 {formatMoney(commerce.subtotalCents)} · {commerce.orderStatus}</span></div></div>
    <div className="shop-result-cases">{generatedCases.map((item) => <section className="card-saas smart-result-case" key={item.id} aria-labelledby={`shop-case-${item.id}`}><div className="smart-result-case-head"><div><span className="smart-type-badge">{item.id === 'cart' ? '购物车检查' : '订单结果检查'}</span><h3 id={`shop-case-${item.id}`}>{item.title}</h3></div><span className="smart-status" data-verdict="validated">验证与复测通过</span></div><p className="smart-result-description">{item.summary}</p><ul className="shop-check-list">{item.checks.map((check) => <li key={check}>{check}</li>)}</ul><div className="smart-result-apis"><span>关联接口</span>{item.callIds.map((id) => { const call = apiCalls.find((entry) => entry.id === id)!; return <span key={id}><b className="method-badge" data-method={call.method}>{call.method}</b><code>{call.path}</code></span> })}</div>{saved && <Link className="surface-link" to={item.route}>查看用例步骤与断言 →</Link>}</section>)}</div>
    <div className="shop-result-actions card-saas"><div><strong>{saved ? '2 条用例已加入用例库' : '确认检查内容后保存用例'}</strong><p>只有通过执行验证和复测的业务检查可以进入用例库。</p></div>{saved ? <Link className="btn-primary" to="/cases">查看用例库 →</Link> : <button type="button" className="btn-primary" onClick={save}>保存 2 条用例到用例库</button>}</div>
    <div className="smart-result-secondary"><section className="card-saas smart-section"><p className="panel-eyebrow">WHY IT HELPS</p><h3>后续回归的业务异常线索</h3><p>后续回归中，订单接口返回 201/200，商品与数量仍正确，但读回金额为 {formatMoney(commerce.laterOrderAmountCents)}，与 {formatMoney(commerce.subtotalCents)} 不一致。金额业务检查会给出异常线索；需排除计价、环境和绑定问题并复现后，才能确认为缺陷。本流程没有支付动作。</p><p>UI 测试继续覆盖页面交互；生成的 API 测试补充服务端业务结果检查。</p><Link className="surface-link" to="/reports/shopping-regression?view=evidence">查看订单金额差异与请求证据 →</Link></section><section className="card-saas smart-section"><p className="panel-eyebrow">SOURCE AND REVIEW</p><h3>来源与未采用的建议</h3><p>输入：{session?.inputKind === 'recording' ? commerce.recordingInput : demoTask.input}。系统关联了 6 个 UI 操作和 6 条 API 请求。</p><details className="smart-discarded-details"><summary>为什么另外 4 项检查没有保存？</summary><ul>{candidates.filter((candidate) => candidate.verdict !== 'validated').map((candidate) => <li key={candidate.id}><strong>{candidate.title}</strong><span>{discardedLabels[candidate.verdict]} · {candidate.reason}</span></li>)}</ul><p>下单后状态为“待支付”；未观察到支付、库存扣减或优惠券使用，不能替这些行为推断结果。</p></details><Link className="surface-link" to="/tasks/shopping-ui-to-api?view=technical&panel=evidence">查看 UI 操作与 API 请求链 →</Link></section></div>
  </div>
}
