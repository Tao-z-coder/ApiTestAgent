import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Icon from './ui/Icon'
import AppDialog from './ui/AppDialog'
import { useProject } from './ProjectContext'
import { globalNavigation, projectSwitchTarget, resolveNavigation } from '../shell/navigation'
import { AgentCards, rememberedAgentRoute } from '../shell/AgentDirectory'
import ProfessionalNavigation from '../shell/ProfessionalNavigation'
import '../shell/shell.css'

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { projects, projectId, setProjectId, loading, error } = useProject()
  const navigation = resolveNavigation(location.pathname, location.search)
  const isAgent = navigation.scope === 'api'
  const onAgentPage = isAgent || Boolean(navigation.agentId)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [professionalOpen, setProfessionalOpen] = useState(() => location.pathname === '/professional' || onAgentPage)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('smart-test.nav.collapsed') === '1' } catch { return false }
  })
  const sidebar = useRef<HTMLElement>(null)
  const main = useRef<HTMLElement>(null)
  const contentColumn = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLElement>(null)
  const closeMobile = useRef<HTMLButtonElement>(null)
  const activeGlobalId = onAgentPage ? 'professional' : navigation.activeId
  const onProfessionalPage = location.pathname === '/professional'
  const changeProject = (id: string) => {
    setProjectId(id)
    try {
      const last = new URL(rememberedAgentRoute(), window.location.origin)
      const next = projectSwitchTarget(last.pathname, last.search, id)
      if (next) sessionStorage.setItem('smart-test.api.last-route', next)
    } catch { /* optional storage */ }
    const target = projectSwitchTarget(location.pathname, location.search, id)
    if (target) navigate(target)
    setMobileOpen(false)
  }
  const projectSelect = (id: string) => <><label className="sr-only" htmlFor={id}>当前项目</label><select id={id} className={id === 'topbar-project' ? 'topbar-project-select' : 'field-control'} aria-label="当前项目" value={projectId} disabled={loading || Boolean(error)} onChange={event => changeProject(event.target.value)}><option value="">{loading ? '正在加载项目…' : error ? '项目加载失败' : '选择项目'}</option>{projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select></>

  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)')
    const update = () => { setNarrow(media.matches); if (!media.matches) setMobileOpen(false) }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (onProfessionalPage || onAgentPage) setProfessionalOpen(true)
  }, [onProfessionalPage, onAgentPage])
  useEffect(() => {
    const title = resolveNavigation(location.pathname, location.search).breadcrumbs.map(item => item.label).join(' / ')
    document.title = `${title} · 智能测试工具`
    setMobileOpen(false)
    setSwitcherOpen(false)
    if (resolveNavigation(location.pathname, location.search).scope === 'api') {
      try { sessionStorage.setItem('smart-test.api.last-route', `${location.pathname}${location.search}${location.hash}`) } catch { /* optional storage */ }
    }
  }, [location.pathname, location.search, location.hash])
  useEffect(() => {
    main.current?.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [location.pathname])
  useEffect(() => {
    try { localStorage.setItem('smart-test.nav.collapsed', collapsed ? '1' : '0') } catch { /* optional storage */ }
  }, [collapsed])
  useEffect(() => { if (sidebar.current) sidebar.current.inert = narrow && !mobileOpen }, [narrow, mobileOpen])
  useEffect(() => {
    if (!mobileOpen || !narrow) return
    const previous = document.activeElement as HTMLElement | null
    const top = header.current
    const content = contentColumn.current
    if (top) top.inert = true
    if (content) content.inert = true
    closeMobile.current?.focus()
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileOpen(false) }
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('keydown', escape)
      if (top) top.inert = false
      if (content) content.inert = false
      if (previous?.isConnected) previous.focus()
    }
  }, [mobileOpen, narrow])

  return <div className={`app-shell unified-shell ${collapsed && !narrow ? 'is-nav-collapsed' : ''}`} data-navigation-context={navigation.scope}>
    <a className="skip-link" href="#main-content">跳转到主要内容</a>
    <header className="app-topbar" ref={header}>
      <div className="topbar-brand"><button type="button" className="mobile-menu-button icon-button" aria-label="打开导航菜单" aria-expanded={mobileOpen} aria-controls="application-sidebar" onClick={() => setMobileOpen(true)}><Icon name="menu" /></button><Link to="/" className="brand-link" aria-label="智能测试工具首页"><span className="brand-mark"><Icon name="layers" size={22} /></span><span className="brand-wordmark"><strong>智能测试工具</strong></span></Link></div>
      <nav className="topbar-context shell-breadcrumbs" aria-label="面包屑"><ol>{navigation.breadcrumbs.map((item,index) => <li key={`${index}-${item.label}`}>{item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}</li>)}</ol></nav>
      <div className="topbar-actions"><div className="header-project">{projectSelect('topbar-project')}</div><Link to={projectId ? `/projects/${projectId}` : '/projects'} className="header-project-manage icon-button" title="项目管理" aria-label="项目管理"><Icon name="project" /></Link><button type="button" className="agent-switch-button" aria-label="切换测试智能体" aria-haspopup="dialog" aria-expanded={switcherOpen} onClick={() => setSwitcherOpen(true)}><Icon name="ai" /><span>切换智能体</span><Icon name="chevron-down" size={13} /></button>{isAgent && <Link className="topbar-new-plan btn-primary" to="/plans/new" aria-label="新建计划" title="新建计划"><Icon name="plus" /><span>新建计划</span></Link>}</div>
    </header>
    <div className="app-frame">
      {mobileOpen && <button type="button" tabIndex={-1} className="sidebar-scrim" aria-label="关闭导航菜单" onClick={() => setMobileOpen(false)} />}
      <aside id="application-sidebar" ref={sidebar} className={`app-sidebar ${mobileOpen ? 'is-open' : ''} ${collapsed && !narrow ? 'is-collapsed' : ''}`} aria-label="智能测试工具主导航" aria-hidden={narrow && !mobileOpen ? true : undefined} onKeyDown={event => {
        if (!narrow || !mobileOpen || event.key !== 'Tab') return
        const elements = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], select:not(:disabled)'))
        if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements[elements.length - 1]?.focus() }
        else if (!event.shiftKey && document.activeElement === elements[elements.length - 1]) { event.preventDefault(); elements[0]?.focus() }
      }}>
        <div className="sidebar-mobile-heading"><span>智能测试工具</span><button ref={closeMobile} type="button" aria-label="关闭导航菜单" onClick={() => setMobileOpen(false)}><Icon name="close" /></button></div>
        {narrow && <div className="sidebar-mobile-project"><label className="field-label" htmlFor="mobile-project">当前项目</label>{projectSelect('mobile-project')}</div>}
        <nav className="sidebar-nav" aria-label="智能测试工具功能" onClick={event => { if (event.target instanceof Element && event.target.closest('a[href]')) setMobileOpen(false) }}><ul>{globalNavigation.map((item, index) => <Fragment key={item.id}>
          {item.group !== globalNavigation[index - 1]?.group && <li className="nav-group-label">{item.group}</li>}
          {item.id === 'professional'
            ? <ProfessionalNavigation expanded={professionalOpen && (!collapsed || narrow)} selected={activeGlobalId === item.id} activeAgentId={isAgent ? 'api' : navigation.agentId} activeModuleId={isAgent ? navigation.activeId : ''} onToggle={() => {
                if (collapsed && !narrow) setCollapsed(false)
                setProfessionalOpen(value => onProfessionalPage ? !value : true)
                if (!onProfessionalPage) navigate('/professional')
                setMobileOpen(false)
              }} />
            : <li><Link to={item.to} title={item.label} aria-label={item.label} aria-current={activeGlobalId === item.id ? 'page' : undefined} className={`nav-item ${activeGlobalId === item.id ? 'is-active' : ''}`}><span className="nav-symbol"><Icon name={item.icon} /></span><span className="nav-label">{item.label}</span>{activeGlobalId === item.id && <span className="nav-active-mark" />}</Link></li>}
        </Fragment>)}</ul></nav>
        {!narrow && <div className="sidebar-bottom"><button type="button" className="sidebar-collapse-control" aria-label={collapsed ? '展开主导航' : '折叠主导航'} aria-expanded={!collapsed} aria-controls="application-sidebar" title={collapsed ? '展开导航栏' : '收起导航栏'} onClick={() => setCollapsed(value => !value)}><Icon name="panel" /><span>{collapsed ? '展开导航栏' : '收起导航栏'}</span></button></div>}
      </aside>
      <div ref={contentColumn} className="app-content-column">
        <main id="main-content" ref={main} tabIndex={-1} className="app-main">{children}</main>
      </div>
    </div>
    {switcherOpen && <AppDialog title="切换测试智能体" description="选择专业测试能力。当前项目会在切换时保留。" wide onClose={() => setSwitcherOpen(false)}><AgentCards compact onNavigate={() => setSwitcherOpen(false)} /><div className="switcher-footer"><Link className="surface-link" to="/professional" onClick={() => setSwitcherOpen(false)}>查看全部专业测试 →</Link>{!isAgent && rememberedAgentRoute() !== '/agents/api' && <Link className="surface-link" to={rememberedAgentRoute()} onClick={() => setSwitcherOpen(false)}>继续上次的接口测试 →</Link>}</div></AppDialog>}
  </div>
}
