import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useProject } from '../../components/ProjectContext'
import { useToast } from '../../components/ui/ToastProvider'
import { commerce, formatMoney, saveDemoSession, uiActions } from './commerceScenario'
import { PreviewNotice, SmartBreadcrumb, SmartPageHeading } from './shared'

type InputKind = 'sequence' | 'recording' | 'unsupported'

export default function SmartWizard() {
  const navigate = useNavigate()
  const toast = useToast()
  const { projects } = useProject()
  const [params] = useSearchParams()
  const routeProjectId = params.get('projectId')
  const [step, setStep] = useState(0)
  const [name, setName] = useState('商品购买流程 · 生成 API 业务测试')
  const [projectId, setProjectId] = useState('shopping')
  const [application, setApplication] = useState<'shop' | 'unadapted'>('shop')
  const [environment, setEnvironment] = useState<'shop-test' | 'unavailable'>('shop-test')
  const [inputKind, setInputKind] = useState<InputKind>('sequence')
  const [error, setError] = useState('')
  const appliedProject = useRef<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const projectRef = useRef<HTMLSelectElement>(null)
  const appRef = useRef<HTMLSelectElement>(null)
  const envRef = useRef<HTMLSelectElement>(null)
  const unsupportedRef = useRef<HTMLInputElement>(null)
  const selectedProject = projects.find((project) => project.id === projectId)

  useEffect(() => {
    if (routeProjectId && appliedProject.current !== routeProjectId && projects.some((item) => item.id === routeProjectId)) {
      setProjectId(routeProjectId)
      appliedProject.current = routeProjectId
    }
  }, [routeProjectId, projects])

  const validateInput = () => {
    if (!name.trim()) return '请填写任务名称。'
    if (projectId !== 'shopping') return '当前项目尚未登记星选商城的 UI 测试适配配置。请选择购物流程项目，或先完成适配。'
    if (application === 'unadapted') return '新应用需要先配置启动、登录、会话和测试数据恢复方式。'
    if (environment === 'unavailable') return '此环境缺少商城应用适配与购物车数据恢复方式；请改选商城测试环境。'
    if (inputKind === 'unsupported') return '第三方脚本或单独 HAR 不能直接使用；请转换操作序列或提供完整兼容录制。'
    return ''
  }
  const next = () => {
    const message = validateInput()
    setError(message)
    if (message) {
      window.requestAnimationFrame(() => {
        if (!name.trim()) nameRef.current?.focus()
        else if (projectId !== 'shopping') projectRef.current?.focus()
        else if (application === 'unadapted') appRef.current?.focus()
        else if (environment === 'unavailable') envRef.current?.focus()
        else unsupportedRef.current?.focus()
      })
      return
    }
    setStep(1)
  }
  const start = () => {
    const message = validateInput()
    if (message) { setStep(0); setError(message); return }
    saveDemoSession({ name: name.trim(), inputKind: inputKind === 'recording' ? 'recording' : 'sequence', saved: false, completed: false })
    toast.show('已进入购物业务测试生成任务', 'info')
    navigate('/tasks/shopping-ui-to-api?view=progress')
  }

  return <div className="page-wrap smart-root smart-wizard smart-wizard-simple">
    <SmartBreadcrumb items={[{ label: '测试计划', to: '/plans' }, { label: '从 UI 测试生成 API 测试' }]} />
    <SmartPageHeading eyebrow="NEW TEST TASK / UI-TO-API" title="从 UI 测试生成 API 测试" description=" " action={<Link className="btn-secondary" to="/plans">返回测试计划</Link>} />
    {/* <PreviewNotice>在线执行暂未接入。以下购物记录不会向商城发送请求。</PreviewNotice> */}

    <div className="smart-simple-steps" aria-label="创建任务步骤"><span data-active={step === 0}><b>1</b>准备测试</span><span aria-hidden="true">→</span><span data-active={step === 1}><b>2</b>检查并启动</span></div>
    {step === 0 ? <div className="smart-simple-layout">
      <section className="card-saas smart-section" aria-labelledby="smart-prepare-title">
        <div className="smart-section-heading"><div><p className="panel-eyebrow">PREPARE</p><h2 id="smart-prepare-title">选择应用与已有 UI 测试</h2></div><span className="smart-mini-label">同一顾客 · 同一商品 · 同一次下单</span></div>
        <div className="smart-simple-form">
          <label className="smart-field"><span>任务名称</span><input ref={nameRef} className="field-control" value={name} onChange={(event) => { setName(event.target.value); setError('') }} aria-invalid={Boolean(error && !name.trim())} aria-describedby={error && !name.trim() ? 'smart-name-error' : undefined} />{error && !name.trim() && <small id="smart-name-error" className="smart-field-error">{error}</small>}</label>
          <div className="smart-simple-two">
            <label className="smart-field"><span>所属项目</span><select ref={projectRef} className="field-control" value={projectId} onChange={(event) => { setProjectId(event.target.value); setError('') }} aria-invalid={projectId !== 'shopping'} aria-describedby={projectId !== 'shopping' ? 'smart-project-help' : undefined}><option value="shopping">{commerce.project}</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name} · 未登记适配配置</option>)}</select>{projectId !== 'shopping' && <small id="smart-project-help" className="smart-field-error">{selectedProject?.name || '当前项目'}尚未登记商城应用适配；请选择购物流程项目。</small>}</label>
            <label className="smart-field"><span>被测应用</span><select ref={appRef} className="field-control" value={application} onChange={(event) => { setApplication(event.target.value as 'shop' | 'unadapted'); setError('') }} aria-invalid={application === 'unadapted'} aria-describedby={application === 'unadapted' ? 'smart-adapter-help' : undefined}><option value="shop">{commerce.application} · 购物流程</option><option value="unadapted">其他应用 · 尚未适配</option></select>{application === 'unadapted' && <small id="smart-adapter-help" className="smart-field-error">需先准备启动、登录和数据恢复适配。</small>}</label>
          </div>
          <div className="smart-simple-two"><label className="smart-field"><span>测试环境</span><select ref={envRef} className="field-control" value={environment} onChange={(event) => { setEnvironment(event.target.value as "shop-test" | "unavailable"); setError("") }} aria-invalid={environment === "unavailable"} aria-describedby={environment === "unavailable" ? "shop-env-help" : undefined}><option value="shop-test">{commerce.environment}</option><option value="unavailable">其他环境 · 未配置购物数据恢复</option></select>{environment === "unavailable" && <small id="shop-env-help" className="smart-field-error">需要可重复的购物车和订单初始状态。</small>}<small>选择项目中可重置的测试环境。</small></label><div className="smart-readonly-field"><span>测试账号</span><strong>{commerce.actor}</strong><small>商品浏览、购物车、订单查询均使用同一会话。</small></div></div>
          <fieldset className="smart-input-choices"><legend>已有 UI 测试输入</legend><p className="smart-field-help">支持工具格式的操作序列，或包含操作和请求响应的完整兼容录制。</p><label data-active={inputKind === 'sequence'}><input type="radio" name="smart-input-kind" checked={inputKind === 'sequence'} onChange={() => { setInputKind('sequence'); setError('') }} /><span><strong>使用已有操作序列</strong><small>{commerce.uiInput} · {uiActions.length} 个页面操作</small></span></label><label data-active={inputKind === 'recording'}><input type="radio" name="smart-input-kind" checked={inputKind === 'recording'} onChange={() => { setInputKind('recording'); setError('') }} /><span><strong>使用兼容录制</strong><small>{commerce.recordingInput} · 包含页面变化及请求响应</small></span></label><label data-active={inputKind === 'unsupported'}><input ref={unsupportedRef} type="radio" name="smart-input-kind" checked={inputKind === 'unsupported'} onChange={() => { setInputKind('unsupported'); setError('') }} aria-invalid={inputKind === 'unsupported'} aria-describedby={inputKind === 'unsupported' ? 'smart-input-help' : undefined} /><span><strong>第三方脚本或单独 HAR</strong><small>当前不能直接使用；选择后查看需要补齐的条件</small></span></label>{inputKind === 'unsupported' && <p id="smart-input-help" className="smart-field-error">请先转换为工具格式操作序列，或提供完整兼容录制目录。</p>}</fieldset>
          {error && <p className="smart-form-error" role="alert">{error}</p>}
          <div className="smart-wizard-actions"><Link className="btn-secondary" to="/plans">取消</Link><button type="button" className="btn-primary" onClick={next}>检查运行条件 →</button></div>
        </div>
      </section>
      <aside className="card-saas smart-section smart-prepare-aside"><p className="panel-eyebrow">SHOPPING JOURNEY</p><h2>本次 UI 测试包含什么？</h2><ol className="shop-journey-list">{uiActions.map((action, index) => <li key={action.id}><span>{String(index + 1).padStart(2, '0')}</span>{action.title}</li>)}</ol><div className="shop-outcome-summary"><strong>预计测试成果</strong><p>购物车商品、数量与小计；订单商品、应付金额和创建后的查询结果。订单状态为“待支付”，本流程不包含付款。</p></div></aside>
    </div> : <section className="card-saas smart-section smart-launch-review" aria-labelledby="smart-review-title">
      <p className="panel-eyebrow">READY TO START</p><h2 id="smart-review-title">输入条件已核对</h2><p>系统将按同一顾客的购物顺序整理六条 API 请求，生成购物车与订单业务检查，并筛选可复用测试。</p>
      <div className="smart-ready-list"><div><span>项目和应用</span><strong>{commerce.project} · {commerce.application}</strong><span className="smart-status" data-verdict="validated">条件已核对</span></div><div><span>UI 测试输入</span><strong>{inputKind === 'sequence' ? commerce.uiInput : commerce.recordingInput}</strong><span className="smart-status" data-verdict="validated">6 个业务操作</span></div><div><span>环境与账号</span><strong>{commerce.environment} · {commerce.accountRef}</strong><span className="smart-status" data-verdict="validated">同一会话</span></div></div>
      <div className="shop-review-amount"><span>商品</span><strong>{commerce.product.name}</strong><span>单价</span><strong>{formatMoney(commerce.product.unitPriceCents)}</strong><span>数量</span><strong>{commerce.quantityAdded}</strong><span>预期小计</span><strong>{formatMoney(commerce.subtotalCents)}</strong></div>
      <details className="smart-advanced-settings"><summary>高级设置与执行边界</summary><dl><div><dt>数据恢复</dt><dd>购物车初始为空；每项检查前恢复环境</dd></div><div><dt>生成与验证</dt><dd>根据 UI 和 API 记录提出检查，再筛选可执行结果</dd></div><div><dt>业务终点</dt><dd>订单创建并可查询；状态待支付，无支付操作</dd></div></dl><p>在线录制、模型推断与真实执行仍需服务端能力接入。</p></details>
      <div className="smart-wizard-actions"><button type="button" className="btn-secondary" onClick={() => setStep(0)}>返回修改输入</button><button type="button" className="btn-primary" onClick={start}>查看生成流程</button></div>
    </section>}
  </div>
}
