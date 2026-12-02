import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { verdictLabels, type CandidateVerdict } from './commerceScenario'

export function PreviewNotice({ children }: { children?: ReactNode }) {
  return <div className="smart-preview-notice" role="note"><strong>场景预览</strong><span>{children || '在线执行尚未接入。'}</span></div>
}

export function SmartStatus({ verdict }: { verdict: CandidateVerdict }) {
  return <span className="smart-status" data-verdict={verdict}>{verdictLabels[verdict]}</span>
}

export function SmartPageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-header smart-page-header"><div><p className="page-eyebrow">{eyebrow}</p><h1 className="page-title mt-2">{title}</h1><p className="page-subtitle">{description}</p></div>{action}</div>
}

export function SmartBreadcrumb({ items }: { items: Array<{ label: string; to?: string }> }) {
  return <nav className="smart-breadcrumb" aria-label="面包屑"><ol>{items.map((item, index) => <li key={`${item.label}-${index}`}>{item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}</li>)}</ol></nav>
}
