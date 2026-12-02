import { Routes, Route, Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import Layout from './components/Layout'
import { useProject } from './components/ProjectContext'
import Overview from './pages/Overview'
import AgentDirectory from './shell/AgentDirectory'
import AgentWorkspacePage from './shell/AgentWorkspacePage'
import { GlobalWorkbench, GlobalModulePage } from './shell/GlobalPages'
import './features/testimony/smart.css'

const PlanConfig = lazy(() => import('./pages/PlanConfig'))
const PlanWizard = lazy(() => import('./pages/PlanWizard'))
const ProjectList = lazy(() => import('./pages/ProjectList'))
const ProjectWorkspace = lazy(() => import('./pages/ProjectWorkspace'))
const PlanListPage = lazy(() => import('./pages/PlanListPage'))
const ExecutionCenter = lazy(() => import('./pages/ExecutionCenter'))
const ReportCenterPage = lazy(() => import('./pages/ReportCenterPage'))
const ReportDetailPage = lazy(() => import('./pages/ReportDetailPage'))
const DefectCenterPage = lazy(() => import('./pages/DefectCenterPage'))
const DefectDetailPage = lazy(() => import('./pages/DefectDetailPage'))
const CompareReportsPage = lazy(() => import('./pages/CompareReportsPage'))
const DocumentComparePage = lazy(() => import('./pages/DocumentComparePage'))
const TaskWorkspace = lazy(() => import('./pages/TaskWorkspace'))
const SmartWizard = lazy(() => import('./features/testimony/SmartWizard'))
const SmartWorkspace = lazy(() => import('./features/testimony/SmartWorkspace'))
const SmartCaseList = lazy(() => import('./features/testimony/SmartCasePages').then((module) => ({ default: module.SmartCaseList })))
const SmartCaseDetail = lazy(() => import('./features/testimony/SmartCasePages').then((module) => ({ default: module.SmartCaseDetail })))
const SmartExecutionPage = lazy(() => import('./features/testimony/SmartExecutionPage'))
const SmartReportPage = lazy(() => import('./features/testimony/SmartReportPage'))

function ProjectAssetRedirect({ view }: { view: 'apis' | 'environment' }) {
  const { projectId } = useProject()
  const { documentId } = useParams()
  const [params] = useSearchParams()
  const extra = documentId ? `&doc=${encodeURIComponent(documentId)}` : params.get('returnDraft') ? `&returnDraft=${encodeURIComponent(params.get('returnDraft')!)}` : ''
  return <Navigate replace to={projectId ? `/projects/${projectId}?view=${view}${extra}` : '/projects'} />
}

function TaskListRedirect() {
  const [params] = useSearchParams()
  return <Navigate replace to={params.get('view') === 'runs' ? '/runs' : '/plans'} />
}

function RunRedirect({ view, failure = false }: { view: string; failure?: boolean }) {
  const { runId, caseId } = useParams()
  return <Navigate replace to={runId ? view === 'run' ? `/tasks/${runId}?view=run` : `/reports/${runId}${failure && caseId ? `?case=${encodeURIComponent(caseId)}` : ''}` : '/runs'} />
}

function AiRedirect() {
  const [params] = useSearchParams()
  const runId = params.get('runId')
  const caseId = params.get('caseId')
  return <Navigate replace to={runId ? `/reports/${runId}${caseId ? `?case=${encodeURIComponent(caseId)}` : '?view=diagnosis'}` : '/reports?view=ai'} />
}

function SmartLegacyRedirect() {
  const [params] = useSearchParams()
  const stage = params.get('stage')
  if (stage === 'delivery') return <Navigate replace to="/tasks/shopping-ui-to-api?view=results" />
  const panel = stage === 'recording' ? 'evidence' : ['evidence', 'candidates', 'validation'].includes(stage || '') ? stage : 'evidence'
  const api = params.get('api')
  return <Navigate replace to={`/tasks/shopping-ui-to-api?view=technical&panel=${panel}${api ? `&api=${encodeURIComponent(api)}` : ''}`} />
}

function SmartNewRedirect() {
  const [params] = useSearchParams()
  const projectId = params.get('projectId')
  return <Navigate replace to={`/plans/ui-to-api/new${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`} />
}

function Unavailable({ missing = false }: { missing?: boolean }) {
  return <div className="page-wrap"><div className="card-saas panel-state !min-h-[300px]"><div><p className="page-eyebrow">{missing ? 'PAGE NOT FOUND' : 'NOT AVAILABLE'}</p><h1 className="page-title mt-2">{missing ? '页面不存在' : '此功能暂未开放'}</h1><p className="page-subtitle">{missing ? '请检查地址，或返回工作台继续操作。' : '请在项目空间准备接口，并在测试任务中执行与分析。'}</p><Link className="btn-primary mt-5" to="/agents/api">返回接口工作台</Link></div></div></div>
}

function App() {
  return (
    <Layout>
      <Suspense fallback={<div className="page-wrap"><div className="card-saas panel-state" role="status">正在加载页面…</div></div>}>
      <Routes>
        <Route path="/" element={<GlobalWorkbench />} />
        <Route path="/workspace" element={<Navigate replace to="/" />} />
        <Route path="/professional" element={<AgentDirectory />} />
        <Route path="/tool/management" element={<Navigate replace to="/tool/agents" />} />
        <Route path="/tool/:module" element={<GlobalModulePage />} />
        <Route path="/agents/api" element={<Overview />} />
        <Route path="/agents/:agentId" element={<AgentWorkspacePage />} />
        <Route path="/projects" element={<ProjectList />} />
        <Route path="/projects/:projectId" element={<ProjectWorkspace />} />
        <Route path="/documents" element={<ProjectAssetRedirect view="apis" />} />
        <Route path="/documents/:documentId" element={<ProjectAssetRedirect view="apis" />} />
        <Route path="/documents/:documentId/compare" element={<DocumentComparePage />} />
        <Route path="/environments" element={<ProjectAssetRedirect view="environment" />} />
        <Route path="/tasks" element={<TaskListRedirect />} />
        <Route path="/tasks/new" element={<PlanWizard />} />
        <Route path="/tasks/smart-demo" element={<Navigate replace to="/tasks/shopping-ui-to-api?view=results" />} />
        <Route path="/tasks/grid-ui-to-api" element={<Navigate replace to="/tasks/shopping-ui-to-api?view=results" />} />
        <Route path="/tasks/shopping-ui-to-api" element={<SmartWorkspace />} />
        <Route path="/tasks/:runId" element={<TaskWorkspace />} />
        <Route path="/plans" element={<PlanListPage />} />
        <Route path="/plans/new" element={<PlanWizard />} />
        <Route path="/plans/ui-to-api/new" element={<SmartWizard />} />
        <Route path="/plans/advanced/new" element={<PlanConfig />} />
        <Route path="/plans/:planId/edit" element={<PlanConfig />} />
        <Route path="/smart" element={<Navigate replace to="/plans" />} />
        <Route path="/smart/new" element={<SmartNewRedirect />} />
        <Route path="/smart/demo" element={<SmartLegacyRedirect />} />
        <Route path="/cases" element={<SmartCaseList />} />
        <Route path="/cases/smart-article-create" element={<Navigate replace to="/cases/shopping-order" />} />
        <Route path="/cases/grid-defect-order" element={<Navigate replace to="/cases/shopping-order" />} />
        <Route path="/cases/shopping-cart" element={<SmartCaseDetail />} />
        <Route path="/cases/shopping-order" element={<SmartCaseDetail />} />
        <Route path="/runs" element={<ExecutionCenter />} />
        <Route path="/runs/smart-regression-demo" element={<Navigate replace to="/runs/shopping-regression" />} />
        <Route path="/runs/grid-regression" element={<Navigate replace to="/runs/shopping-regression" />} />
        <Route path="/runs/shopping-regression" element={<SmartExecutionPage />} />
        <Route path="/runs/:runId" element={<RunRedirect view="run" />} />
        <Route path="/report/:runId" element={<RunRedirect view="results" />} />
        <Route path="/report/:runId/failures/:caseId" element={<RunRedirect view="diagnosis" failure />} />
        <Route path="/reports" element={<ReportCenterPage />} />
        <Route path="/reports/compare" element={<CompareReportsPage />} />
        <Route path="/reports/smart-regression-demo" element={<Navigate replace to="/reports/shopping-regression" />} />
        <Route path="/reports/grid-regression" element={<Navigate replace to="/reports/shopping-regression" />} />
        <Route path="/reports/shopping-regression" element={<SmartReportPage />} />
        <Route path="/reports/:runId" element={<ReportDetailPage />} />
        <Route path="/ai-analysis" element={<AiRedirect />} />
        <Route path="/defects" element={<DefectCenterPage />} />
        <Route path="/defects/:defectId" element={<DefectDetailPage />} />
        <Route path="/repos/*" element={<Unavailable />} />
        <Route path="/analysis/*" element={<Unavailable />} />
        <Route path="*" element={<Unavailable missing />} />
      </Routes>
      </Suspense>
    </Layout>
  )
}

export default App
