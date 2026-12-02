export type SmartStage = 'evidence' | 'candidates' | 'validation' | 'delivery'
export type CandidateVerdict = 'validated' | 'refuted' | 'not-evaluable' | 'non-constructible' | 'timeout'

export const smartStages: Array<{ id: SmartStage; label: string; helper: string }> = [
  { id: 'evidence', label: '操作与接口', helper: 'UI 操作、请求链与数据传递' },
  { id: 'candidates', label: '检查目标', helper: '系统提出的业务预期' },
  { id: 'validation', label: '验证与筛选', helper: '执行结果与保留原因' },
  { id: 'delivery', label: '用例内容', helper: '步骤与代码' },
]

const product = {
  id: 'P-2048',
  skuId: 'SKU-AUDIO-2048',
  name: '蓝牙降噪耳机',
  unitPriceCents: 29900,
  stock: 42,
}
const quantity = 2

export const commerce = {
  project: '星选商城 API 质量保障',
  application: '星选商城',
  environment: '商城测试环境',
  actor: '顾客 · 林悦（shopper_017）',
  accountRef: 'shopper_017',
  product,
  quantityBefore: 0,
  quantityAdded: quantity,
  quantityAfter: quantity,
  subtotalCents: product.unitPriceCents * quantity,
  cartId: 'CART-U017',
  cartItemId: 'CI-1008',
  orderId: 'ORD-20261112-0008',
  orderStatus: '待支付',
  laterOrderAmountCents: 56800,
  uiInput: 'shopping-checkout.ui.json',
  recordingInput: 'shopping-checkout.recording/',
}

export function formatMoney(cents: number) { return `¥${(cents / 100).toFixed(2)}` }

export const demoTask = {
  id: 'shopping-ui-to-api',
  name: '商品购买流程 · 生成 API 业务测试',
  project: commerce.project,
  application: commerce.application,
  environment: commerce.environment,
  input: commerce.uiInput,
  recordedAt: '2026-11-12 10:18',
  actor: commerce.actor,
}

export type DemoSession = { name: string; inputKind: 'sequence' | 'recording'; saved: boolean; completed: boolean }
const sessionKey = 'apitest.shoppingUiToApi'
export function saveDemoSession(session: DemoSession) {
  try { window.sessionStorage.setItem(sessionKey, JSON.stringify(session)) } catch { /* storage is optional */ }
}
export function readDemoSession(): DemoSession | null {
  try {
    const raw = window.sessionStorage.getItem(sessionKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<DemoSession>
    return typeof parsed.name === 'string' && (parsed.inputKind === 'sequence' || parsed.inputKind === 'recording')
      ? { name: parsed.name, inputKind: parsed.inputKind, saved: parsed.saved !== false, completed: parsed.completed !== false } : null
  } catch { return null }
}
export function isDemoCaseSaved() { return readDemoSession()?.saved !== false }
export function markGenerationComplete() {
  const session = readDemoSession()
  if (session) saveDemoSession({ ...session, completed: true })
}
export function saveDemoCase() {
  const session = readDemoSession() || { name: demoTask.name, inputKind: 'sequence' as const, saved: false, completed: true }
  saveDemoSession({ ...session, saved: true })
}

export type UiAction = {
  id: string
  groupId: string
  time: string
  title: string
  detail: string
  before: string
  after: string
  apiIds: string[]
}

export const uiActions: UiAction[] = [
  { id: 'a1', groupId: 'browse', time: '00:00.8', title: '浏览商品', detail: `在商品列表找到${product.name}`, before: '商城首页', after: '商品列表显示蓝牙降噪耳机', apiIds: ['api-products'] },
  { id: 'a2', groupId: 'browse', time: '00:03.2', title: '查看商品详情', detail: `选择 ${product.name}，价格 ${formatMoney(product.unitPriceCents)}，库存 ${product.stock}`, before: '商品列表', after: '商品详情显示价格和库存', apiIds: ['api-detail'] },
  { id: 'a3', groupId: 'cart', time: '00:06.4', title: '加入购物车', detail: `选择 ${quantity} 件 ${product.name}，点击加入购物车`, before: '商品详情 · 购物车为空', after: '提示已加入购物车', apiIds: ['api-add-cart'] },
  { id: 'a4', groupId: 'cart', time: '00:08.1', title: '查看购物车', detail: `核对 ${product.name} × ${quantity}，小计 ${formatMoney(product.unitPriceCents * quantity)}`, before: '商品详情', after: '购物车显示商品、数量和小计', apiIds: ['api-cart'] },
  { id: 'a5', groupId: 'order', time: '00:12.7', title: '提交订单', detail: `确认 ${quantity} 件商品，应付 ${formatMoney(product.unitPriceCents * quantity)}，点击提交订单`, before: '购物车待提交', after: '页面显示订单已创建', apiIds: ['api-create-order'] },
  { id: 'a6', groupId: 'order', time: '00:13.9', title: '查看订单结果', detail: '进入订单详情，查看商品、金额与待支付状态', before: '订单提交完成', after: '订单详情显示待支付', apiIds: ['api-order'] },
]

export const actionGroups = [
  { id: 'browse', title: '选定商品', intent: '确认购买对象、单价与库存', actionIds: ['a1', 'a2'], apiIds: ['api-products', 'api-detail'] },
  { id: 'cart', title: '加入购物车', intent: '把同一商品与数量放入购物车并读取结果', actionIds: ['a3', 'a4'], apiIds: ['api-add-cart', 'api-cart'] },
  { id: 'order', title: '提交并核对订单', intent: '把购物车内容形成订单并按本次 ID 查询', actionIds: ['a5', 'a6'], apiIds: ['api-create-order', 'api-order'] },
]

export type ApiCall = {
  id: string
  method: 'GET' | 'POST'
  path: string
  status: number
  time: string
  role: string
  actionId: string
  request: string
  response: string
  consumes: string[]
  produces: string[]
  note: string
}

const productPayload = { productId: product.id, skuId: product.skuId, name: product.name, unitPrice: product.unitPriceCents, stock: product.stock }
const cartItem = { cartItemId: commerce.cartItemId, productId: product.id, skuId: product.skuId, name: product.name, unitPrice: product.unitPriceCents, quantity, subtotal: commerce.subtotalCents }
const orderItem = { productId: product.id, skuId: product.skuId, name: product.name, unitPrice: product.unitPriceCents, quantity, subtotal: commerce.subtotalCents }
const json = (value: unknown) => JSON.stringify(value, null, 2)

export const apiCalls: ApiCall[] = [
  { id: 'api-products', method: 'GET', path: '/products', status: 200, time: '00:00.9', role: '商品列表', actionId: 'a1', request: 'GET /products', response: json({ products: [productPayload] }), consumes: [], produces: ['productId=P-2048'], note: '商品列表提供本次选择的 productId。' },
  { id: 'api-detail', method: 'GET', path: '/products/{productId}', status: 200, time: '00:03.3', role: '商品详情', actionId: 'a2', request: json({ productId: product.id }), response: json({ product: productPayload }), consumes: ['productId ← 商品列表'], produces: ['unitPrice=29900', 'stock=42'], note: '详情读取同一商品，单价以分计，后续购物车小计由此计算。' },
  { id: 'api-add-cart', method: 'POST', path: '/cart/items', status: 200, time: '00:06.5', role: '关键接口 · 加购', actionId: 'a3', request: json({ productId: product.id, quantity }), response: json({ cartId: commerce.cartId, cartItemId: commerce.cartItemId, productId: product.id, quantity }), consumes: ['productId ← 商品详情', 'quantity=2 ← UI 选择'], produces: [`cartId=${commerce.cartId}`, `cartItemId=${commerce.cartItemId}`], note: '加购请求使用用户选择的商品 ID 和数量；响应产生本次购物车条目。' },
  { id: 'api-cart', method: 'GET', path: '/cart', status: 200, time: '00:08.2', role: '后续观测 · 购物车', actionId: 'a4', request: 'GET /cart', response: json({ cartId: commerce.cartId, items: [cartItem], totalAmount: commerce.subtotalCents }), consumes: [`cartId=${commerce.cartId}`, 'productId=P-2048'], produces: ['quantity=2', 'subtotal=59800'], note: '同一账号的购物车读回商品、数量与小计，为订单请求提供输入。' },
  { id: 'api-create-order', method: 'POST', path: '/orders', status: 201, time: '00:12.8', role: '关键接口 · 创建订单', actionId: 'a5', request: json({ cartId: commerce.cartId, items: [{ productId: product.id, quantity }], expectedAmount: commerce.subtotalCents }), response: json({ orderId: commerce.orderId, items: [orderItem], totalAmount: commerce.subtotalCents, status: commerce.orderStatus }), consumes: [`cartId=${commerce.cartId} ← 购物车`, 'productId=P-2048, quantity=2 ← 购物车'], produces: [`orderId=${commerce.orderId}`], note: '订单请求沿用购物车的商品和数量；创建响应产生动态 orderId。' },
  { id: 'api-order', method: 'GET', path: '/orders/{orderId}', status: 200, time: '00:14.0', role: '后续观测 · 订单详情', actionId: 'a6', request: json({ orderId: commerce.orderId }), response: json({ orderId: commerce.orderId, items: [orderItem], totalAmount: commerce.subtotalCents, status: commerce.orderStatus }), consumes: [`orderId=${commerce.orderId} ← 创建订单响应`], produces: ['商品×2', 'totalAmount=59800', 'status=待支付'], note: '用本次创建响应的 orderId 查询同一订单；页面没有支付动作。' },
]

export const evidenceCards = [
  { id: 'EC-CART-01', title: '加购与购物车读取', intent: '加购后，商品应在购物车中，数量由 0+2 变为 2，小计为 29900×2 分。', execution: '同一顾客会话；先取得 productId，再 POST 加购并 GET 购物车。', references: ['a2', 'a3', 'a4', 'api-detail', 'api-add-cart', 'api-cart'] },
  { id: 'EC-ORDER-01', title: '购物车与订单持久化', intent: '订单商品、数量、金额应与本次购物车一致，创建后按 orderId 仍可读到，状态为待支付。', execution: '沿用本次 cartId 和商品数量；POST 创建后提取 orderId 并绑定 GET 路径。', references: ['a4', 'a5', 'a6', 'api-cart', 'api-create-order', 'api-order'] },
]

export type Candidate = {
  id: string
  title: string
  relation: string
  predicate: string
  binding: string[]
  evidence: string
  prerequisites: string
  verdict: CandidateVerdict
  reason: string
  revision: string
  caseId?: 'cart' | 'order'
}

export const candidates: Candidate[] = [
  { id: 'C-01', title: '加购商品出现在购物车', relation: '商品写入后可读', predicate: 'cart.items contains productId=P-2048', binding: ['productId ← GET /products/{productId}', 'actual ← GET /cart · items[].productId'], evidence: 'EC-CART-01：商品选择、加购请求与购物车读取。', prerequisites: '顾客会话、可重置的空购物车。', verdict: 'validated', reason: '购物车读回 P-2048，与选择的商品一致。', revision: '第 1 轮通过。', caseId: 'cart' },
  { id: 'C-02', title: '购物车数量和小计正确', relation: '数量变化与金额计算', predicate: 'quantity_after = 0 + 2; subtotal = 29900 × 2 = 59800', binding: ['quantity_before=0 ← 前置购物车', 'add_quantity=2 ← POST /cart/items', 'unitPrice=29900 ← GET /products/{productId}', 'actual ← GET /cart · quantity/subtotal'], evidence: 'EC-CART-01：详情价格、加购数量与购物车读取。', prerequisites: '本次未使用优惠券，购物车初始为空。', verdict: 'validated', reason: '购物车数量为 2，小计 ¥598.00。', revision: '第 1 轮通过。', caseId: 'cart' },
  { id: 'C-03', title: '订单商品和数量与购物车一致', relation: '购物车内容传递到订单', predicate: 'order.items[0].productId = cart.items[0].productId; quantity = 2', binding: ['cartId/items ← GET /cart', 'actual ← POST /orders 与 GET /orders/{orderId} · items'], evidence: 'EC-ORDER-01：购物车、创建订单请求与查单响应。', prerequisites: '购物车已有 P-2048 × 2。', verdict: 'validated', reason: '订单读回同一商品 P-2048，数量为 2。', revision: '第 1 轮通过。', caseId: 'order' },
  { id: 'C-04', title: '订单金额与创建结果一致', relation: '计价与订单持久化', predicate: 'order.totalAmount = 29900 × 2 = 59800; GET.totalAmount = POST.totalAmount', binding: ['unitPrice=29900 ← 商品详情', 'quantity=2 ← 购物车', `orderId ← POST /orders · response.orderId`, 'actual ← GET /orders/{orderId} · totalAmount/status'], evidence: 'EC-ORDER-01：价格、数量、订单创建与查询。', prerequisites: '无优惠券和运费；订单状态为待支付。', verdict: 'validated', reason: '创建与查询金额均为 ¥598.00，状态为待支付。', revision: '第 1 轮通过。', caseId: 'order' },
  { id: 'C-05', title: '下单后立即支付成功', relation: '支付状态变化', predicate: 'GET /orders/{orderId}.status = 已支付', binding: ['actual ← GET /orders/{orderId} · status'], evidence: '录制有下单操作，但没有支付操作或支付接口。', prerequisites: '需要独立的支付动作及记录。', verdict: 'refuted', reason: '订单实际为“待支付”；这条建议超出了本次 UI 测试范围，不属于支付缺陷。', revision: '第 1 轮反馈：未观察到支付行为。' },
  { id: 'C-06', title: '下单后库存立即扣减', relation: '库存前后变化', predicate: 'stock_after = 42 - 2', binding: ['stock_before=42 ← 商品详情', 'stock_after ← 缺少下单后的库存观测'], evidence: '只有下单前库存；订单尚未支付，未看到库存策略。', prerequisites: '需要明确库存扣减时机与下单后的读取。', verdict: 'not-evaluable', reason: '未取得适用的后续库存观测，无法判断谓词真假。', revision: '第 2 轮仍缺少库存策略与观测。' },
  { id: 'C-07', title: '优惠券金额抵扣', relation: '优惠金额计算', predicate: 'payable = subtotal - couponDiscount', binding: ['subtotal=59800 ← 购物车', 'couponDiscount ← 缺少输入来源'], evidence: '本次购物过程没有选择优惠券。', prerequisites: '需要优惠券输入和可确认的折扣数据。', verdict: 'non-constructible', reason: '优惠券折扣值没有来源，无法构造执行计划。', revision: '第 1 轮检查返回缺少优惠券证据。' },
  { id: 'C-08', title: '订单出现在历史订单列表', relation: '订单列表包含', predicate: 'created.orderId ∈ GET /orders.items.orderId', binding: ['created.orderId ← 创建响应', 'items ← 历史订单列表'], evidence: '订单详情可见，历史列表需另外读取。', prerequisites: '同一顾客会话中可查询历史订单。', verdict: 'timeout', reason: '历史订单列表查询超时，本次没有有效业务检查结果。', revision: '第 1 轮记录超时，等待环境排查。' },
]

export const verdictLabels: Record<CandidateVerdict, string> = {
  validated: '验证通过', refuted: '检查不成立', 'not-evaluable': '无法完成检查', 'non-constructible': '缺少执行条件', timeout: '执行超时',
}

export type GeneratedCase = {
  id: 'cart' | 'order'
  route: string
  title: string
  summary: string
  callIds: string[]
  candidateIds: string[]
  checks: string[]
}

export const generatedCases: GeneratedCase[] = [
  { id: 'cart', route: '/cases/shopping-cart', title: '加入购物车并核对商品与小计', summary: `加购 ${product.name} × ${quantity} 后，购物车应显示同一商品、数量 ${quantity} 和小计 ${formatMoney(commerce.subtotalCents)}。`, callIds: ['api-detail', 'api-add-cart', 'api-cart'], candidateIds: ['C-01', 'C-02'], checks: ['购物车包含 P-2048，数量由 0+2 变为 2', `商品小计 = ${formatMoney(product.unitPriceCents)} × ${quantity} = ${formatMoney(commerce.subtotalCents)}`] },
  { id: 'order', route: '/cases/shopping-order', title: '提交订单并核对商品、金额与状态', summary: `订单应包含 ${product.name} × ${quantity}，应付 ${formatMoney(commerce.subtotalCents)}；按本次订单 ID 查询仍一致，状态为待支付。`, callIds: apiCalls.map((call) => call.id), candidateIds: ['C-03', 'C-04'], checks: ['订单商品 P-2048 与购物车一致，数量为 2', `订单创建与查询金额均为 ${formatMoney(commerce.subtotalCents)}`, '订单状态为待支付，未发生支付'] },
]

export const pytestPreview = `# 代码结构预览；实际导出需配套运行时与源记录
def test_shopping_order(testimony_runtime, shopper_session):
    product = testimony_runtime.call("GET", "/products/P-2048", actor=shopper_session).json()
    testimony_runtime.call("POST", "/cart/items", actor=shopper_session,
        json={"productId": "P-2048", "quantity": 2})
    cart = testimony_runtime.call("GET", "/cart", actor=shopper_session).json()
    assert cart["items"][0]["subtotal"] == product["product"]["unitPrice"] * 2
    created = testimony_runtime.call("POST", "/orders", actor=shopper_session,
        json={"cartId": "CART-U017", "items": [{"productId": "P-2048", "quantity": 2}]}).json()
    order_id = created["orderId"]
    order = testimony_runtime.call("GET", f"/orders/{order_id}", actor=shopper_session).json()
    assert order["totalAmount"] == 59800
    assert order["status"] == "待支付"`

export const cartPytestPreview = `# 代码结构预览；实际导出需配套运行时与源记录
def test_cart_item_and_subtotal(testimony_runtime, shopper_session):
    product = testimony_runtime.call("GET", "/products/P-2048", actor=shopper_session).json()
    testimony_runtime.call("POST", "/cart/items", actor=shopper_session,
        json={"productId": "P-2048", "quantity": 2})
    cart = testimony_runtime.call("GET", "/cart", actor=shopper_session).json()
    assert cart["items"][0]["productId"] == "P-2048"
    assert cart["items"][0]["quantity"] == 2
    assert cart["items"][0]["subtotal"] == product["product"]["unitPrice"] * 2`

export const regression = {
  id: 'shopping-regression',
  caseId: 'order',
  expectedCents: commerce.subtotalCents,
  actualCents: commerce.laterOrderAmountCents,
  postStatus: 201,
  getStatus: 200,
  orderStatus: commerce.orderStatus,
  summary: `订单创建与查询接口返回 201/200，结构检查通过；同一订单 ${commerce.orderId} 的查询金额为 ${formatMoney(commerce.laterOrderAmountCents)}，与应付 ${formatMoney(commerce.subtotalCents)} 不一致。`,
}
