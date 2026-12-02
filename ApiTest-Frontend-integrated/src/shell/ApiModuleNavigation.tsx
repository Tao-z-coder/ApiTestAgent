import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/ui/Icon'
import { apiNavigation } from './navigation'

const groups = [...new Set(apiNavigation.map(item => item.group || '功能'))]

export default function ApiModuleNavigation({ activeId, expanded }: { activeId: string; expanded: boolean }) {
  const navigation = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!expanded) return
    navigation.current?.querySelector<HTMLAnchorElement>('a[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeId, expanded])

  return <nav ref={navigation} id="api-function-navigation" className="agent-module-navigation api-function-navigation" aria-label="接口测试功能" hidden={!expanded}>
    {groups.map(group => <div className="agent-module-group" key={group} role="group" aria-label={group}>
      <p className="agent-module-group-label">{group}</p>
      <ul>{apiNavigation.filter(item => (item.group || '功能') === group).map(item => <li key={item.id}>
        <Link to={item.to} className={`agent-module-item ${activeId === item.id ? 'is-active' : ''}`} aria-label={item.label} title={item.label} aria-current={activeId === item.id ? 'page' : undefined}>
          <Icon name={item.icon} size={15} /><span>{item.label}</span>
        </Link>
      </li>)}</ul>
    </div>)}
  </nav>
}
