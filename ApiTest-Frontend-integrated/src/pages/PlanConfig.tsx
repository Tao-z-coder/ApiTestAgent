import { useState, useEffect, useRef, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import type { TestPlanConfig, ApiOperationDto, FilterConfig, SchemaUploadResponse } from '../types/api'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'
import { operationRisk } from '../utils/operationRisk'
import { phaseLabel } from '../utils/phaseLabels'

const PHASES = ['examples', 'coverage', 'fuzzing']
const MODES = ['positive', 'negative', 'all']
const METHOD_COLORS: Record<string, string> = {
  GET: 'bg-emerald-500/20 text-emerald-700',
  POST: 'bg-sky-500/20 text-brand-500',
  PUT: 'bg-amber-500/20 text-amber-700',
  DELETE: 'bg-red-500/20 text-red-700',
  PATCH: 'bg-violet-500/20 text-violet-700',
}

function ApiDocPanel({
  operations,
  opsByTag,
  operationsLoading,
  operationsError,
  selectedIds,
  toggleOperation,
  selectTagAll,
  selectTagNone,
  selectAll,
  selectNone,
  METHOD_COLORS,
}: {
  operations: ApiOperationDto[]
  opsByTag: Record<string, ApiOperationDto[]>
  operationsLoading: boolean
  operationsError?: string
  selectedIds: Set<string>
  toggleOperation: (id: string) => void
  selectTagAll: (operationIds: string[]) => void
  selectTagNone: (operationIds: string[]) => void
  selectAll: () => void
  selectNone: () => void
  METHOD_COLORS: Record<string, string>
}) {
  const [expandedTags, setExpandedTags] = useState<Set<string>>(() => new Set(Object.keys(opsByTag)))
  const [search, setSearch] = useState('')
  const initializedRef = useRef(false)
  const visibleGroups = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    if (!query) return opsByTag
    return Object.fromEntries(Object.entries(opsByTag).map(([tag, ops]) => [tag,
      ops.filter((op) => [op.method, op.path, op.operationId, op.summary, tag].some((value) => value?.toLocaleLowerCase().includes(query))),
    ]).filter(([, ops]) => (ops as ApiOperationDto[]).length > 0)) as Record<string, ApiOperationDto[]>
  }, [opsByTag, search])
  const visibleCount = Object.values(visibleGroups).reduce((count, ops) => count + ops.length, 0)
  useEffect(() => {
    const tags = Object.keys(opsByTag)
    if (tags.length === 0) return
    // 仅首次进入时默认展开；后续保持用户手动折叠状态不被重置
    if (!initializedRef.current) {
      initializedRef.current = true
      setExpandedTags(new Set(tags))
      return
    }
    // 当接口集合变化时，仅同步删除不存在的 tag，不强制展开全部
    setExpandedTags((prev) => {
      const next = new Set<string>()
      tags.forEach((tag) => {
        if (prev.has(tag)) next.add(tag)
      })
      return next
    })
  }, [opsByTag])
  const toggleTag = (tag: string) => {
    setExpandedTags((prev) => {
      const next = new Set(prev)
      if (next.has(tag)) next.delete(tag)
      else next.add(tag)
      return next
    })
  }
  const expandAll = () => setExpandedTags(new Set(Object.keys(opsByTag)))
  const collapseAll = () => setExpandedTags(new Set())

  return (
    <div className="rounded-xl border border-slate-300/80 bg-white/40 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200/60 bg-slate-50/50">
        <span className="text-sm font-medium text-slate-700">接口文档（按 Tag 分组）</span>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={expandAll} className="text-xs text-slate-600 hover:text-slate-700">
            全部展开
          </button>
          <button type="button" onClick={collapseAll} className="text-xs text-slate-600 hover:text-slate-700">
            全部折叠
          </button>
          <button type="button" onClick={selectAll} className="text-xs text-brand-500 hover:text-brand-600">
            全选
          </button>
          <button type="button" onClick={selectNone} className="text-xs text-slate-500 hover:text-slate-700">
            全不选
          </button>
        </div>
      </div>
      <div className="px-4 py-2 border-b border-slate-200 bg-white">
        <label className="sr-only" htmlFor="operation-search">搜索接口</label>
        <input id="operation-search" type="search" className="field-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="按 Path、Method、Operation ID 或 Tag 搜索" />
      </div>
      <div className="max-h-[460px] overflow-y-auto p-2">
        {operationsLoading ? (
          <div className="py-8 text-center text-slate-500 text-sm">解析中…</div>
        ) : operationsError ? (
          <div role="alert" className="py-8 px-4 text-center text-red-700 text-sm">接口文档解析失败：{operationsError}</div>
        ) : operations.length === 0 ? (
          <div className="py-8 text-center text-slate-500 text-sm">暂无接口，请先上传或输入有效的 OpenAPI 地址</div>
        ) : visibleCount === 0 ? (
          <div className="py-8 text-center text-slate-500 text-sm">没有匹配的接口，请调整关键词</div>
        ) : (
          <div className="space-y-2">
            {Object.entries(visibleGroups).map(([tag, ops]) => {
              const isExpanded = expandedTags.has(tag)
              const selectedInTag = ops.filter((op) => selectedIds.has(op.operationId)).length
              return (
                <div key={tag} className="rounded-lg border border-slate-200/60 bg-slate-50/30 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className="w-full flex items-center justify-between px-4 py-2.5 font-medium text-slate-700 bg-slate-50/50 border-b border-slate-200/40 hover:bg-slate-100/30 transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-slate-500 text-xs transition-transform duration-200">
                        {isExpanded ? '▼' : '▶'}
                      </span>
                      {tag}
                    </span>
                    <span className="text-xs text-slate-500">{ops.length} 个接口</span>
                  </button>
                  <div className="px-4 py-1.5 border-b border-slate-200/40 bg-slate-50/30 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">
                      已选 {selectedInTag} / {ops.length}
                    </span>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => selectTagAll(ops.map((op) => op.operationId))}
                        className="text-[11px] text-brand-500 hover:text-brand-600"
                      >
                        全选本 Tag
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTagNone(ops.map((op) => op.operationId))}
                        className="text-[11px] text-slate-600 hover:text-slate-700"
                      >
                        全不选本 Tag
                      </button>
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="divide-y divide-slate-200">
                      {ops.map((op) => (
                        <div key={`${op.method}:${op.path}`} className="hover:bg-slate-100/20 transition-colors">
                          <label className="flex items-center gap-3 px-4 py-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(op.operationId)}
                              onChange={() => toggleOperation(op.operationId)}
                              className="rounded border-slate-300 bg-slate-50 text-brand-500 focus:ring-brand-500"
                            />
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase w-14 text-center shrink-0 ${METHOD_COLORS[op.method] || 'bg-slate-500/20 text-slate-600'}`}>
                              {op.method}
                            </span>
                            <span className="font-mono text-xs text-slate-600 min-w-0 break-all">{op.path}</span>
                            <span className="text-slate-700 text-sm flex-1 truncate">{op.summary || op.operationId}</span>
                            {operationRisk(op.method, op.path) && <span className="status-chip shrink-0" data-tone="warning">{operationRisk(op.method, op.path)}</span>}
                          </label>
                          <details className="px-4 pb-2 text-xs text-slate-600">
                            <summary className="w-fit ml-7 cursor-pointer text-brand-500 hover:text-brand-600">查看接口详情</summary>
                            <div className="ml-7 mt-2 space-y-1 rounded-lg bg-white/50 border border-slate-200/50 p-3">
                              <p>Operation ID: <span className="font-mono text-slate-700">{op.operationId}</span></p>
                              {op.description && <p>{op.description}</p>}
                              {(op.parameters ?? []).length === 0 && !op.requestBodyRequired && <p>未声明请求参数</p>}
                              {(op.parameters ?? []).map((parameter) => (
                                <p key={`${parameter.in}:${parameter.name}`}>
                                  <span className="font-mono text-slate-700">{parameter.in} · {parameter.name}</span>
                                  {parameter.type && ` · ${parameter.type}`}
                                  {parameter.required && ' · 必填'}
                                  {parameter.description && ` · ${parameter.description}`}
                                </p>
                              ))}
                              {op.requestBodyRequired && <p>请求体：必填</p>}
                            </div>
                          </details>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
      {operations.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-200/60 bg-slate-50/30 text-xs text-slate-500">
          {selectedIds.size === 0 ? `尚未选择接口 · 共 ${operations.length} 个` : selectedIds.size === operations.length
            ? `已选择全部 ${operations.length} 个接口，请确认执行范围`
            : `已选 ${selectedIds.size} / ${operations.length} 个接口`}
        </div>
      )}
    </div>
  )
}

function FilterConfigPanel({
  filters,
  onChange,
  inputCls,
}: {
  filters: FilterConfig | undefined
  onChange: (f: FilterConfig) => void
  inputCls: string
}) {
  const [expanded, setExpanded] = useState(false)
  const f = filters ?? {}
  const hasAny = Boolean(
    f.includePath?.length || f.includeMethod?.length || f.includeTag?.length || f.includeOperationId?.length ||
    f.excludePath?.length || f.excludeMethod?.length || f.excludeTag?.length || f.excludeOperationId?.length ||
    f.includePathRegex || f.includeMethodRegex || f.includeTagRegex || f.includeOperationIdRegex ||
    f.excludePathRegex || f.excludeMethodRegex || f.excludeTagRegex || f.excludeOperationIdRegex ||
    f.includeBy || f.excludeBy || f.excludeDeprecated
  )
  const set = (key: keyof FilterConfig, value: unknown) => {
    onChange({ ...f, [key]: value })
  }
  const singleInput = (
    exactKey: keyof FilterConfig,
    regexKey: keyof FilterConfig,
    label: string,
    placeholder: string
  ) => {
    const exactValues = (f[exactKey] as string[] | undefined) ?? []
    const legacyRegex = (f[regexKey] as string | undefined) ?? ''
    const combined = legacyRegex ? [...exactValues, `re:${legacyRegex}`] : exactValues
    return (
      <div key={String(exactKey)} className="space-y-1.5">
        <label className="block text-sm font-medium text-slate-700" htmlFor={`filter-${String(exactKey)}`}>{label}</label>
        <input
          id={`filter-${String(exactKey)}`}
          value={combined.join(', ')}
          onChange={(e) => {
            const arr = e.target.value ? e.target.value.split(/,\s*/).map((x) => x.trim()).filter(Boolean) : undefined
            onChange({ ...f, [exactKey]: arr, [regexKey]: undefined })
          }}
          className={`${inputCls} font-mono text-sm w-full`}
          placeholder={placeholder}
        />
      </div>
    )
  }
  const pointerInput = (key: keyof FilterConfig, label: string, placeholder: string) => (
    <div key={String(key)}>
      <label className="block text-sm font-medium text-slate-700" htmlFor={`filter-${String(key)}`}>{label}</label>
      <input
        id={`filter-${String(key)}`}
        value={(f[key] as string | undefined) ?? ''}
        onChange={(e) => set(key, e.target.value || undefined)}
        className={`${inputCls} font-mono text-sm`}
        placeholder={placeholder}
      />
    </div>
  )
  return (
    <div className="rounded-xl border border-slate-300/80 bg-white/40 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 border-b border-slate-200/60 bg-slate-50/50 hover:bg-slate-100/30 transition-colors text-left"
      >
        <span className="text-sm font-medium text-slate-700">接口筛选配置（测试引擎）</span>
        <span className="text-sm text-slate-500">
          {expanded ? '▼' : '▶'} {hasAny ? '已配置' : '未配置'}
        </span>
      </button>
      {expanded && (
        <div className="p-4 space-y-4">
          <p className="text-xs text-slate-500">
            每项一个输入框：逗号分隔多个条件。精确值直接写；正则请用 re: 前缀或 /.../ 包裹。
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {singleInput('includePath', 'includePathRegex', 'Include Path', '如 /api/user, re:^/api/v1/.*')}
            {singleInput('includeMethod', 'includeMethodRegex', 'Include Method', '如 GET, POST, re:^(PUT|PATCH)$')}
            {singleInput('includeTag', 'includeTagRegex', 'Include Tag', '如 users, re:^internal-')}
            {singleInput('includeOperationId', 'includeOperationIdRegex', 'Include Operation ID', '如 getUser, re:^user_.*')}
            {singleInput('excludePath', 'excludePathRegex', 'Exclude Path', '如 /health, re:^/internal/')}
            {singleInput('excludeMethod', 'excludeMethodRegex', 'Exclude Method', '如 DELETE, re:^TRACE$')}
            {singleInput('excludeTag', 'excludeTagRegex', 'Exclude Tag', '如 admin, re:deprecated')}
            {singleInput('excludeOperationId', 'excludeOperationIdRegex', 'Exclude Operation ID', '如 deleteUser, re:^debug_')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200/60">
            {pointerInput('includeBy', 'Include By (JSON Pointer 表达式)', '如 /tags/0 == \'user\'')}
            {pointerInput('excludeBy', 'Exclude By (JSON Pointer 表达式)', '如 /deprecated == true')}
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={f.excludeDeprecated ?? false}
              onChange={(e) => set('excludeDeprecated', e.target.checked)}
              className="rounded border-slate-300 bg-slate-50 text-brand-500 focus:ring-brand-500"
            />
            排除已弃用接口 (--exclude-deprecated)
          </label>
        </div>
      )}
    </div>
  )
}

const defaultConfig = (): TestPlanConfig => ({
  name: '',
  schema: { type: 'url', url: '' },
  baseUrl: '',
  workers: 1,
  phases: ['examples', 'fuzzing'],
  suppressHealthCheck: [],
  warnings: ['missing_auth', 'missing_test_data', 'validation_mismatch'],
  generation: { mode: 'positive', maxExamples: 100 },
  network: { headers: [] },
  filters: { includeOperationId: [] },
})

export default function PlanConfig() {
  const { planId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const isEdit = Boolean(planId)
  const [activeStep, setActiveStep] = useState(0)
  const [form, setForm] = useState<TestPlanConfig>(defaultConfig())
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [pendingRiskySave, setPendingRiskySave] = useState<TestPlanConfig | null>(null)
  const [showSecrets, setShowSecrets] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: existing } = useQuery({
    queryKey: ['plan', planId],
    queryFn: () => api.getPlan(planId!),
    enabled: isEdit,
  })
  useEffect(() => {
    if (existing) setForm({ ...defaultConfig(), ...existing })
  }, [existing])

  const fileId = form.schema?.type === 'file' ? form.schema.fileId : null
  const schemaUrl = form.schema?.type === 'url' ? form.schema.url : null
  const { data: fileOperations = [], isLoading: fileOpsLoading, error: fileOpsError } = useQuery({
    queryKey: ['schemaOperations', fileId],
    queryFn: () => api.getSchemaOperations(fileId!),
    enabled: Boolean(fileId),
  })
  const { data: urlOperations = [], isLoading: urlOpsLoading, error: urlOpsError } = useQuery({
    queryKey: ['schemaOperationsUrl', schemaUrl],
    queryFn: () => api.getSchemaOperationsFromUrl(schemaUrl!),
    enabled: Boolean(schemaUrl && schemaUrl.length > 10),
  })
  const operations: ApiOperationDto[] = form.schema?.type === 'file' ? (fileOperations ?? []) : (urlOperations ?? [])
  const operationsLoading = form.schema?.type === 'file' ? fileOpsLoading : urlOpsLoading
  const operationsError = form.schema?.type === 'file' ? fileOpsError : urlOpsError

  const uploadMutation = useMutation<SchemaUploadResponse, Error, File>({
    mutationFn: (file: File) => api.uploadSchema(file),
    onSuccess: (res) => {
      setForm({
        ...form,
        schema: { type: 'file', fileId: res.fileId },
      })
      setUploadedFileName(res.fileName)
    },
  })

  const allOperationIds = operations.map((o: ApiOperationDto) => o.operationId)
  const includeOperationId = form.filters?.includeOperationId
  const selectedIds = new Set<string>(includeOperationId === undefined ? allOperationIds : includeOperationId)
  const selectedOperations = operations.filter((operation) => selectedIds.has(operation.operationId))
  const riskyOperations = selectedOperations.filter((operation) => operationRisk(operation.method, operation.path))
  useEffect(() => { setFormError('') }, [form.name, form.schema, form.baseUrl, selectedIds.size])

  const applySelectedIds = (next: Set<string>) => {
    const nextList = Array.from(next)
    const isAllSelected = nextList.length === allOperationIds.length
    setForm({
      ...form,
      filters: {
        ...form.filters,
        includeOperationId: isAllSelected ? undefined : nextList,
      },
    })
  }

  const toggleOperation = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    applySelectedIds(next)
  }

  const selectAll = () => applySelectedIds(new Set(allOperationIds))
  const selectNone = () => applySelectedIds(new Set())

  const selectTagAll = (operationIds: string[]) => {
    const next = new Set<string>(selectedIds)
    operationIds.forEach((id) => next.add(id))
    applySelectedIds(next)
  }

  const selectTagNone = (operationIds: string[]) => {
    const next = new Set<string>(selectedIds)
    operationIds.forEach((id) => next.delete(id))
    applySelectedIds(next)
  }

  /** 按 Tag 分组，无 tag 的归入「其他」 */
  const opsByTag = useMemo(
    () =>
      operations.reduce<Record<string, ApiOperationDto[]>>((acc: Record<string, ApiOperationDto[]>, op: ApiOperationDto) => {
        const tag = op.tags?.[0] ?? (op.path ? op.path.split('/').filter(Boolean)[0] || '其他' : '其他')
        if (!acc[tag]) acc[tag] = []
        acc[tag].push(op)
        return acc
      }, {} as Record<string, ApiOperationDto[]>),
    [operations],
  )

  const createMutation = useMutation({
    mutationFn: (body: TestPlanConfig) => api.createPlan(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['overview'] })
      toast.show('测试计划已创建', 'success')
      navigate('/agents/api')
    },
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: TestPlanConfig }) =>
      api.updatePlan(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['overview'] })
      queryClient.invalidateQueries({ queryKey: ['plan', planId] })
      toast.show('测试计划已更新', 'success')
      navigate('/agents/api')
    },
  })

  const savePlan = (payload: TestPlanConfig) => {
    if (isEdit) updateMutation.mutate({ id: planId!, body: payload })
    else createMutation.mutate(payload)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (form.phases?.includes('stateful')) {
      setActiveStep(1)
      setFormError('历史计划包含状态测试阶段；当前平台尚未支持多步结果定位与安全复现，请先移除该阶段。')
      return
    }
    if (!form.name.trim()) {
      setActiveStep(0)
      setFormError('请输入计划名称')
      return
    }
    if (form.schema?.type === 'file' && !form.schema.fileId) {
      setFormError('请先上传 OpenAPI/Swagger 文件')
      return
    }
    if (form.schema?.type === 'url' && (!form.schema.url || form.schema.url.length < 10)) {
      setFormError('请输入有效的 OpenAPI Schema URL')
      return
    }
    if (form.schema?.type === 'file' && !form.baseUrl?.trim()) {
      setFormError('文件文档需要填写目标 API 的 Base URL')
      return
    }
    if (operationsLoading || operationsError || operations.length === 0) {
      setFormError('请先导入可解析的 OpenAPI/Swagger 文档')
      return
    }
    if (selectedIds.size === 0) {
      setActiveStep(0)
      setFormError('请至少选择一个接口')
      return
    }
    const payload = { ...form, id: planId }
    if (riskyOperations.length > 0) setPendingRiskySave(payload)
    else savePlan(payload)
  }

  const steps = ['文档与接口', '执行策略']
  const error = createMutation.error || updateMutation.error

  const inputCls =
    'field-control mt-1.5'

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
        <p className="page-eyebrow">TEST PLAN / {isEdit ? '编辑' : '新建'}</p>
        <h1 className="page-title mt-2">
          {isEdit ? '编辑测试计划' : '新建测试计划'}
        </h1>
        <p className="page-subtitle">从文档中明确选择接口，再设置生成策略和执行边界。</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="form-layout">
        <div className="min-w-0">
        <div className="form-steps" aria-label="计划配置步骤">
          {steps.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => setActiveStep(i)}
              className="form-step"
              data-active={activeStep === i}
              aria-current={activeStep === i ? 'step' : undefined}
            >
              <span className="form-step-number">0{i + 1}</span>{label}
            </button>
          ))}
        </div>

        {activeStep === 0 && (
          <div className="card-saas form-panel space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="plan-name">计划名称 *</label>
              <input
                id="plan-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputCls}
                placeholder="例如：用户 API 接口测试"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="schema-source">Schema 来源 *</label>
              <div className="mt-1 flex gap-2">
                <select
                  id="schema-source"
                  value={form.schema?.type || 'url'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      schema: {
                        type: e.target.value as 'url' | 'file',
                        url: form.schema?.type === 'url' ? form.schema.url : '',
                        fileId: form.schema?.type === 'file' ? form.schema.fileId : '',
                      },
                    })
                  }
                  className="rounded-xl border border-slate-300 bg-white/60 px-3 py-2 text-slate-900 focus:border-brand-500 focus:ring-1 focus:ring-brand-500/30 focus:outline-none transition-all duration-200"
                >
                  <option value="url">URL</option>
                  <option value="file">文件</option>
                </select>
                {form.schema?.type === 'url' ? (
                  <input
                    aria-label="OpenAPI 文档 URL"
                    required
                    value={form.schema.url || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        schema: { ...form.schema!, type: 'url', url: e.target.value },
                      })
                    }
                    className="flex-1 rounded-xl border border-slate-300 bg-white/60 px-3 py-2 text-slate-900 placeholder-slate-500 focus:border-brand-500 focus:ring-1 focus:ring-brand-500/30 focus:outline-none transition-all duration-200"
                    placeholder="https://api.example.com/openapi.json"
                  />
                ) : (
                  <div className="flex-1 space-y-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,.yaml,.yml"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) uploadMutation.mutate(f)
                        e.target.value = ''
                      }}
                    />
                    {fileId ? (
                      <div className="flex items-center gap-3 rounded-xl border border-slate-300 bg-white/60 px-4 py-2.5">
                        <span className="text-emerald-700 text-sm">✓</span>
                        <span className="text-slate-700 text-sm truncate flex-1">
                          {uploadedFileName || fileId}
                        </span>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-xs text-brand-500 hover:text-brand-600"
                        >
                          重新上传
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('border-brand-500/50', 'bg-slate-50/80') }}
                        onDragLeave={(e) => { e.currentTarget.classList.remove('border-brand-500/50', 'bg-slate-50/80') }}
                        onDrop={(e) => {
                          e.preventDefault()
                          e.currentTarget.classList.remove('border-brand-500/50', 'bg-slate-50/80')
                          const f = e.dataTransfer.files?.[0]
                          if (f && /\.(json|yaml|yml)$/i.test(f.name)) uploadMutation.mutate(f)
                        }}
                        className="w-full rounded-xl border-2 border-dashed border-slate-300 bg-white/40 px-4 py-8 text-center cursor-pointer transition-all duration-200 hover:border-brand-300 hover:bg-brand-50"
                      >
                        {uploadMutation.isPending ? (
                          <span className="text-slate-600 text-sm">上传中…</span>
                        ) : (
                          <>
                            <p className="text-slate-600 text-sm">点击或拖拽 OpenAPI/Swagger 文件到此处</p>
                            <p className="text-slate-500 text-xs mt-1">支持 .json、.yaml、.yml</p>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
              {uploadMutation.error && <p role="alert" className="mt-2 text-sm text-red-700">上传失败：{uploadMutation.error.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="base-url">目标 Base URL {form.schema?.type === 'file' ? '*' : ''}</label>
              <input
                id="base-url"
                value={form.baseUrl || ''}
                onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                className={inputCls}
                placeholder="https://api.example.com"
              />
            </div>

            {((form.schema?.type === 'file' && fileId) || (form.schema?.type === 'url' && schemaUrl)) && (
              <ApiDocPanel
                operations={operations}
                opsByTag={opsByTag}
                operationsLoading={operationsLoading}
                operationsError={operationsError?.message}
                selectedIds={selectedIds}
                toggleOperation={toggleOperation}
                selectTagAll={selectTagAll}
                selectTagNone={selectTagNone}
                selectAll={selectAll}
                selectNone={selectNone}
                METHOD_COLORS={METHOD_COLORS}
              />
            )}

            <FilterConfigPanel
              filters={form.filters}
              onChange={(f) => setForm({ ...form, filters: f })}
              inputCls={inputCls}
            />

            <div>
              <div className="flex items-center justify-between gap-3"><span className="block text-sm font-medium text-slate-700">请求头与鉴权</span>{Boolean(form.network?.headers?.length) && <button type="button" className="surface-link text-xs" onClick={() => setShowSecrets((visible) => !visible)}>{showSecrets ? '隐藏值' : '显示值'}</button>}</div>
              <p className="mt-0.5 text-xs text-slate-500">会作为 -H 传给执行引擎，用于需要认证的 API</p>
              <div className="mt-2 space-y-2">
                {!form.network?.headers?.length && <p className="text-xs text-slate-500">未配置请求头</p>}
                {(form.network?.headers ?? []).map((h, i) => (
                  <div key={i} className="flex flex-wrap sm:flex-nowrap gap-2 items-center">
                    <input
                      aria-label="请求头名称"
                      value={h.name}
                      onChange={(e) => {
                        const headers = [...(form.network?.headers || [])]
                        if (!headers[i]) headers[i] = { name: '', value: '' }
                        headers[i] = { ...headers[i], name: e.target.value }
                        setForm({ ...form, network: { ...form.network, headers } })
                      }}
                      className="field-control w-full sm:flex-1 sm:min-w-0"
                      placeholder="例如 Authorization"
                    />
                    <span className="hidden sm:inline text-slate-500">:</span>
                    <input
                      aria-label="请求头值"
                      type={showSecrets ? 'text' : 'password'}
                      value={h.value}
                      onChange={(e) => {
                        const headers = [...(form.network?.headers || [])]
                        if (!headers[i]) headers[i] = { name: '', value: '' }
                        headers[i] = { ...headers[i], value: e.target.value }
                        setForm({ ...form, network: { ...form.network, headers } })
                      }}
                      className="field-control w-full sm:flex-[2] sm:min-w-0"
                      placeholder="例如 Bearer secret-token"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const headers = (form.network?.headers || []).filter((_, j) => j !== i)
                        setForm({ ...form, network: { ...form.network, headers: headers.length ? headers : undefined } })
                      }}
                      className="px-2 py-1 text-slate-600 hover:text-slate-900 text-sm"
                    >
                      删除
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      network: {
                        ...form.network,
                        headers: [...(form.network?.headers || []), { name: '', value: '' }],
                      },
                    })
                  }
                  className="text-sm text-brand-500 hover:text-brand-600"
                >
                  + 添加请求头
                </button>
              </div>
            </div>
          </div>
        )}

        {activeStep === 1 && (
          <div className="card-saas form-panel space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="plan-workers">Workers</label>
                <input
                  id="plan-workers"
                  value={form.workers === 'auto' ? 'auto' : String(form.workers ?? 1)}
                  onChange={(e) => {
                    const v = e.target.value
                    setForm({
                      ...form,
                      workers: v === 'auto' ? 'auto' : (parseInt(v, 10) || 1),
                    })
                  }}
                  className={inputCls}
                  placeholder="1-64 或 auto"
                />
              </div>
              <div>
                <p className="block text-sm font-medium text-slate-700">测试阶段</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {PHASES.map((p) => (
                    <label key={p} className="flex items-center gap-1.5 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={form.phases?.includes(p)}
                        onChange={(e) => {
                          const phases = form.phases || []
                          setForm({
                            ...form,
                            phases: e.target.checked
                              ? [...phases, p]
                              : phases.filter((x) => x !== p),
                          })
                        }}
                        className="rounded border-slate-300 bg-slate-50 text-brand-500 focus:ring-brand-500"
                      />
                      {phaseLabel(p)}
                    </label>
                  ))}
                </div>
                {form.phases?.includes('stateful') && <div className="operation-risk mt-3"><p>此历史计划包含状态测试阶段；新运行前需移除。历史报告仍可查看。</p><button type="button" className="surface-link mt-2" onClick={() => setForm({ ...form, phases: form.phases?.filter((phase) => phase !== 'stateful') })}>移除状态测试阶段</button></div>}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="plan-checks">启用的检查</label>
              <input
                id="plan-checks"
                value={form.checks?.join(', ') || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    checks: e.target.value ? e.target.value.split(/,\s*/).filter(Boolean) : undefined,
                  })
                }
                className={`${inputCls} font-mono text-sm`}
                placeholder="留空则全部启用，或填 not_a_server_error, response_schema_conformance"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="plan-exclude-checks">排除的检查</label>
              <input
                id="plan-exclude-checks"
                value={form.excludeChecks?.join(', ') || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    excludeChecks: e.target.value ? e.target.value.split(/,\s*/).filter(Boolean) : undefined,
                  })
                }
                className={`${inputCls} font-mono text-sm`}
                placeholder="逗号分隔"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="plan-max-failures">最大失败数后停止</label>
                <input
                  id="plan-max-failures"
                  type="number"
                  min={1}
                  value={form.maxFailures ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      maxFailures: e.target.value ? parseInt(e.target.value, 10) : null,
                    })
                  }
                  className={inputCls}
                  placeholder="留空不限制"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="plan-max-response">最大响应时间(秒)</label>
                <input
                  id="plan-max-response"
                  type="number"
                  step={0.1}
                  min={0}
                  value={form.maxResponseTime ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      maxResponseTime: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  className={inputCls}
                  placeholder="留空不限制"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={form.continueOnFailure ?? false}
                onChange={(e) => setForm({ ...form, continueOnFailure: e.target.checked })}
                className="rounded border-slate-300 bg-slate-50 text-brand-500 focus:ring-brand-500"
              />
              失败后继续执行
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200/60">
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="plan-mode">模式</label>
                <select
                  id="plan-mode"
                  value={form.generation?.mode || 'positive'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      generation: { ...form.generation, mode: e.target.value as 'positive' | 'negative' | 'all' },
                    })
                  }
                  className={inputCls}
                >
                  {MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="plan-max-examples">每 Operation 最大用例数</label>
                <input
                  id="plan-max-examples"
                  type="number"
                  min={1}
                  value={form.generation?.maxExamples ?? 100}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      generation: {
                        ...form.generation,
                        maxExamples: parseInt(e.target.value, 10) || 100,
                      },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="plan-seed">随机种子（可选，用于复现）</label>
              <input
                id="plan-seed"
                type="number"
                value={form.generation?.seed ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    generation: {
                      ...form.generation,
                      seed: e.target.value ? parseInt(e.target.value, 10) : undefined,
                    },
                  })
                }
                className={inputCls}
                placeholder="留空随机"
              />
            </div>
            <div className="pt-2 border-t border-slate-200/60">
              <label className="block text-sm font-medium text-slate-700" htmlFor="plan-report-formats">报告格式</label>
              <input
                id="plan-report-formats"
                value={form.report?.report?.join(', ') || 'junit'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    report: {
                      ...form.report,
                      report: e.target.value ? e.target.value.split(/,\s*/).filter(Boolean) : ['junit'],
                    },
                  })
                }
                className={`${inputCls} font-mono text-sm`}
                placeholder="junit, ndjson, har, vcr"
              />
            </div>
          </div>
        )}

        {(formError || error) && (
          <div role="alert" className="inline-alert mt-4">
            {formError || (error as Error).message}
          </div>
        )}

        <div className="form-actions">
          <div className="flex gap-1">
            {activeStep > 0 && (
              <button
                type="button"
                onClick={() => setActiveStep(activeStep - 1)}
                className="btn-secondary"
              >
                上一步
              </button>
            )}
            {activeStep < steps.length - 1 && (
              <button
                type="button"
                onClick={() => setActiveStep(activeStep + 1)}
                className="btn-primary"
              >
                下一步
              </button>
            )}
          </div>
          <div className="flex gap-4">
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="btn-primary disabled:opacity-50"
            >
              {isEdit ? '保存' : '创建计划'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/agents/api')}
              className="btn-secondary"
            >
              取消
            </button>
          </div>
        </div>
        </div>
        <aside className="form-aside card-saas p-5" aria-label="计划摘要">
          <p className="panel-eyebrow">PLAN SUMMARY</p>
          <h2 className="mt-1">当前配置</h2>
          <dl>
            <div><dt>计划名称</dt><dd>{form.name || '未命名计划'}</dd></div>
            <div><dt>文档来源</dt><dd title={form.schema?.type === 'url' ? form.schema.url : fileId ?? undefined}>{form.schema?.type === 'file' ? uploadedFileName || fileId || '尚未上传' : form.schema?.url || '尚未填写'}</dd></div>
            <div><dt>目标地址</dt><dd>{form.baseUrl || '使用文档中的服务地址'}</dd></div>
            <div><dt>接口范围</dt><dd><strong className="text-brand-500">{selectedIds.size}</strong> / {operations.length} 个已选</dd></div>
            <div><dt>执行策略</dt><dd>{form.generation?.mode || 'positive'} · 每接口最多 {form.generation?.maxExamples ?? 100} 例 · {form.workers ?? 1} worker</dd></div>
            <div><dt>测试阶段</dt><dd>{form.phases?.join('、') || '使用默认阶段'}</dd></div>
            <div><dt>请求头</dt><dd>{form.network?.headers?.filter((header) => header.name.trim()).map((header) => header.name).join('、') || '未配置'}</dd></div>
          </dl>
          {operations.length > 0 && selectedIds.size === 0 && <div className="operation-risk mt-5">新计划不会默认选择接口。请先确认目标范围。</div>}
          {riskyOperations.length > 0 && <div className="operation-risk mt-5">已选 {riskyOperations.length} 个写入方法或运维接口，保存前需要再次确认。</div>}
        </aside>
      </form>
      {pendingRiskySave && <ConfirmDialog
        title="确认高风险接口范围"
        description={`当前选择包含 ${riskyOperations.length} 个可能修改数据或访问运维信息的接口。请仅在有权限且已确认影响范围时保存。`}
        actionLabel={isEdit ? '确认保存' : '确认创建'}
        onClose={() => setPendingRiskySave(null)}
        onConfirm={() => { const payload = pendingRiskySave; setPendingRiskySave(null); savePlan(payload) }}
      />}
    </div>
  )
}
