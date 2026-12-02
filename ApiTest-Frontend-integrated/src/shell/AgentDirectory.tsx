import { Link } from 'react-router-dom'
import Icon from '../components/ui/Icon'
import { useProject } from '../components/ProjectContext'
import { agentRegistry, apiNavigation, resolveNavigation, safeAgentReturn } from './navigation'

export function rememberedAgentRoute() {
  try { return safeAgentReturn(sessionStorage.getItem('smart-test.api.last-route')) } catch { return '/agents/api' }
}

export function AgentCards({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  if (compact) return <div className="agent-switch-list">{agentRegistry.map(agent => <Link key={agent.id} className="agent-switch-option" to={agent.to} onClick={onNavigate}><Icon name={agent.icon} size={20} /><span>{agent.name}</span></Link>)}</div>
  return <div className="agent-grid">{agentRegistry.map(agent => <article key={agent.id} className="agent-card" data-available="true">
    <div className="agent-card-top"><span className="agent-card-icon"><Icon name={agent.icon} size={24} /></span><span className="status-chip" data-tone="success">已接入</span></div>
    <div><span className="agent-code">{agent.short}</span><h2>{agent.name}</h2><p>{agent.description}</p></div>
    <div className="agent-tags">{agent.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
    <Link to={agent.to} className="btn-primary agent-enter" onClick={onNavigate}>进入智能体 <span aria-hidden="true">→</span></Link>
  </article>)}</div>
}

export default function AgentDirectory() {
  const { currentProject } = useProject()
  const last = rememberedAgentRoute()
  const lastUrl = new URL(last, window.location.origin)
  const crumbs = resolveNavigation(lastUrl.pathname, lastUrl.search).breadcrumbs
  const lastTitle = crumbs[crumbs.length - 1]?.label
  return <div className="page-wrap tool-page">
    <div className="page-header"><div><p className="page-eyebrow">SPECIALIZED TESTING</p><h1 className="page-title mt-2">专业测试</h1><p className="page-subtitle">从左侧选择测试智能体，在智能测试工具内切换测试功能。</p></div><span className="directory-project"><Icon name="project" />{currentProject?.name || '可在顶部选择项目'}</span></div>
    <section aria-label="测试智能体"><AgentCards /></section>
    {last !== '/agents/api' && <div className="agent-resume"><span><Icon name="activity" /><span>继续上次的接口测试 <strong>{lastTitle}</strong></span></span><Link to={last} className="surface-link">恢复工作 →</Link></div>}
    <section className="agent-capabilities card-saas"><div><p className="page-eyebrow">API TESTING</p><h2>一个工作空间，贯穿接口测试全流程</h2><p>准备好项目后，可直接进入需要的工作环节。</p></div><div className="agent-capability-links">{apiNavigation.map(item => <Link key={item.id} to={item.to}><Icon name={item.icon} /><span>{item.label}</span><span aria-hidden="true">→</span></Link>)}</div></section>
  </div>
}
