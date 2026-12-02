import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/ui/Icon'
import ApiModuleNavigation from './ApiModuleNavigation'
import { agentRegistry } from './navigation'

type Props = {
  expanded: boolean
  selected: boolean
  activeAgentId?: string
  activeModuleId?: string
  onToggle: () => void
}

export default function ProfessionalNavigation({ expanded, selected, activeAgentId, activeModuleId = '', onToggle }: Props) {
  const [apiOpen, setApiOpen] = useState(() => activeAgentId === 'api')

  useEffect(() => {
    if (activeAgentId === 'api') setApiOpen(true)
  }, [activeAgentId, activeModuleId])

  return <li className="professional-navigation">
    <button type="button" className={`nav-item professional-toggle ${selected ? 'is-active' : ''}`} title="专业测试" aria-label="专业测试" aria-current={selected && !activeAgentId ? 'page' : undefined} aria-expanded={expanded} aria-controls="professional-agent-navigation" onClick={onToggle}>
      <span className="nav-symbol"><Icon name="flask" /></span>
      <span className="nav-label">专业测试</span>
      <span className="professional-disclosure" aria-hidden="true"><Icon name="chevron-down" size={14} /></span>
      {selected && <span className="nav-active-mark" />}
    </button>
    <ul id="professional-agent-navigation" className="professional-agent-navigation" aria-label="专业测试智能体" hidden={!expanded}>
      {agentRegistry.map(agent => <li key={agent.id} className={agent.id === 'api' ? 'api-agent-entry' : undefined}>{agent.available
        ? <>
            {agent.id === 'api'
              ? <button type="button" className={`professional-agent-item ${activeAgentId === agent.id ? 'is-current' : ''}`} aria-label={agent.name} title={agent.name} aria-current={activeAgentId === agent.id ? 'true' : undefined} aria-expanded={apiOpen} aria-controls="api-function-navigation" onClick={() => setApiOpen(value => !value)}>
                  <Icon name={agent.icon} size={16} /><span className="professional-agent-name">{agent.name}</span>
                </button>
              : <Link className={`professional-agent-item ${activeAgentId === agent.id ? 'is-current' : ''}`} to={agent.to} aria-label={agent.name} title={agent.name}>
                  <Icon name={agent.icon} size={16} /><span className="professional-agent-name">{agent.name}</span>
                </Link>}
            {agent.id === 'api' && <ApiModuleNavigation activeId={activeAgentId === 'api' ? activeModuleId : ''} expanded={expanded && apiOpen} />}
          </>
        : <button type="button" className="professional-agent-item" disabled title={agent.name}>
            <Icon name={agent.icon} size={16} /><span className="professional-agent-name">{agent.name}</span>
          </button>
      }</li>)}
    </ul>
  </li>
}
