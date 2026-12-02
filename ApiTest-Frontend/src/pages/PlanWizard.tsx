import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { enterpriseApi } from '../api/enterprise'
import { api } from '../api/client'
import { useProject } from '../components/ProjectContext'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'
import { operationRisk } from '../utils/operationRisk'
import { newIdempotencyKey } from '../utils/idempotency'
import TestModeSelector from '../components/TestModeSelector'
import { phaseLabel } from '../utils/phaseLabels'
import type { TestPlanConfig } from '../types/api'

const steps = ['项目与模式', '选择接口', '环境与鉴权', '测试策略', '确认计划']
const presets = {
  quick: { label: '快速测试', detail: '示例与覆盖检查，单线程，每接口最多 5 例', phases: ['examples', 'coverage'], mode: 'positive' as const, maxExamples: 5, workers: 1 },
  standard: { label: '标准测试', detail: '示例、边界覆盖及多样化输入，包含非法输入', phases: ['examples', 'coverage', 'fuzzing'], mode: 'all' as const, maxExamples: 30, workers: 1 },
  deep: { label: '深度测试', detail: '扩大接口输入范围，并发 2；需确认目标数据影响', phases: ['examples', 'coverage', 'fuzzing'], mode: 'all' as const, maxExamples: 100, workers: 2 },
}
type Preset = keyof typeof presets
type Header = { name: string; value: string }

export default function PlanWizard() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const { projects, projectId, setProjectId, currentProject } = useProject()
  const [params, setParams] = useSearchParams()
  const draftId = params.get('draft')
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [documentId, setDocumentId] = useState(params.get('documentId') || '')
  const [selectedIds, setSelectedIds] = useState<string[]>(() => params.get('operations')?.split(',').filter(Boolean) || [])
  const [environmentId, setEnvironmentId] = useState('')
  const [inheritEnvironment, setInheritEnvironment] = useState(false)
  const [baseUrl, setBaseUrl] = useState('')
  const [headers, setHeaders] = useState<Header[]>([])
  const [showSecrets, setShowSecrets] = useState(false)
  const [preset, setPreset] = useState<Preset>('standard')
  const [workers, setWorkers] = useState(1)
  const [maxExamples, setMaxExamples] = useState(30)
  const [mode, setMode] = useState<'positive' | 'negative' | 'all'>('all')
  const [phases, setPhases] = useState<string[]>(['examples', 'coverage', 'fuzzing'])
  const [rateLimit, setRateLimit] = useState('5/s')
  const [requestTimeout, setRequestTimeout] = useState<number | ''>('')
  const [search, setSearch] = useState('')
  const [tag, setTag] = useState('')
  const [method, setMethod] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmRisk, setConfirmRisk] = useState(false)
  const [confirmRunAfter, setConfirmRunAfter] = useState(false)

  const documents = useQuery({ queryKey: ['documents', projectId], queryFn: () => enterpriseApi.listDocuments(projectId), enabled: Boolean(projectId) })
  const environments = useQuery({ queryKey: ['environment-profiles', projectId], queryFn: () => enterpriseApi.listEnvironmentProfiles(projectId), enabled: Boolean(projectId) })
  const operations = useQuery({ queryKey: ['operations', projectId, documentId], queryFn: () => enterpriseApi.listOperations(projectId, documentId), enabled: Boolean(projectId && documentId) })
  const draft = useQuery({ queryKey: ['draft', projectId, draftId], queryFn: () => enterpriseApi.getDraft(projectId, draftId!), enabled: Boolean(projectId && draftId) })
  useEffect(() => {
    if (draft.data) {
      const config = draft.data.config as Record<string, any>
      setStep(Math.max(0, Math.min(4, draft.data.stepNo - 1)))
      setName(String(config.name || ''))
      setDocumentId(String(config.documentId || ''))
      setSelectedIds(Array.isArray(config.selectedIds) ? config.selectedIds : [])
      setEnvironmentId(String(config.environmentId || ''))
      setInheritEnvironment(Boolean(config.inheritEnvironment))
      setBaseUrl(String(config.baseUrl || ''))
      setHeaders(Array.isArray(config.headers) ? config.headers.map((h: Header) => ({ name: h.name || '', value: '' })) : [])
      if (config.preset in presets) setPreset(config.preset as Preset)
      setWorkers(Number(config.workers || 1)); setMaxExamples(Number(config.maxExamples || 30))
      setMode(config.mode === 'positive' || config.mode === 'negative' ? config.mode : 'all')
      setPhases(Array.isArray(config.phases) ? config.phases.filter((phase: string) => phase !== 'stateful') : ['examples', 'coverage', 'fuzzing'])
      if (Array.isArray(config.phases) && config.phases.includes('stateful')) setError('历史草稿包含尚未开放的状态测试阶段，已从本次配置移除；请重新确认测试策略。')
      setRateLimit(String(config.rateLimit || '5/s')); setRequestTimeout(config.requestTimeout ? Number(config.requestTimeout) : '')
    }
  }, [draft.data?.id])
  useEffect(() => {
    if (!draftId && !documentId && documents.data?.length) setDocumentId(documents.data[0].id)
  }, [documents.data, projectId])
  useEffect(() => {
    if (!draftId && !environmentId && !baseUrl && environments.data?.length) {
      const selected = environments.data.find((env) => env.isDefault) || environments.data[0]
      setEnvironmentId(selected.id)
      setInheritEnvironment(true)
      setBaseUrl(selected.baseUrl)
    }
  }, [environments.data, projectId])
  const currentDoc = documents.data?.find((doc) => doc.id === documentId)
  const currentEnv = environments.data?.find((env) => env.id === environmentId)
  const chosen = useMemo(() => (operations.data ?? []).filter((op) => selectedIds.includes(op.operationId)), [operations.data, selectedIds])
  const risky = chosen.filter((op) => operationRisk(op.method, op.path))
  const availableTags = [...new Set((operations.data ?? []).flatMap((op) => op.tags))].sort()
  const visible = (operations.data ?? []).filter((op) =>
    (!method || op.method === method) && (!tag || op.tags.includes(tag)) &&
    [op.path, op.operationId, op.summary].some((value) => value?.toLocaleLowerCase().includes(search.toLocaleLowerCase())))
  const filteredIds = visible.map((op) => op.operationId)
  const setChoice = (id: string, on: boolean) => setSelectedIds((current) => on ? [...new Set([...current, id])] : current.filter((value) => value !== id))
  const chooseVisible = (on: boolean) => setSelectedIds((current) => on
    ? [...new Set([...current, ...filteredIds])]
    : current.filter((id) => !filteredIds.includes(id)))
  const selectProject = (id: string) => { setProjectId(id); setDocumentId(''); setEnvironmentId(''); setInheritEnvironment(false); setBaseUrl(''); setSelectedIds([]) }
  const selectEnvironment = (id: string) => { setEnvironmentId(id); setInheritEnvironment(Boolean(id)); setBaseUrl(environments.data?.find((item) => item.id === id)?.baseUrl || '') }
  const usePreset = (id: Preset) => { setPreset(id); setPhases(presets[id].phases); setMode(presets[id].mode); setMaxExamples(presets[id].maxExamples); setWorkers(presets[id].workers) }

  const validate = (index: number) => {
    if (index === 0 && (!projectId || !name.trim())) return '请选择项目并填写计划名称'
    if (index === 1 && (!currentDoc || selectedIds.length === 0)) return '请选择文档版本及至少一个接口'
    if (index === 2 && (!/^https?:\/\/[^\s/]+/i.test(baseUrl) || headers.some((item) => Boolean(item.name.trim()) !== Boolean(item.value.trim())))) return '请填写有效的 Base URL，且请求头名称和值应成对填写'
    if (index === 2 && headers.some((item) => /authorization|cookie|token|secret|api[-_]?key|password/i.test(item.name))) return '鉴权及敏感请求头请在项目环境中加密配置'
    if (index === 3 && phases.includes('stateful')) return '状态测试暂未开放，请选择当前支持的测试阶段'
    if (index === 3 && (!phases.length || workers < 1 || workers > 64 || maxExamples < 1 || maxExamples > 1000 || (requestTimeout !== '' && requestTimeout <= 0))) return '请检查测试阶段、并发数、用例上限和超时时间'
    return ''
  }
  const next = () => { const message = validate(step); if (message) { setError(message); return } setError(''); setStep((value) => Math.min(4, value + 1)) }
  const draftConfig = () => ({ name, documentId, selectedIds, environmentId, inheritEnvironment, baseUrl,
    headers: headers.map((item) => ({ name: item.name })), preset, workers, maxExamples, mode, phases, rateLimit, requestTimeout })
  const saveDraft = async (): Promise<string | undefined> => {
    if (!projectId) { setError('请先选择项目'); return }
    setSaving(true); setError('')
    try {
      const input = { name, stepNo: step + 1, config: draftConfig() }
      const saved = draftId ? await enterpriseApi.updateDraft(projectId, draftId, input) : await enterpriseApi.createDraft(projectId, input)
      if (!draftId) { const nextParams = new URLSearchParams(params); nextParams.set('draft', saved.id); setParams(nextParams) }
      toast.show('草稿已保存；鉴权值未保存', 'success')
      return saved.id
    } catch (err) { setError((err as Error).message); return undefined } finally { setSaving(false) }
  }
  const manageEnvironment = async () => {
    const saved = await saveDraft()
    if (saved) navigate(`/projects/${projectId}?view=environment&returnDraft=${saved}`)
  }
  const submit = async (runAfter = false) => {
    for (let i = 0; i < 4; i++) { const message = validate(i); if (message) { setStep(i); setError(message); return } }
    setSaving(true); setError('')
    try {
      const config: TestPlanConfig = {
        name: name.trim(), projectId, documentId, environmentId: environmentId || undefined, inheritEnvironment: environmentId ? inheritEnvironment : false,
        strategyPreset: preset.toUpperCase(), schema: { type: 'file', fileId: currentDoc!.fileId },
        baseUrl: baseUrl.trim(), workers, phases,
        filters: { includeOperationId: selectedIds },
        network: { headers: headers.filter((item) => item.name.trim() && item.value.trim()), rateLimit: rateLimit || undefined, requestTimeout: requestTimeout === '' ? undefined : requestTimeout },
        generation: { mode, maxExamples }, report: { report: ['junit'], outputSanitize: true },
      }
      const result = await enterpriseApi.createPlan(projectId, config)
      if (draftId) await enterpriseApi.deleteDraft(projectId, draftId).catch(() => undefined)
      await queryClient.invalidateQueries({ queryKey: ['project-plans', projectId] })
      toast.show('测试计划已创建', 'success')
      if (runAfter) {
        try {
          const started = await api.createRun({ planId: result.id }, newIdempotencyKey())
          navigate(`/tasks/${started.runId}?view=run`)
        } catch (runError) {
          toast.show(`计划已保存，启动失败：${(runError as Error).message}`, 'error')
          navigate(`/plans?created=${result.id}`)
        }
      } else navigate(`/plans?created=${result.id}`)
    } catch (err) { setError((err as Error).message) } finally { setSaving(false); setConfirmRisk(false) }
  }
  const create = (runAfter: boolean) => { if (risky.length || preset === 'deep' || currentEnv?.environmentType === 'production') { setConfirmRunAfter(runAfter); setConfirmRisk(true) } else void submit(runAfter) }

  return <div className="page-wrap">
    <div className="page-header"><div><p className="page-eyebrow">TEST DESIGN / 新建计划</p><h1 className="page-title mt-2">创建测试计划</h1><p className="page-subtitle">先确定测试范围，再选择环境与策略；高级参数按需展开。</p></div><Link className="btn-secondary" to="/plans">返回计划列表</Link></div>
    <nav aria-label="创建计划步骤" className="flex flex-wrap gap-2 mb-5">{steps.map((label, index) => <button key={label} type="button" className="form-step" data-active={step === index} aria-current={step === index ? 'step' : undefined} disabled={index > step} onClick={() => { setStep(index); setError('') }}><span className="form-step-number">0{index + 1}</span>{label}</button>)}</nav>
    {step === 0 && <TestModeSelector />}
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_270px] gap-5 items-start">
      <section className="card-saas form-panel min-w-0" aria-label={steps[step]}>
        {step === 0 && <div className="space-y-5"><div><h2 className="form-section-heading">选择项目</h2><label className="field-label" htmlFor="wizard-project">当前项目 *</label><select className="field-control" id="wizard-project" value={projectId} onChange={(event) => selectProject(event.target.value)}><option value="">请选择项目</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select><p className="text-xs text-slate-500 mt-2">项目将组织文档、环境、计划和报告。<Link className="surface-link" to="/projects">管理项目 →</Link></p></div><div><label className="field-label" htmlFor="wizard-name">计划名称 *</label><input id="wizard-name" className="field-control" value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：Travel Service 标准测试" maxLength={255} /></div></div>}
        {step === 1 && <div className="space-y-5"><div><h2 className="form-section-heading">选择文档与接口</h2><label className="field-label" htmlFor="wizard-document">接口文档版本 *</label><select id="wizard-document" className="field-control" value={documentId} onChange={(event) => { setDocumentId(event.target.value); setSelectedIds([]) }}><option value="">请选择文档</option>{documents.data?.map((doc) => <option value={doc.id} key={doc.id}>{doc.name} · v{doc.versionNo} · {doc.operationCount} 接口</option>)}</select><p className="text-xs text-slate-500 mt-2">计划绑定一个不可变版本。<Link to={projectId ? `/projects/${projectId}?view=apis` : '/projects'} className="surface-link">管理接口 →</Link></p></div>{documentId && <><div className="grid grid-cols-1 sm:grid-cols-3 gap-2"><input type="search" className="field-control sm:col-span-3" aria-label="搜索计划接口" placeholder="搜索 Path、名称或 Operation ID" value={search} onChange={(event) => setSearch(event.target.value)} /><select className="field-control" aria-label="按 Method 筛选" value={method} onChange={(event) => setMethod(event.target.value)}><option value="">全部 Method</option>{['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'].map((value) => <option key={value}>{value}</option>)}</select><select className="field-control sm:col-span-2" aria-label="按 Tag 筛选" value={tag} onChange={(event) => setTag(event.target.value)}><option value="">全部 Tag</option>{availableTags.map((value) => <option key={value}>{value}</option>)}</select></div><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-slate-500">已选 {selectedIds.length} / {operations.data?.length ?? 0} 个接口</span><div className="flex gap-3"><button type="button" className="surface-link text-xs" onClick={() => chooseVisible(true)}>选择当前筛选</button><button type="button" className="surface-link text-xs" onClick={() => chooseVisible(false)}>清空当前筛选</button></div></div>{operations.isLoading ? <div className="panel-state" role="status">正在加载接口…</div> : operations.isError ? <div className="inline-alert" role="alert">接口加载失败：{operations.error.message}</div> : <div className="max-h-[420px] overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-200">{visible.length ? visible.map((op) => <label key={op.id} className="flex items-start gap-3 px-3 py-2.5 hover:bg-brand-50 cursor-pointer"><input type="checkbox" checked={selectedIds.includes(op.operationId)} onChange={(event) => setChoice(op.operationId, event.target.checked)} /><span className="min-w-0 flex-1"><span className="inline-flex items-center gap-2"><span className="method-badge" data-method={op.method}>{op.method}</span><span className="font-mono text-xs text-slate-800 break-all">{op.path}</span></span><span className="block mt-1 text-xs text-slate-500">{op.summary || op.operationId}</span></span>{operationRisk(op.method, op.path) && <span className="status-chip shrink-0" data-tone="warning">{operationRisk(op.method, op.path)}</span>}</label>) : <div className="panel-state !min-h-24">没有匹配的接口</div>}</div>}</>}{risky.length > 0 && <p className="operation-risk">已选 {risky.length} 个写入或运维接口。创建计划前需要再次确认。</p>}</div>}
        {step === 2 && <div className="space-y-5"><h2 className="form-section-heading">目标环境与鉴权</h2><div><label className="field-label" htmlFor="wizard-environment">项目环境</label><select id="wizard-environment" className="field-control" value={environmentId} onChange={(event) => selectEnvironment(event.target.value)}><option value="">手动填写目标地址</option>{environments.data?.map((env) => <option value={env.id} key={env.id}>{env.name} · {env.environmentType === 'production' ? '生产' : env.environmentType === 'staging' ? '预发布' : '测试'} · {env.authConfigured ? '已鉴权' : '无鉴权'}</option>)}</select><p className="text-xs text-slate-500 mt-2">{currentEnv ? `${currentEnv.authConfigured ? '鉴权已加密配置' : '尚未配置鉴权'} · 默认超时 ${currentEnv.requestTimeout ?? 5} 秒` : '选择项目环境可自动继承鉴权与请求默认值'} <button type="button" className="surface-link" disabled={saving} onClick={() => void manageEnvironment()}>管理环境 →</button></p></div><div><label className="field-label" htmlFor="wizard-base-url">目标 Base URL *</label><input id="wizard-base-url" className="field-control" value={baseUrl} readOnly={Boolean(environmentId && inheritEnvironment)} onChange={(event) => { setBaseUrl(event.target.value); setInheritEnvironment(false) }} placeholder="https://api.example.com" />{environmentId && <label className="inline-flex items-center gap-2 text-xs text-slate-600 mt-2"><input type="checkbox" checked={inheritEnvironment} onChange={(event) => setInheritEnvironment(event.target.checked)} />跟随项目环境地址更新</label>}</div><div className="border-t border-slate-200 pt-4"><div className="flex items-center justify-between"><h3 className="font-semibold text-sm">请求头</h3>{headers.length > 0 && <button type="button" className="surface-link text-xs" onClick={() => setShowSecrets((current) => !current)}>{showSecrets ? '隐藏值' : '显示值'}</button>}</div><p className="mt-1 text-xs text-slate-500">仅用于非敏感 Header 覆盖。Token、API Key 等鉴权请在项目环境中加密配置。</p>{headers.map((header, index) => <div key={index} className="flex flex-wrap sm:flex-nowrap gap-2 mt-2"><input className="field-control sm:flex-1" aria-label="请求头名称" placeholder="Accept" value={header.name} onChange={(event) => setHeaders((current) => current.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /><input className="field-control sm:flex-[2]" type={showSecrets ? 'text' : 'password'} aria-label="请求头值" placeholder="application/json" value={header.value} onChange={(event) => setHeaders((current) => current.map((item, i) => i === index ? { ...item, value: event.target.value } : item))} /><button type="button" className="btn-secondary" onClick={() => setHeaders((current) => current.filter((_, i) => i !== index))}>移除</button></div>)}<button type="button" className="surface-link text-xs mt-3" onClick={() => setHeaders((current) => [...current, { name: '', value: '' }])}>+ 添加请求头</button></div></div>}
        {step === 3 && <div className="space-y-5"><h2 className="form-section-heading">选择测试策略</h2><div className="grid grid-cols-1 md:grid-cols-3 gap-3">{(Object.entries(presets) as Array<[Preset, typeof presets[Preset]]>).map(([id, option]) => <button type="button" key={id} className={`rounded-xl border p-4 text-left ${preset === id ? 'border-brand-400 bg-brand-50' : 'border-slate-200 hover:border-brand-200'}`} onClick={() => usePreset(id)}><strong className="text-sm">{option.label}</strong><span className="block text-xs text-slate-500 mt-2 leading-relaxed">{option.detail}</span></button>)}</div><details className="rounded-lg border border-slate-200 p-4"><summary className="cursor-pointer font-semibold text-sm">高级执行参数</summary><div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4"><div><label className="field-label" htmlFor="wizard-workers">并发 Worker</label><input id="wizard-workers" type="number" min={1} max={64} className="field-control" value={workers} onChange={(event) => setWorkers(Number(event.target.value))} /></div><div><label className="field-label" htmlFor="wizard-examples">每接口最大示例数</label><input id="wizard-examples" type="number" min={1} max={1000} className="field-control" value={maxExamples} onChange={(event) => setMaxExamples(Number(event.target.value))} /></div><div><label className="field-label" htmlFor="wizard-mode">数据生成模式</label><select id="wizard-mode" className="field-control" value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}><option value="positive">正常输入</option><option value="negative">非法输入</option><option value="all">全部</option></select></div><div><label className="field-label" htmlFor="wizard-timeout">单请求超时（秒）</label><input id="wizard-timeout" type="number" min={0.1} step={0.1} className="field-control" value={requestTimeout} placeholder={currentEnv?.requestTimeout ? `继承环境 ${currentEnv.requestTimeout} 秒` : '继承环境'} onChange={(event) => setRequestTimeout(event.target.value ? Number(event.target.value) : '')} /></div><div><label className="field-label" htmlFor="wizard-rate">请求速率上限</label><input id="wizard-rate" className="field-control" value={rateLimit} onChange={(event) => setRateLimit(event.target.value)} placeholder="5/s" /></div><div><span className="field-label">阶段</span>{['examples','coverage','fuzzing'].map((item) => <label key={item} className="inline-flex items-center gap-1 mr-3 text-xs"><input type="checkbox" checked={phases.includes(item)} onChange={(event) => setPhases((current) => event.target.checked ? [...current, item] : current.filter((value) => value !== item))} />{phaseLabel(item)}</label>)}</div></div></details><p className="text-xs text-slate-500">示例上限按接口应用；边界覆盖可能额外生成请求。状态测试涉及多步结果与复现，当前平台暂未开放。</p></div>}
        {step === 4 && <div className="space-y-4"><h2 className="form-section-heading">确认执行范围</h2><dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm"><div><dt className="text-slate-500">项目</dt><dd className="font-semibold">{currentProject?.name}</dd></div><div><dt className="text-slate-500">计划</dt><dd className="font-semibold">{name}</dd></div><div><dt className="text-slate-500">文档版本</dt><dd>{currentDoc?.name} · v{currentDoc?.versionNo}</dd></div><div><dt className="text-slate-500">接口范围</dt><dd>{chosen.length} / {operations.data?.length ?? 0} 个</dd></div><div><dt className="text-slate-500">环境</dt><dd>{currentEnv?.name || '自定义'} · {baseUrl}</dd></div><div><dt className="text-slate-500">策略</dt><dd>{presets[preset].label} · {mode} · 每接口最多 {maxExamples} 例</dd></div><div><dt className="text-slate-500">阶段</dt><dd>{phases.map(phaseLabel).join('、')}</dd></div><div><dt className="text-slate-500">鉴权</dt><dd>{currentEnv?.authConfigured ? `环境已配置 ${currentEnv.authType}` : '未配置'} · {headers.filter((item) => item.name).map((item) => item.name).join('、') || '无额外头'}</dd></div></dl>{(risky.length > 0 || currentEnv?.environmentType === 'production') && <p className="operation-risk">{currentEnv?.environmentType === 'production' ? '目标为生产环境。' : ''}包含 {risky.length} 个可能修改数据或访问运维信息的接口，请确认数据影响。</p>}<p className="text-xs text-slate-500">可只保存计划，也可立即启动；运行后在同一任务工作台查看进度与结果。</p></div>}
        {error && <p role="alert" className="inline-alert mt-5">{error}</p>}
        <div className="form-actions mt-6 border-t border-slate-200 pt-4"><div className="flex gap-2"><button type="button" className="btn-secondary" disabled={step === 0 || saving} onClick={() => { setStep((value) => Math.max(0, value - 1)); setError('') }}>上一步</button><button type="button" className="btn-secondary" disabled={saving || !projectId} onClick={() => void saveDraft()}>保存草稿</button></div>{step < 4 ? <button type="button" className="btn-primary" onClick={next}>下一步</button> : <div className="flex gap-2"><button type="button" className="btn-secondary" disabled={saving} onClick={() => create(false)}>仅保存计划</button><button type="button" className="btn-primary" disabled={saving} onClick={() => create(true)}>{saving ? '处理中…' : '保存并执行'}</button></div>}</div>
      </section>
      <aside className="form-aside card-saas p-5"><p className="panel-eyebrow">PLAN SUMMARY</p><h2 className="mt-1">配置摘要</h2><dl><div><dt>项目</dt><dd>{currentProject?.name || '尚未选择'}</dd></div><div><dt>文档</dt><dd>{currentDoc ? `${currentDoc.name} v${currentDoc.versionNo}` : '尚未选择'}</dd></div><div><dt>接口</dt><dd>{selectedIds.length} 个已选{risky.length ? ` · ${risky.length} 个需确认` : ''}</dd></div><div><dt>目标</dt><dd>{baseUrl || '尚未填写'}</dd></div><div><dt>策略</dt><dd>{presets[preset].label} · {workers} worker</dd></div><div><dt>请求头</dt><dd>{headers.map((item) => item.name).filter(Boolean).join('、') || '未配置'}</dd></div></dl><p className="text-xs text-slate-500 mt-5">{draftId ? '已保存草稿，可稍后继续。' : '未保存草稿。切换页面前可先保存。'}</p></aside>
    </div>
    {confirmRisk && <ConfirmDialog title={confirmRunAfter ? "确认高风险测试执行" : "确认高风险测试范围"} description={`已选 ${risky.length} 个写入/运维接口${preset === 'deep' ? '，且使用深度测试策略' : ''}${currentEnv?.environmentType === 'production' ? '，目标为生产环境' : ''}。请确认目标数据隔离后再创建。`} actionLabel={confirmRunAfter ? "确认执行" : "确认保存"} onClose={() => setConfirmRisk(false)} onConfirm={() => void submit(confirmRunAfter)} />}
  </div>
}
