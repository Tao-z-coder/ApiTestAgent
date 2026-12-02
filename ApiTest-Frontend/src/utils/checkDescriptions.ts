/** Chinese UI copy for the failure codes documented by the installed test engine. */
const descriptions: Record<string, { name: string; detail: string }> = {
  ST101: { name: '服务端异常', detail: '请求得到 5xx 响应；接口通常应正常处理或用 4xx 拒绝。' },
  ST102: { name: '未声明请求类型引发服务端异常', detail: '使用文档未声明的 Content-Type 请求时返回 5xx，而声明的类型可成功。' },
  ST103: { name: '未文档化状态码', detail: '接口返回的 HTTP 状态码没有出现在该接口的响应文档中。' },
  ST104: { name: '缺少响应类型', detail: '文档声明了响应媒体类型，但响应缺少 Content-Type。' },
  ST105: { name: '响应类型未声明', detail: '响应 Content-Type 与文档声明的媒体类型都不匹配。' },
  ST106: { name: '媒体类型格式错误', detail: '响应或文档中的媒体类型不是有效的 type/subtype 格式。' },
  ST107: { name: '缺少必需响应头', detail: '响应缺少接口文档为该状态码声明的必需 Header。' },
  ST108: { name: '响应不符合 Schema', detail: '响应体或响应头的值未通过文档中的 Schema 校验。' },
  ST109: { name: '响应 JSON 无法解析', detail: '响应声明为 JSON，但响应体不是有效 JSON，或为空。' },
  ST110: { name: '响应内容无法解析', detail: '对应 Content-Type 的解析器无法读取响应内容。' },
  ST111: { name: '响应鉴别字段不匹配', detail: '响应中的 discriminator 值未匹配文档声明的映射。' },
  ST112: { name: '响应时间超限', detail: '响应头返回时间超过当前测试配置的上限。' },
  ST113: { name: 'GraphQL 字段执行错误', detail: 'GraphQL errors 中出现服务端字段执行错误。' },
  ST114: { name: 'GraphQL 非空字段为空', detail: 'Schema 标为非空的字段返回了 null。' },
  ST115: { name: 'GraphQL 响应结构错误', detail: 'GraphQL 响应不是 JSON 对象。' },
  ST116: { name: 'GraphQL 数据与查询不符', detail: '返回 data 缺少查询字段或字段值类型与 Schema 不符。' },
  ST117: { name: 'gRPC 响应无法解码', detail: '响应或状态详情无法按声明的消息类型解码。' },
  ST118: { name: 'gRPC 响应含未声明字段', detail: '响应包含服务端反射描述中未声明的字段。' },
  ST119: { name: 'gRPC 请求无法解码', detail: '请求符合描述文件，但服务端在处理函数执行前无法解码。' },
  ST201: { name: '非法请求被接受', detail: '违反 Schema 约束的请求被接口接受。' },
  ST202: { name: '合法请求被拒绝', detail: '符合 Schema 的请求被接口拒绝。' },
  ST203: { name: '缺少必需请求头仍被接受', detail: '移除文档要求的请求头后，接口仍接受请求。' },
  ST204: { name: '未声明方法响应异常', detail: '未在文档声明的 HTTP 方法未正确返回 405，或 405 响应缺少 Allow 头。' },
  ST205: { name: 'Allow 方法与文档不一致', detail: 'OPTIONS 响应的 Allow 方法列表与接口文档不一致。' },
  ST206: { name: '有效 GraphQL 查询被拒绝', detail: '符合 GraphQL Schema 的查询被服务端拒绝。' },
  ST301: { name: '删除后仍可读取资源', detail: '成功 DELETE 后，原资源仍能通过查询接口读取。' },
  ST302: { name: '创建后无法读取资源', detail: '成功 POST 创建资源后，后续查询却返回 404。' },
  ST401: { name: '未鉴权请求被接受', detail: '接口要求鉴权，但缺失或无效凭据的请求仍被接受。' },
  ST402: { name: '越权读取其他用户资源', detail: '一个用户读取到按权限不应访问的另一用户资源。' },
  ST901: { name: '自定义规则校验失败', detail: '响应未满足项目自定义的校验规则；具体条件请看原始证据。' },
}

export function checkInfo(code: string) {
  return descriptions[code] || { name: '未收录的校验类型', detail: '当前界面尚无该编号的中文解释，请查看失败用例的原始校验消息。' }
}

export function checkCodes(message?: string | null) {
  return [...new Set(message?.match(/ST\d{3}/g) || [])]
}
