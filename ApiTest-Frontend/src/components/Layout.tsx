import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import Icon from './ui/Icon'
import { useProject } from './ProjectContext'

function routeTitle(path: string, search: string) {
  const view = new URLSearchParams(search).get('view')
  if (path === '/') return '工作台'
  if (path.startsWith('/projects/')) return `项目空间 / ${{ overview: '项目概览', apis: '接口资产', environment: '测试环境', ui: 'UI 测试资源', tasks: '项目任务' }[view as 'overview' | 'apis' | 'environment' | 'ui' | 'tasks'] || '项目概览'}`
  if (path === '/projects') return '系统空间'
  if (path === '/tasks') return view === 'runs' ? '执行中心' : '测试计划'
  if (path === '/tasks/new') return '创建测试计划'
  if (path === '/tasks/shopping-ui-to-api') return `测试任务 / ${view === 'results' ? '生成结果' : view === 'technical' ? '技术详情' : '生成进度'}`
  if (path.startsWith('/tasks/')) return `测试任务 / ${view === 'definition' ? '测试定义' : '执行监控'}`
  if (path.includes('/documents/') && path.endsWith('/compare')) return '文档版本对比'
  if (path.startsWith('/documents/')) return '接口详情'
  if (path === '/documents') return '接口文档'
  if (path === '/environments') return '测试环境'
  if (path === '/plans') return '测试计划'
  if (path === '/plans/ui-to-api/new') return '测试计划 / 从 UI 测试生成'
  if (path.startsWith('/smart')) return '测试计划'
  if (path === '/cases') return '用例库'
  if (path.startsWith('/cases/')) return '用例库 / 用例详情'
  if (path.startsWith('/plans/')) return path.endsWith('/edit') ? '编辑测试计划' : '新建测试计划'
  if (path.includes('/failures/')) return '失败用例详情'
  if (path.startsWith('/report/')) return '测试报告'
  if (path === '/reports/shopping-regression') return '测试报告 / UI 来源回归'
  if (path.startsWith('/reports/')) return '测试报告 / 结果诊断'
  if (path === '/reports') return '报告中心'
  if (path === '/reports/compare') return '历史报告对比'
  if (path === '/ai-analysis') return 'AI 缺陷分析'
  if (path.startsWith('/defects/')) return '缺陷详情'
  if (path === '/defects') return '缺陷管理'
  if (path === '/runs/shopping-regression') return '执行中心 / 回归任务'
  if (path.startsWith('/runs/')) return '执行详情'
  if (path === '/runs') return '执行中心'
  if (path.startsWith('/repos') || path.startsWith('/analysis')) return '功能未开放'
  return '页面不存在'
}

function activeModule(path: string, search: string) {
  if (path === '/') return 'overview'
  if (path.startsWith('/projects') || path.startsWith('/documents') || path.startsWith('/environments')) return 'projects'
  if (path.startsWith('/plans') || path === '/tasks/new') return 'plans'
  if (path.startsWith('/smart')) return 'plans'
  if (path.startsWith('/cases')) return 'cases'
  if (path === '/tasks') return new URLSearchParams(search).get('view') === 'runs' ? 'runs' : 'plans'
  if (path === '/tasks/shopping-ui-to-api') return 'runs'
  if (path.startsWith('/tasks/')) return ({ definition: 'plans', run: 'runs', results: 'reports', diagnosis: 'reports', regression: 'defects' } as Record<string, string>)[new URLSearchParams(search).get('view') || ''] || 'runs'
  if (path.startsWith('/runs')) return 'runs'
  if (path.startsWith('/reports') || path.startsWith('/report/')) return 'reports'
  if (path.startsWith('/defects')) return 'defects'
  if (path.startsWith('/ai-analysis')) return 'reports'
  return ''
}

const navGroups = [
  { label: '概览', items: [{ to: '/', label: '工作台', icon: 'overview', id: 'overview' }] },
  { label: '系统准备', items: [{ to: '/projects', label: '系统空间', icon: 'project', id: 'projects' }] },
  { label: '测试过程', items: [
    { to: '/plans', label: '测试计划', icon: 'task', id: 'plans' },
    { to: '/runs', label: '执行中心', icon: 'play', id: 'runs' },
  ] },
  { label: '结果分析', items: [
    { to: '/cases', label: '用例库', icon: 'document', id: 'cases' },
    { to: '/reports', label: '测试报告', icon: 'report', id: 'reports' },
    { to: '/defects', label: '缺陷管理', icon: 'defect', id: 'defects' },
  ] },
] as const

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { projects, projectId, setProjectId } = useProject()
  const currentModule = activeModule(location.pathname, location.search)
  const changeProject = (id: string) => {
    setProjectId(id)
    if (location.pathname.startsWith('/projects/')) { const view = new URLSearchParams(location.search).get('view'); navigate(id ? `/projects/${id}${view ? `?view=${view}` : ''}` : '/projects') }
    else if (location.pathname.startsWith('/tasks/') && location.pathname !== '/tasks/new') navigate('/runs')
    else if (location.pathname === '/tasks/new' || location.pathname.startsWith('/plans/')) navigate('/plans')
    else if (location.pathname.startsWith('/smart/')) navigate('/plans')
    else if (location.pathname.startsWith('/cases/')) navigate('/cases')
    else if (location.pathname.startsWith('/reports/') || location.pathname.startsWith('/defects/')) navigate(location.pathname.startsWith('/reports/') ? '/reports' : '/defects')
    else if (['/documents', '/environments', '/reports', '/defects', '/ai-analysis'].includes(location.pathname)) navigate(location.pathname)
    setMobileOpen(false)
  }
  const [mobileOpen, setMobileOpen] = useState(false)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const [collapsed, setCollapsed] = useState(() => {
    try { return window.localStorage.getItem('apitest.nav.collapsed') === '1' } catch { return false }
  })

  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)')
    const update = () => { setNarrow(media.matches); if (!media.matches) setMobileOpen(false) }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    document.title = `${routeTitle(location.pathname, location.search)} · 接口测试平台`
    setMobileOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    document.querySelector<HTMLElement>('.app-main')?.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    try { window.localStorage.setItem('apitest.nav.collapsed', collapsed ? '1' : '0') } catch { /* storage is optional */ }
  }, [collapsed])

  useEffect(() => {
    if (!mobileOpen) return
    const previous = document.activeElement as HTMLElement | null
    const header = document.querySelector<HTMLElement>('.app-topbar')
    const main = document.querySelector<HTMLElement>('.app-main')
    if (narrow) { if (header) header.inert = true; if (main) main.inert = true }
    document.querySelector<HTMLElement>('.sidebar-mobile-heading button')?.focus()
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileOpen(false) }
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('keydown', escape)
      if (header) header.inert = false
      if (main) main.inert = false
      previous?.focus()
    }
  }, [mobileOpen, narrow])

  return (
    <div className={`app-shell ${collapsed && !narrow ? 'is-nav-collapsed' : ''}`}>
      <a className="skip-link" href="#main-content">跳转到主要内容</a>
      <header className="app-topbar">
        <div className="topbar-brand">
          <button type="button" className="mobile-menu-button icon-button" aria-label="打开导航菜单" onClick={() => setMobileOpen(true)}><Icon name="menu" /></button>
          <Link to="/" className="brand-link" aria-label="接口测试平台首页">
            <span className="brand-mark" aria-hidden="true"><Icon name="activity" /></span>
            <span className="brand-wordmark"><strong>接口测试平台</strong><small>API TESTING</small></span>
          </Link>
        </div>
        <div className="topbar-context"><span className="context-divider" />{routeTitle(location.pathname, location.search)}</div>
        <div className="topbar-actions">
          <label className="sr-only" htmlFor="topbar-project">当前项目</label>
          <select id="topbar-project" className="topbar-project-select" aria-label="当前项目" value={projectId} onChange={(event) => changeProject(event.target.value)}><option value="">选择项目</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
          <Link className="topbar-new-plan btn-secondary" to="/plans/new"><Icon name="plus" />新建计划</Link>
        </div>
      </header>
      <div className="app-frame">
        {mobileOpen && <button type="button" tabIndex={-1} className="sidebar-scrim" aria-label="关闭导航菜单" onClick={() => setMobileOpen(false)} />}
        <aside className={`app-sidebar ${mobileOpen ? 'is-open' : ''} ${collapsed && !narrow ? 'is-collapsed' : ''}`} aria-label="主导航" aria-hidden={narrow && !mobileOpen ? true : undefined} onKeyDown={(event) => {
          if (!narrow || !mobileOpen || event.key !== 'Tab') return
          const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]'))
          if (!items.length) return
          if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus() }
          else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus() }
        }}>
          <div className="sidebar-mobile-heading"><span>导航</span><button type="button" aria-label="关闭导航菜单" onClick={() => setMobileOpen(false)}><Icon name="close" /></button></div>
          {!narrow && <button type="button" className="sidebar-collapse-control" aria-label={collapsed ? '展开主导航' : '折叠主导航'} title={collapsed ? '展开导航栏' : '收起导航栏'} onClick={() => setCollapsed((value) => !value)}><Icon name="panel" /></button>}
          {narrow && <div className="px-4 py-3 border-b border-slate-200"><label className="field-label" htmlFor="mobile-project">当前项目</label><select id="mobile-project" className="field-control" value={projectId} onChange={(event) => changeProject(event.target.value)}><option value="">选择项目</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></div>}
          <nav className="sidebar-nav" aria-label="主导航">
            {navGroups.map((group) => <div className="nav-group" key={group.label}><p className="nav-group-label">{group.label}</p><ul>{group.items.map((item) => { const active = currentModule === item.id; return <li key={item.id}><NavLink to={item.to} title={collapsed && !narrow ? item.label : undefined} aria-label={collapsed && !narrow ? item.label : undefined} tabIndex={narrow && !mobileOpen ? -1 : undefined} onClick={() => setMobileOpen(false)} aria-current={active ? 'page' : undefined} className={`nav-item ${active ? 'is-active' : ''}`}><span className="nav-symbol" aria-hidden="true"><Icon name={item.icon} /></span><span className="nav-label">{item.label}</span>{active && <span className="nav-active-mark" aria-hidden="true" />}</NavLink></li> })}</ul></div>)}
          </nav>
          <div className="sidebar-foot"><span className="sidebar-foot-mark" aria-hidden="true"><Icon name="activity" /></span><span>项目准备 · 测试执行<br /><strong>结果与证据相连</strong></span></div>
        </aside>
        <main id="main-content" tabIndex={-1} className="app-main">{children}</main>
      </div>
    </div>
  )
}
