import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import CodeBlock from '../../components/ui/CodeBlock'
import { actionGroups, apiCalls, candidates, commerce, demoTask, evidenceCards, formatMoney, generatedCases, pytestPreview, readDemoSession, smartStages, uiActions, type ApiCall, type CandidateVerdict, type SmartStage } from './commerceScenario'
import { PreviewNotice, SmartBreadcrumb, SmartStatus } from './shared'
import { SmartTaskProgress, SmartTaskResults } from './SmartTaskOverview'

function Method({ call }: { call: ApiCall }) {
  return <span className="method-badge" data-method={call.method}>{call.method}</span>
}

function ShoppingTrace() {
  const [params] = useSearchParams()
  const initialApi = apiCalls.find((call) => call.id === params.get('api')) || apiCalls[2]
  const [apiId, setApiId] = useState(initialApi.id)
  const [actionId, setActionId] = useState(initialApi.actionId)
  useEffect(() => {
    const call = apiCalls.find((item) => item.id === params.get('api'))
    if (call) { setApiId(call.id); setActionId(call.actionId) }
  }, [params.get('api')])
  const call = apiCalls.find((item) => item.id === apiId) || apiCalls[2]
  const action = uiActionsById(actionId)
  const following = apiCalls[apiCalls.findIndex((item) => item.id === call.id) + 1]
  const selectAction = (id: string) => {
    const selected = uiActionsById(id)
    setActionId(id)
    if (selected.apiIds[0]) setApiId(selected.apiIds[0])
  }
  const selectCall = (selected: ApiCall) => { setApiId(selected.id); setActionId(selected.actionId) }
  return <div className="smart-stage-body"><div className="smart-stage-intro"><div><p className="panel-eyebrow">UI → API / SHOPPING JOURNEY</p><h2>购物操作与接口调用如何对应？</h2><p>选择左侧购物步骤，中间会突出对应接口；选择接口可查看商品、购物车或订单字段的来源与去向。</p></div><span className="smart-mini-label">6 个 UI 操作 · 6 条 API 请求 · 同一顾客</span></div>
    <div className="shop-trace-grid"><section className="card-saas smart-panel"><div className="smart-panel-head"><span>顾客的 UI 操作</span><small>{commerce.accountRef}</small></div><div className="shop-trace-actions">{actionGroups.map((group) => <div className="shop-trace-group" key={group.id}><strong>{group.title}</strong><small>{group.intent}</small>{uiActions.filter((item) => item.groupId === group.id).map((item) => <button type="button" key={item.id} data-active={actionId === item.id} aria-pressed={actionId === item.id} onClick={() => selectAction(item.id)}><span>{item.time}</span><b>{item.title}</b></button>)}</div>)}</div></section>
      <section className="card-saas smart-panel shop-chain-panel"><div className="smart-panel-head"><span>自动关联的 API 调用链</span><small>按请求发生顺序</small></div><ol className="shop-api-chain">{apiCalls.map((item, index) => <li key={item.id}><button type="button" data-active={apiId === item.id} aria-pressed={apiId === item.id} onClick={() => selectCall(item)}><span className="shop-chain-index">{String(index + 1).padStart(2, '0')}</span><span className="shop-chain-main"><span><Method call={item} /><code>{item.path}</code></span><small>{item.role}</small></span><span className="shop-chain-link" aria-hidden="true">→</span></button></li>)}</ol></section>
      <section className="card-saas smart-panel shop-trace-detail"><div className="smart-panel-head"><span>请求与数据详情</span><small>{call.time}</small></div><div className="shop-trace-detail-body"><div className="smart-call-title"><Method call={call} /><code>{call.path}</code></div><p className="shop-detail-role">{call.role} · HTTP {call.status}</p><p>{call.note}</p><div className="shop-detail-keys"><strong>本次使用的数据</strong>{call.consumes.length ? <ul>{call.consumes.map((item) => <li key={item}>{item}</li>)}</ul> : <p>这是本次购物的起始读取。</p>}</div><div className="shop-detail-keys"><strong>提供给后续的数据</strong><ul>{call.produces.map((item) => <li key={item}>{item}</li>)}</ul></div>{following && <div className="shop-next-call"><span>后续请求</span><button type="button" onClick={() => selectCall(following)}>{following.method} {following.path} →</button></div>}<details className="smart-technical-details"><summary>查看请求和响应字段</summary><div><strong>请求</strong><CodeBlock code={call.request} language={call.request.startsWith('{') ? 'json' : 'plain'} /><strong>响应</strong><CodeBlock code={call.response} language="json" /></div></details></div></section></div>
    <div className="shop-data-flow card-saas"><div><small>商品 ID</small><strong>{commerce.product.id}</strong><span>列表 → 详情 → 加购</span></div><b aria-hidden="true">→</b><div><small>购物车</small><strong>{commerce.cartId}</strong><span>{commerce.quantityAfter} 件 · {formatMoney(commerce.subtotalCents)}</span></div><b aria-hidden="true">→</b><div><small>订单 ID</small><strong>{commerce.orderId}</strong><span>创建响应 → 订单查询</span></div></div>
    <details className="card-saas shop-evidence-details"><summary>查看系统整理的跨请求依据</summary><div>{evidenceCards.map((card) => <article key={card.id}><small>{card.id}</small><h3>{card.title}</h3><p>{card.intent}</p><p><strong>重新执行需要：</strong>{card.execution}</p><span>来源：{card.references.join(' · ')}</span></article>)}</div></details>
    <p className="smart-panel-note">当前选择：{action.title}。{action.detail}</p>
  </div>
}

function uiActionsById(id: string) {
  return uiActions.find((item) => item.id === id) || uiActions[2]
}

const statusFilterOptions: Array<{ value: 'all' | CandidateVerdict; label: string }> = [
  { value: 'all', label: '全部检查建议' }, { value: 'validated', label: '验证通过' }, { value: 'refuted', label: '检查不成立' }, { value: 'not-evaluable', label: '无法完成检查' }, { value: 'non-constructible', label: '缺少执行条件' }, { value: 'timeout', label: '执行超时' },
]

function ShoppingCandidates() {
  const [selectedId, setSelectedId] = useState(candidates[0].id)
  const [filter, setFilter] = useState<'all' | CandidateVerdict>('all')
  const visible = filter === 'all' ? candidates : candidates.filter((item) => item.verdict === filter)
  const candidate = candidates.find((item) => item.id === selectedId) || candidates[0]
  return <div className="smart-stage-body"><div className="smart-stage-intro"><div><p className="panel-eyebrow">BUSINESS ASSERTIONS</p><h2>系统提出了哪些检查目标？</h2><p>检查目标是从 UI 操作和接口结果提出的业务预期，例如购物车数量应为 2。此时仍是建议，执行验证通过后才进入用例。</p></div><span className="smart-mini-label">8 项建议 · 4 项通过 · 2 条用例</span></div><div className="smart-candidate-layout"><section className="card-saas smart-panel"><div className="smart-panel-head"><span>检查建议</span><small>选择查看依据</small></div><div className="smart-candidate-filter"><label htmlFor="shop-candidate-filter">按结果筛选</label><select id="shop-candidate-filter" className="field-control" value={filter} onChange={(event) => { const value = event.target.value as 'all' | CandidateVerdict; setFilter(value); setSelectedId((value === 'all' ? candidates : candidates.filter((item) => item.verdict === value))[0].id) }}>{statusFilterOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div><div className="smart-candidate-list">{visible.map((item) => <button type="button" key={item.id} data-active={selectedId === item.id} aria-pressed={selectedId === item.id} onClick={() => setSelectedId(item.id)}><span><small>{item.id} · {item.caseId === 'cart' ? '购物车' : item.caseId === 'order' ? '订单' : '未保留'}</small><strong>{item.title}</strong></span><SmartStatus verdict={item.verdict} /></button>)}</div></section><section className="card-saas smart-panel smart-candidate-detail"><div className="smart-panel-head"><span>{candidate.id} · 业务检查详情</span><SmartStatus verdict={candidate.verdict} /></div><div className="smart-candidate-purpose"><small>检查目标</small><h3>{candidate.title}</h3><p>{candidate.reason}</p></div><div className="smart-formula"><span>可计算的检查表达式</span><code>{candidate.predicate}</code></div><div className="shop-candidate-facts"><div><strong>为什么提出？</strong><p>{candidate.evidence}</p></div><div><strong>执行前需要什么？</strong><p>{candidate.prerequisites}</p></div></div><details className="smart-technical-details shop-binding-details"><summary>查看字段绑定与原始关系类型</summary><p>{candidate.relation}</p><ul>{candidate.binding.map((item) => <li key={item}><code>{item}</code></li>)}</ul><p>{candidate.revision}</p></details></section></div></div>
}

const validationPhases = [
  { title: '测试生成', description: '根据 UI 和请求形成候选业务检查' },
  { title: '执行条件检查', description: '核对会话、请求和动态值来源' },
  { title: 'API 执行验证', description: '重新运行并取得业务观测' },
  { title: '结果筛选', description: '只保留通过验证与复测的测试' },
]

function validationPhaseState(verdict: CandidateVerdict, index: number) {
  if (verdict === 'non-constructible') return index < 1 ? 'done' : index === 1 ? 'blocked' : 'waiting'
  if (verdict === 'timeout') return index < 2 ? 'done' : index === 2 ? 'blocked' : 'waiting'
  return 'done'
}

function ShoppingValidation() {
  const [selectedId, setSelectedId] = useState(candidates[0].id)
  const [phase, setPhase] = useState(3)
  const candidate = candidates.find((item) => item.id === selectedId) || candidates[0]
  return <div className="smart-stage-body"><div className="smart-stage-intro"><div><p className="panel-eyebrow">VALIDATION</p><h2>检查目标为什么被保留或排除？</h2><p>系统先核对执行条件，再重新调用 API 求值。错误预期、缺少条件、无法求值和超时分别记录；被推翻的建议不能直接认定为缺陷。</p></div><span className="smart-mini-label">8 项建议 → 4 项通过 → 2 条用例</span></div><div className="smart-validation-summary">{[['生成建议', 8], ['可安排执行', 7], ['验证通过', 4], ['最终用例', 2]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="smart-validation-layout"><section className="card-saas smart-panel"><div className="smart-panel-head"><span>选择一项检查</span><small>每项保留独立结论</small></div><div className="smart-candidate-list">{candidates.map((item) => <button type="button" key={item.id} data-active={selectedId === item.id} aria-pressed={selectedId === item.id} onClick={() => { setSelectedId(item.id); setPhase(item.verdict === 'non-constructible' ? 1 : item.verdict === 'timeout' ? 2 : 3) }}><span><small>{item.id}</small><strong>{item.title}</strong></span><SmartStatus verdict={item.verdict} /></button>)}</div></section><div className="smart-validation-main"><section className="card-saas smart-panel"><div className="smart-panel-head"><span>处理进度</span><SmartStatus verdict={candidate.verdict} /></div><div className="smart-validation-flow">{validationPhases.map((item, index) => <button type="button" key={item.title} data-active={phase === index} data-state={validationPhaseState(candidate.verdict, index)} onClick={() => setPhase(index)} aria-pressed={phase === index}><span className="smart-flow-index">0{index + 1}</span><strong>{item.title}</strong><small>{item.description}</small><em>{validationPhaseState(candidate.verdict, index) === "done" ? "已检查" : validationPhaseState(candidate.verdict, index) === "blocked" ? "停止 / 异常" : "未执行"}</em></button>)}</div></section><section className="card-saas smart-panel smart-validation-detail"><div className="smart-panel-head"><span>{validationPhases[phase].title} · {candidate.id}</span><small>记录详情</small></div><p>{validationPhases[phase].description}</p><div className="smart-verdict-observation"><strong>{candidate.title}</strong><span>{candidate.reason}</span></div>{candidate.verdict === 'validated' && <div className="shop-validated-note">{candidate.id === 'C-04' ? `订单创建与查询金额均为 ${formatMoney(commerce.subtotalCents)}，状态 ${commerce.orderStatus}。` : candidate.reason}</div>}<details className="smart-technical-details"><summary>查看执行反馈与字段关系</summary><p>{candidate.revision}</p><p><code>{candidate.predicate}</code></p><ul>{candidate.binding.map((item) => <li key={item}>{item}</li>)}</ul></details></section></div></div></div>
}

function ShoppingDelivery() {
  return <div className="smart-stage-body"><div className="smart-stage-intro"><div><p className="panel-eyebrow">GENERATED CASES</p><h2>通过验证后保留了哪些测试？</h2><p>购物车与订单各形成一条可重复运行的 API 测试；订单仍为待支付，不包含支付验证。</p></div><span className="smart-mini-label">2 条用例 · 4 项业务检查</span></div><div className="shop-delivery-grid">{generatedCases.map((item) => <section className="card-saas smart-section" key={item.id}><div className="smart-section-heading"><div><p className="panel-eyebrow">{item.id === 'cart' ? 'CART CASE' : 'ORDER CASE'}</p><h3>{item.title}</h3></div><span className="smart-status" data-verdict="validated">验证通过</span></div><p>{item.summary}</p><ol className="shop-delivery-steps">{item.callIds.map((id, index) => { const call = apiCalls.find((entry) => entry.id === id)!; return <li key={id}><span>{String(index + 1).padStart(2, '0')}</span><Method call={call} /><code>{call.path}</code></li> })}</ol><Link className="btn-secondary" to={item.route}>查看用例详情 →</Link></section>)}</div><details className="card-saas shop-code-preview"><summary>查看订单测试代码预览</summary><div><CodeBlock code={pytestPreview} language="python" /><p>可运行导出仍需配套 Testimony 运行时、源记录与应用配置。</p></div></details></div>
}

export default function SmartWorkspace() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const session = readDemoSession()
  const requestedView = params.get('view') === 'results' || params.get('view') === 'technical' ? params.get('view') : 'progress'
  const [ready, setReady] = useState(() => readDemoSession()?.completed !== false)
  const onComplete = useCallback(() => setReady(true), [])
  const view = ready ? requestedView : 'progress'
  const requestedPanel = params.get('panel')
  const panel: SmartStage = requestedPanel === 'recording' ? 'evidence' : smartStages.some((item) => item.id === requestedPanel) ? requestedPanel as SmartStage : 'evidence'
  useEffect(() => { if (!ready && requestedView !== 'progress') navigate('/tasks/shopping-ui-to-api?view=progress', { replace: true }) }, [navigate, ready, requestedView])
  useEffect(() => { document.querySelector<HTMLElement>('.app-main')?.scrollTo(0, 0) }, [view, panel])
  return <div className="page-wrap smart-root smart-workspace smart-simple-workspace"><SmartBreadcrumb items={[{ label: '执行中心', to: '/runs' }, { label: session?.name || demoTask.name }]} /><div className="smart-workspace-masthead"><div><p className="page-eyebrow">TEST TASK / UI-TO-API</p><h1>{session?.name || demoTask.name}</h1><p>{commerce.project} · {commerce.application} · {commerce.accountRef}</p></div><Link className="btn-secondary" to="/plans/ui-to-api/new">重新准备输入</Link></div><PreviewNotice>任务进度和检查结果来自同一条购物记录；在线执行与用例持久化尚未接入。</PreviewNotice><nav className="smart-task-tabs" aria-label="任务详情"><Link to="/tasks/shopping-ui-to-api?view=progress" data-active={view === 'progress'} aria-current={view === 'progress' ? 'page' : undefined}>生成进度</Link>{ready ? <Link to="/tasks/shopping-ui-to-api?view=results" data-active={view === 'results'} aria-current={view === 'results' ? 'page' : undefined}>生成结果</Link> : <span aria-disabled="true" title="处理完成后可查看">生成结果</span>}{ready ? <Link to="/tasks/shopping-ui-to-api?view=technical&panel=evidence" data-active={view === 'technical'} aria-current={view === 'technical' ? 'page' : undefined}>技术详情 <small>按需查看</small></Link> : <span aria-disabled="true" title="处理完成后可查看">技术详情</span>}</nav>{view === 'progress' ? <SmartTaskProgress onComplete={onComplete} /> : view === 'results' ? <SmartTaskResults /> : <div className="smart-technical-workspace"><div className="smart-technical-intro"><div><p className="panel-eyebrow">TRACE AND VALIDATION</p><h2>购物流程的技术详情</h2><p>“操作与接口”解释页面动作如何触发请求；“检查目标”是待验证的业务预期；“验证与筛选”记录能否执行、是否成立及为何保留。</p></div><Link className="btn-secondary" to="/tasks/shopping-ui-to-api?view=results">返回生成结果</Link></div><nav className="smart-technical-tabs" aria-label="技术详情分类">{smartStages.map((item) => <Link key={item.id} to={`/tasks/shopping-ui-to-api?view=technical&panel=${item.id}`} data-active={panel === item.id} aria-current={panel === item.id ? 'page' : undefined}>{item.label}</Link>)}</nav><div key={panel}>{panel === 'evidence' ? <ShoppingTrace /> : panel === 'candidates' ? <ShoppingCandidates /> : panel === 'validation' ? <ShoppingValidation /> : <ShoppingDelivery />}</div></div>}<div className="smart-workspace-tail"><span>UI 输入：{session?.inputKind === 'recording' ? commerce.recordingInput : commerce.uiInput}</span><Link to="/plans">返回测试计划</Link></div></div>
}
