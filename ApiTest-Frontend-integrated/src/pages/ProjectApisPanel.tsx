import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { enterpriseApi, uploadProjectDocument } from '../api/enterprise'
import AppDialog from '../components/ui/AppDialog'
import { useToast } from '../components/ui/ToastProvider'
import type { OperationDetail } from '../types/enterprise'

const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
const operationKey = (item: OperationDetail) => `${item.method} ${item.path}`
function savedFilters(projectId: string) {
  try {
    const value = JSON.parse(sessionStorage.getItem(`apitest.assetFilters.${projectId}`) || '{}')
    return { search: String(value.search || ''), method: String(value.method || ''), tag: String(value.tag || ''),
      groupBy: value.groupBy === 'method' ? 'method' as const : 'tag' as const }
  } catch { return { search: '', method: '', tag: '', groupBy: 'tag' as const } }
}

export default function ProjectApisPanel({ projectId }: { projectId: string }) {
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()
  const toast = useToast()
  const docs = useQuery({ queryKey: ['documents', projectId], queryFn: () => enterpriseApi.listDocuments(projectId) })
  const current = docs.data?.find((item) => item.id === params.get('doc')) || docs.data?.[0]
  const operations = useQuery({ queryKey: ['operations', projectId, current?.id], queryFn: () => enterpriseApi.listOperations(projectId, current!.id), enabled: Boolean(current) })
  const statuses = useQuery({ queryKey: ['operation-status', projectId], queryFn: () => enterpriseApi.operationStatus(projectId), staleTime: 30000 })
  const [search, setSearch] = useState(() => savedFilters(projectId).search)
  const [method, setMethod] = useState(() => savedFilters(projectId).method)
  const [tag, setTag] = useState(() => savedFilters(projectId).tag)
  const [groupBy, setGroupBy] = useState<'tag' | 'method'>(() => savedFilters(projectId).groupBy)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  useEffect(() => { const saved = savedFilters(projectId); setSearch(saved.search); setMethod(saved.method); setTag(saved.tag); setGroupBy(saved.groupBy); setSelectedIds([]) }, [projectId])
  useEffect(() => { try { sessionStorage.setItem(`apitest.assetFilters.${projectId}`, JSON.stringify({ search, method, tag, groupBy })) } catch { /* storage optional */ } }, [projectId, search, method, tag, groupBy])
  const [visibleCount, setVisibleCount] = useState(50)
  useEffect(() => { setVisibleCount(50) }, [current?.id, search, method, tag, groupBy])
  const [importOpen, setImportOpen] = useState(false)
  const [source, setSource] = useState<'url' | 'file'>('url')
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const setContext = (update: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    Object.entries(update).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key))
    setParams(next)
  }
  const selectDocument = (id: string) => { setSelectedIds([]); setContext({ doc: id, op: null }) }
  const all = operations.data ?? []
  const selected = all.find((item) => item.id === params.get('op')) || all[0]
  const statusMap = useMemo(() => new Map((statuses.data ?? []).map((item) => [`${item.method} ${item.path}`, item])), [statuses.data])
  const tags = [...new Set(all.flatMap((item) => item.tags))].sort()
  const filtered = all.filter((item) => (!method || item.method === method) && (!tag || item.tags.includes(tag)) &&
    [item.summary, item.path, item.operationId].some((value) => value?.toLocaleLowerCase().includes(search.toLocaleLowerCase())))
  const shown = filtered.slice(0, visibleCount)
  const groups = [...new Set(shown.map((item) => groupBy === 'method' ? item.method : item.tags[0] || '未分组'))]
  const selectedOperationIds = selectedIds.filter((id) => all.some((item) => item.operationId === id))
  const planUrl = current ? `/plans/new?documentId=${current.id}&operations=${encodeURIComponent(selectedOperationIds.join(','))}` : '/plans/new'
  const importDoc = async (event: React.FormEvent) => {
    event.preventDefault(); setError('')
    if (!name.trim() || (source === 'url' && !url.trim()) || (source === 'file' && !file)) { setError('请填写文档名称和来源'); return }
    setBusy(true)
    try {
      const result = source === 'url' ? await enterpriseApi.importDocumentUrl(projectId, { name: name.trim(), url: url.trim() })
        : await uploadProjectDocument(projectId, file!, name.trim())
      await queryClient.invalidateQueries({ queryKey: ['documents', projectId] })
      await queryClient.invalidateQueries({ queryKey: ['project-overview', projectId] })
      setImportOpen(false); selectDocument(result.id); toast.show(`已导入 ${result.operationCount} 个接口`, 'success')
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  const refresh = async () => {
    if (!current) return
    setRefreshing(true)
    try {
      const result = await enterpriseApi.refreshDocument(projectId, current.id)
      await queryClient.invalidateQueries({ queryKey: ['documents', projectId] })
      selectDocument(result.id); toast.show(`已保存文档 v${result.versionNo}`, 'success')
    } catch (err) { toast.show(`更新失败：${(err as Error).message}`, 'error') } finally { setRefreshing(false) }
  }
  const toggle = (id: string) => setSelectedIds((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id])
  return <div className="workspace-embedded">
    <div className="workspace-panel-heading"><div><h2>接口资产</h2><p>文档、接口和最近测试结果集中查看；先选择范围，再进入测试设计。</p></div><button type="button" className="btn-primary" onClick={() => { setError(''); setImportOpen(true) }}>导入接口文档</button></div>
    {docs.isLoading ? <div className="panel-state" role="status">正在加载文档…</div> : docs.isError ? <div className="inline-alert" role="alert">文档加载失败：{docs.error.message}<button type="button" className="surface-link ml-2" onClick={() => docs.refetch()}>重试</button></div> : !current ? <div className="workspace-empty"><strong>此项目还没有接口文档</strong><p>导入 Swagger 2 或 OpenAPI 3 后，可以在这里直接选择接口并创建测试。</p><button type="button" className="btn-primary" onClick={() => setImportOpen(true)}>导入第一份文档</button></div> : <>
      <div className="api-toolbar"><div className="min-w-0"><label className="field-label" htmlFor="api-document-version">当前文档版本</label><select className="field-control" id="api-document-version" value={current.id} onChange={(event) => selectDocument(event.target.value)}>{docs.data?.map((item) => <option key={item.id} value={item.id}>{item.name} · v{item.versionNo} · {item.operationCount} 接口</option>)}</select></div><div className="api-toolbar-meta"><span>{current.operationCount} 个接口</span><span>v{current.versionNo}</span>{current.sourceType === 'url' && <button type="button" className="surface-link" disabled={refreshing} onClick={() => void refresh()}>{refreshing ? '更新中…' : '更新文档'}</button>}{docs.data && docs.data.filter((item) => item.name === current.name).length > 1 && <Link className="surface-link" to={`/documents/${current.id}/compare`}>比较版本 →</Link>}</div></div>
      <div className="api-filters"><input className="field-control" type="search" aria-label="搜索接口" placeholder="搜索路径、名称或 Operation ID" value={search} onChange={(event) => setSearch(event.target.value)} />{search && <button className="api-clear" type="button" aria-label="清空接口搜索" onClick={() => setSearch('')}>×</button>}<select className="field-control" aria-label="筛选 HTTP 方法" value={method} onChange={(event) => setMethod(event.target.value)}><option value="">全部方法</option>{methods.map((item) => <option key={item}>{item}</option>)}</select><select className="field-control" aria-label="筛选 Tag" value={tag} onChange={(event) => setTag(event.target.value)}><option value="">全部 Tag</option>{tags.map((item) => <option key={item}>{item}</option>)}</select><select className="field-control" aria-label="接口分组方式" value={groupBy} onChange={(event) => setGroupBy(event.target.value as typeof groupBy)}><option value="tag">按 Tag 分组</option><option value="method">按方法分组</option></select></div>
      <div className="api-split"><section className="api-catalog" aria-label="接口列表"><div className="api-catalog-head"><span>接口 {filtered.length} / {all.length}</span><label><input type="checkbox" aria-label="选择当前筛选接口" checked={filtered.length > 0 && filtered.every((item) => selectedIds.includes(item.operationId))} onChange={(event) => setSelectedIds((ids) => event.target.checked ? [...new Set([...ids, ...filtered.map((item) => item.operationId)])] : ids.filter((id) => !filtered.some((item) => item.operationId === id)))} />选择当前筛选</label></div>
        {operations.isLoading ? <div className="panel-state" role="status">正在读取接口…</div> : operations.isError ? <div className="inline-alert" role="alert">接口读取失败：{operations.error.message}</div> : !filtered.length ? <div className="panel-state">没有匹配的接口。<button className="surface-link" type="button" onClick={() => { setSearch(''); setMethod(''); setTag('') }}>清空筛选</button></div> : <div className="api-catalog-scroll">{groups.map((group) => <div className="api-group" key={group}><h3>{group}</h3>{shown.filter((item) => (groupBy === 'method' ? item.method : item.tags[0] || '未分组') === group).map((item) => { const result = statusMap.get(operationKey(item)); return <div className="api-row" data-active={selected?.id === item.id} key={item.id}><input type="checkbox" aria-label={`选择 ${item.method} ${item.path}`} checked={selectedIds.includes(item.operationId)} onChange={() => toggle(item.operationId)} /><button type="button" className="api-row-content" onClick={() => setContext({ op: item.id })}><span className="api-row-top"><span className="method-badge" data-method={item.method}>{item.method}</span><span className="api-row-path">{item.path}</span></span><span className="api-row-bottom"><span>{item.summary || item.operationId}</span><span className="operation-result" data-status={result?.status || 'untested'}>{result ? result.status === 'passed' ? '最近通过' : result.status === 'failed' ? '最近异常' : result.status === 'error' ? '执行错误' : '已跳过' : statuses.isLoading ? '加载状态' : '近期未测'}</span></span></button></div> })}</div>)}{visibleCount < filtered.length && <button type="button" className="api-load-more" onClick={() => setVisibleCount((count) => count + 50)}>再显示 {Math.min(50, filtered.length - visibleCount)} 个接口</button>}</div>}</section>
        <aside className="api-inspector" aria-label="接口详情">{selected ? <><div className="api-inspector-head"><span className="method-badge" data-method={selected.method}>{selected.method}</span><h3>{selected.path}</h3><p>{selected.summary || selected.operationId}</p><div className="flex flex-wrap gap-1 mt-2">{selected.tags.map((item) => <span className="api-tag" key={item}>{item}</span>)}</div></div><div className="api-inspector-body"><section><h4>请求参数 <span>{selected.parameters.length}</span></h4>{selected.parameters.length ? selected.parameters.map((parameter) => <div key={`${parameter.in}:${parameter.name}`} className="api-parameter"><code>{parameter.name}</code><span>{parameter.in} · {parameter.type || 'Schema'}{parameter.required ? ' · 必填' : ''}</span>{parameter.description && <small>{parameter.description}</small>}</div>) : <p className="api-empty-line">规范未声明参数</p>}</section><section><h4>响应状态</h4><div className="flex flex-wrap gap-1.5">{Object.keys(selected.responses || {}).map((code) => <span className="status-chip" data-tone={code.startsWith('2') ? 'success' : code.startsWith('5') ? 'danger' : 'neutral'} key={code}>{code}</span>)}</div></section>{selected.requestBody && <details><summary>请求体 Schema</summary><pre>{JSON.stringify(selected.requestBody, null, 2)}</pre></details>}{statusMap.get(operationKey(selected)) && <section><h4>最近测试</h4><Link className="surface-link" to={`/reports/${statusMap.get(operationKey(selected))!.runId}`}>查看关联结果 →</Link></section>}</div></> : <div className="panel-state">选择左侧接口查看参数与最近结果。</div>}</aside></div>
      {selectedOperationIds.length > 0 && <div className="api-selection-bar" role="status"><span>已选 <strong>{selectedOperationIds.length}</strong> 个接口</span><button className="surface-link" type="button" onClick={() => setSelectedIds([])}>清空选择</button><Link to={planUrl} className="btn-primary">以选中接口创建测试 →</Link></div>}
    </>}
    {importOpen && <AppDialog title="导入接口文档" description="支持 OpenAPI 3 与 Swagger 2 的 JSON/YAML；每次导入保留一个版本。" busy={busy} onClose={() => setImportOpen(false)} actions={<><button className="btn-secondary" type="button" onClick={() => setImportOpen(false)} disabled={busy}>取消</button><button className="btn-primary" type="submit" form="workspace-import-form" disabled={busy}>{busy ? '解析中…' : '导入文档'}</button></>}><form id="workspace-import-form" className="space-y-4" noValidate onSubmit={(event) => void importDoc(event)}><div><label className="field-label" htmlFor="workspace-doc-name">文档名称 *</label><input id="workspace-doc-name" className="field-control" value={name} onChange={(event) => setName(event.target.value)} /></div><div><label className="field-label" htmlFor="workspace-doc-source">导入方式</label><select id="workspace-doc-source" className="field-control" value={source} onChange={(event) => setSource(event.target.value as 'url' | 'file')}><option value="url">远程 URL</option><option value="file">本地文件</option></select></div>{source === 'url' ? <div><label className="field-label" htmlFor="workspace-doc-url">Schema URL *</label><input id="workspace-doc-url" className="field-control" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://api.example.com/v3/api-docs" /></div> : <div><label className="field-label" htmlFor="workspace-doc-file">JSON/YAML 文件 *</label><input id="workspace-doc-file" type="file" accept=".json,.yaml,.yml" onChange={(event) => setFile(event.target.files?.[0] || null)} /></div>}{error && <p className="inline-alert" role="alert">{error}</p>}</form></AppDialog>}
  </div>
}
