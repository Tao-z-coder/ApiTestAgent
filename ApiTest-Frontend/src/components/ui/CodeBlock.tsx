import type { ReactNode } from 'react'
import { useToast } from './ToastProvider'

function highlight(code: string, language: string): ReactNode[] {
  const json = language === 'json' || (!language && /^[\s]*[\[{]/.test(code))
  const expression = json
    ? /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(\b(?:true|false|null)\b)|(-?\d+(?:\.\d+)?)/g
    : /(https?:\/\/[^\s'"`]+)|(--?[A-Za-z][\w-]*)|(\bcurl\b)/g
  const output: ReactNode[] = []
  let start = 0
  for (const match of code.matchAll(expression)) {
    const position = match.index ?? 0
    if (position > start) output.push(code.slice(start, position))
    const kind = json ? match[1] ? 'key' : match[2] ? 'string' : match[3] ? 'literal' : 'number'
      : match[1] ? 'url' : match[2] ? 'flag' : 'command'
    output.push(<span key={position} className={`syntax-${kind}`}>{match[0]}</span>)
    start = position + match[0].length
  }
  if (start < code.length) output.push(code.slice(start))
  return output
}

export default function CodeBlock({ code, language = '' }: { code: string; language?: string }) {
  const toast = useToast()
  const normalized = language.toLowerCase().replace(/^language-/, '')
  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(code)
      else { const input = document.createElement('textarea'); input.value = code; document.body.appendChild(input); input.select(); document.execCommand('copy'); input.remove() }
      toast.show('代码已复制', 'success')
    } catch { toast.show('复制失败，请手动选择文本', 'error') }
  }
  return <div className="code-block"><div className="code-block-head"><span>{normalized || 'CODE'}</span><button type="button" className="surface-link" onClick={() => void copy()}>复制代码</button></div><pre><code>{highlight(code, normalized)}</code></pre></div>
}
