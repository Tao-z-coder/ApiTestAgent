import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { commerce, formatMoney, isDemoCaseSaved, regression } from './commerceScenario'
import { PreviewNotice, SmartBreadcrumb, SmartPageHeading } from './shared'

type RunState = 'ready' | 'running' | 'done'

export default function SmartExecutionPage() {
  const [state, setState] = useState<RunState>('ready')
  const timer = useRef<number | null>(null)
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
  const saved = isDemoCaseSaved()
  const start = () => {
    if (state === 'running') return
    setState('running')
    timer.current = window.setTimeout(() => setState('done'), 1200)
  }

  if (!saved) return <div className="page-wrap smart-root"><SmartBreadcrumb items={[{ label: '执行中心', to: '/runs' }, { label: '购物流程回归' }]} /><SmartPageHeading eyebrow="REGRESSION / UI SOURCE" title="先保存生成的购物测试" description="购物车与订单测试通过生成期验证后，保存到用例库即可创建回归任务。" /><div className="card-saas smart-case-unsaved"><strong>回归任务尚未就绪</strong><p>请先确认并保存 2 条 API 用例。</p><Link className="btn-primary" to="/tasks/shopping-ui-to-api?view=results">查看并保存生成结果 →</Link></div></div>

  return <div className="page-wrap smart-root"><SmartBreadcrumb items={[{ label: '执行中心', to: '/runs' }, { label: '购物流程回归' }]} /><SmartPageHeading eyebrow="RUN / SHOPPING REGRESSION" title="购物车与订单 · 回归执行" description="重新运行已保存的两条 API 测试；订单仍为待支付，流程不包含支付。" action={<Link className="btn-secondary" to="/cases">查看来源用例</Link>} /><PreviewNotice>当前未连接在线执行，以下展示同一购物过程的回归记录。</PreviewNotice><div className="smart-execution-grid"><section className="card-saas smart-section"><div className="smart-section-heading"><div><p className="panel-eyebrow">RUN SETTINGS</p><h2>回归任务</h2></div><span className="smart-type-badge">UI 来源 API 回归</span></div><dl className="smart-detail-list"><div><dt>测试范围</dt><dd>购物车用例 + 订单结果用例 · 4 项业务检查</dd></div><div><dt>顾客会话</dt><dd>{commerce.actor}</dd></div><div><dt>商品与数量</dt><dd>{commerce.product.name} · {commerce.product.id} × {commerce.quantityAfter}</dd></div><div><dt>预期应付</dt><dd>{formatMoney(commerce.subtotalCents)} · 无优惠与运费</dd></div><div><dt>模型调用</dt><dd>无；直接重新执行已保存的测试定义。</dd></div></dl><div className="smart-execution-cta"><button type="button" className="btn-primary" disabled={state === 'running'} aria-busy={state === 'running'} onClick={start}>{state === 'running' ? '正在读取结果…' : state === 'done' ? '重新查看回归过程' : '查看回归执行过程'}</button>{state === 'ready' && <span>按购物车、订单的顺序查看执行与判定。</span>}</div></section><section className="card-saas smart-section"><div className="smart-section-heading"><div><p className="panel-eyebrow">RUN PROGRESS</p><h2>执行与结果</h2></div><span className="status-chip" data-tone={state === 'done' ? 'warning' : state === 'running' ? 'info' : 'neutral'}>{state === 'ready' ? '待开始' : state === 'running' ? '读取中' : '1 通过 · 1 待核查'}</span></div><ol className="smart-run-steps"><li data-state={state === 'ready' ? 'waiting' : 'done'}><span>01</span><div><strong>准备顾客会话与空购物车</strong><small>{commerce.accountRef} · 商品 {commerce.product.id}</small></div><em>{state === 'ready' ? '等待' : '完成'}</em></li><li data-state={state === 'ready' ? 'waiting' : 'done'}><span>02</span><div><strong>购物车商品、数量与小计</strong><small>{state === 'done' ? `${commerce.product.name} × ${commerce.quantityAfter} · ${formatMoney(commerce.subtotalCents)}` : '加购并读取购物车'}</small></div><em>{state === 'done' ? '通过' : state === 'running' ? '进行中' : '等待'}</em></li><li data-state={state === 'done' ? 'failed' : 'waiting'}><span>03</span><div><strong>订单商品、金额与创建后查询</strong><small>{state === 'done' ? `订单 ${commerce.orderId} · 实际 ${formatMoney(commerce.laterOrderAmountCents)}，预期 ${formatMoney(commerce.subtotalCents)}` : '提交订单，按本次订单 ID 查询'}</small></div><em>{state === 'done' ? '金额检查未通过' : '等待'}</em></li></ol>{state === 'done' ? <div className="smart-run-result" role="status"><strong>订单金额需核查；购物车用例通过</strong><p>{regression.summary} 订单状态为“{commerce.orderStatus}”。</p><Link className="btn-primary" to="/reports/shopping-regression">查看报告与证据 →</Link></div> : <div className="smart-context-empty"><strong>{state === 'running' ? '正在读取购物车与订单记录…' : '等待查看执行结果'}</strong><p>结果将分别展示购物车和订单用例，不把订单创建等同于支付完成。</p></div>}</section></div></div>
}
