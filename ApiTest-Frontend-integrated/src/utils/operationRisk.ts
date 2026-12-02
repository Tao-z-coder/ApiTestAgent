export function operationRisk(method: string, path: string): string | null {
  if (/(?:^|\/)(?:env|heapdump|loggers|configprops|autoconfig|dump|beans|mappings|trace|metrics|health|info|auditevents|error|actuator)(?:\.[^/]+)?(?:\/|$)/i.test(path)) return '运维接口'
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) return '可能修改数据'
  return null
}
