import { Link } from 'react-router-dom'

export default function TestModeSelector() {
  return <section className="test-mode-section" aria-label="测试方式">
    <div className="test-mode-heading"><div><p className="page-eyebrow">TEST TYPE</p><h2>选择测试方式</h2></div></div>
    <div className="smart-plan-type-grid">
      <div className="smart-plan-type" data-active="true"><span className="smart-type-badge">当前方式</span><strong>基于接口文档测试</strong><p>从 OpenAPI 选择接口，生成常规与模糊测试输入并检查响应。</p><small>需要：接口文档、测试环境</small></div>
      <div className="smart-plan-type"><span className="smart-type-badge">从 UI 测试生成</span><strong>自动生成购物流程 API 测试</strong><p>沿商品浏览、加购和下单过程，检查购物车内容与订单金额。</p><small>需要：已适配应用、UI 操作序列或兼容录制</small><Link className="btn-secondary" to="/plans/ui-to-api/new">选择此方式 →</Link></div>
    </div>
    <details className="smart-mode-future"><summary>接口序列测试的后续规划</summary><p>底层引擎具备部分关联执行能力；平台尚缺逐步报告和安全复现，因此当前不开放独立序列编排。</p></details>
  </section>
}
