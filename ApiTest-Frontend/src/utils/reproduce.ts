export function extractReproduceCommand(message?: string | null) {
  if (!message) return undefined
  const match = message.match(/reproduce with:\s*([\s\S]*)/i)
  if (!match) return undefined
  const block = match[1].replace(/`/g, '').replace(/\\\r?\n/g, ' ').trim()
  const curlLines = block.split(/\r?\n/).map((line) => line.trim()).filter((line) => /^curl\s+/i.test(line))
  if (curlLines.length) return curlLines.join('\n')
  const raw = block.replace(/\s+/g, ' ')
  const curl = raw.toLowerCase().indexOf('curl ')
  return curl >= 0 ? raw.slice(curl).replace(/\s+st replay\s+\S+[\s\S]*$/i, '').trim() : undefined
}

export function isMultiRequestCommand(command?: string | null) {
  return Boolean(command && (command.match(/(?:^|\s)curl\s+/gi) || []).length > 1)
}

export function stripReproduceSection(message?: string | null) {
  return message?.replace(/\s*Reproduce with:\s*[\s\S]*$/i, '').trim() || ''
}

/** Parse the subset of curl syntax emitted in JUnit messages emitted by the test engine. */
export function parseCurlCommand(command: string) {
  if (isMultiRequestCommand(command)) throw new Error('多步请求暂不支持一键复现，请逐步核对原始请求链。')
  const tokens = command.match(/'[^']*'|"[^"]*"|\S+/g) ?? []
  const clean = (value: string) =>
    (value.startsWith("'") && value.endsWith("'")) || (value.startsWith('"') && value.endsWith('"'))
      ? value.slice(1, -1) : value
  const args = tokens.map(clean)
  if (!args.length || args[0].toLowerCase() !== 'curl') throw new Error('仅支持 curl 命令')
  let method = 'GET'
  let url = ''
  const headers: Record<string, string> = {}
  let body: string | undefined
  for (let i = 1; i < args.length; i += 1) {
    const part = args[i]
    if ((part === '-X' || part === '--request') && i + 1 < args.length) { method = args[++i].toUpperCase(); continue }
    if (part.startsWith('-X') && part.length > 2) { method = part.slice(2).toUpperCase(); continue }
    if ((part === '-H' || part === '--header') && i + 1 < args.length) {
      const line = args[++i]
      const colon = line.indexOf(':')
      if (colon > 0) headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
      continue
    }
    if (['-d', '--data', '--data-raw', '--data-binary'].includes(part) && i + 1 < args.length) {
      body = args[++i]
      if (method === 'GET') method = 'POST'
      continue
    }
    if (!part.startsWith('-') && /^https?:\/\//i.test(part)) url = part
  }
  if (!url) throw new Error('未解析到请求 URL')
  return { method, url, headers, body }
}
