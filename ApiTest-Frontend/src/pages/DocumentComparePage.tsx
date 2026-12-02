import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import type { OperationDetail } from '../types/enterprise'

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`
  return JSON.stringify(value)
}

function changedFields(before: OperationDetail, now: OperationDetail) {
  const fields: Array<[string, keyof OperationDetail]> = [
    ['Operation ID', 'operationId'], ['摘要', 'summary'], ['描述', 'description'],
    ['Tag', 'tags'], ['参数', 'parameters'], ['Request Body', 'requestBody'], ['响应 Schema', 'responses'],
  ]
  const changed = fields.filter(([, key]) => canonical(before[key]) !== canonical(now[key])).map(([label]) => label)
  if (canonical(before.raw) !== canonical(now.raw) && !changed.length) changed.push('其他接口定义')
  return changed
}

export default function DocumentComparePage() {
  const { documentId = '' } = useParams()
  const { projectId, currentProject } = useProject()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const documents = useQuery({ queryKey: ['documents', projectId], queryFn: () => enterpriseApi.listDocuments(projectId), enabled: Boolean(projectId) })
  const current = documents.data?.find((item) => item.id === documentId)
  const versions = (documents.data ?? []).filter((item) => item.name === current?.name && item.id !== current?.id)
  const withId = versions.some((item) => item.id === params.get('with')) ? params.get('with')! :
    [...versions].sort((a, b) => Math.abs(a.versionNo - (current?.versionNo || 0)) - Math.abs(b.versionNo - (current?.versionNo || 0)))[0]?.id || ''
  const prior = versions.find((item) => item.id === withId)
  const currentOps = useQuery({ queryKey: ['operations', projectId, documentId], queryFn: () => enterpriseApi.listOperations(projectId, documentId), enabled: Boolean(projectId && documentId && current) })
  const priorOps = useQuery({ queryKey: ['operations', projectId, withId], queryFn: () => enterpriseApi.listOperations(projectId, withId), enabled: Boolean(projectId && withId) })
  const rows = useMemo(() => {
    const oldMap = new Map((priorOps.data ?? []).map((item) => [`${item.method} ${item.path}`, item]))
    const newMap = new Map((currentOps.data ?? []).map((item) => [`${item.method} ${item.path}`, item]))
    return [...new Set([...oldMap.keys(), ...newMap.keys()])].sort().map((key) => {
      const before = oldMap.get(key)
      const now = newMap.get(key)
      const fields = before && now ? changedFields(before, now) : []
      return { key, before, now, fields, kind: !before ? '新增' : !now ? '删除' : fields.length ? '修改' : '未变化' }
    })
  }, [currentOps.data, priorOps.data])
  const visible = rows.filter((item) => (!filter || item.kind === filter) && item.key.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
  const count = (kind: string) => rows.filter((item) => item.kind === kind).length
  return <div className="page-wrap"><div className="page-header"><div><Link className="surface-link text-xs" to={`/documents/${documentId}`}>← 返回文档详情</Link><p className="page-eyebrow mt-4">SCHEMA DIFF / 版本对比</p><h1 className="page-title mt-1">文档版本对比</h1><p className="page-subtitle">{currentProject?.name || '请选择项目'} · {current?.name || '正在加载文档'}。按 Method 与 Path 对齐接口，比较参数、请求体和响应定义。</p></div></div>
    {documents.isError ? <div role="alert" className="inline-alert">文档加载失败：{documents.error.message}</div> : documents.isLoading ? <div className="card-saas panel-state" role="status">正在读取文档版本…</div> : !current ? <div className="card-saas panel-state" role="alert">文档不存在或不属于当前项目。</div> : !prior ? <div className="card-saas panel-state">此文档只有一个版本，更新文档后可比较。<Link className="surface-link" to={`/documents/${documentId}`}>返回文档 →</Link></div> : <><section className="card-saas p-5"><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><span className="field-label">当前版本</span><p className="font-semibold text-sm">v{current.versionNo} · {current.operationCount} 接口</p></div><div><label className="field-label" htmlFor="compare-version">对比版本</label><select id="compare-version" className="field-control" value={withId} onChange={(event) => setParams({ with: event.target.value })}>{versions.map((item) => <option key={item.id} value={item.id}>v{item.versionNo} · {item.operationCount} 接口</option>)}</select></div></div></section>
      <section className="metric-grid mt-5" aria-label="文档差异"><div className="metric-card" data-tone="success"><span className="metric-card-label">新增接口</span><strong>{count('新增')}</strong></div><div className="metric-card" data-tone="warning"><span className="metric-card-label">修改接口</span><strong>{count('修改')}</strong></div><div className="metric-card" data-tone="danger"><span className="metric-card-label">删除接口</span><strong>{count('删除')}</strong></div><div className="metric-card"><span className="metric-card-label">未变化</span><strong>{count('未变化')}</strong></div></section>
      <section className="card-saas mt-5 overflow-hidden"><div className="panel-heading mb-0 px-5 py-4 border-b border-slate-200 flex-wrap"><div><p className="panel-eyebrow">OPERATION DIFF</p><h2>接口变化 <span className="text-sm font-normal text-slate-500">{visible.length}</span></h2></div><div className="flex flex-wrap gap-2"><input type="search" className="field-control !w-auto" aria-label="搜索版本差异" placeholder="搜索 Method 或 Path" value={search} onChange={(event) => setSearch(event.target.value)} /><select className="field-control !w-auto" aria-label="筛选差异类型" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="">全部变化</option>{['新增', '修改', '删除', '未变化'].map((value) => <option key={value}>{value}</option>)}</select></div></div>{currentOps.isLoading || priorOps.isLoading ? <div className="panel-state" role="status">正在比较接口定义…</div> : currentOps.isError || priorOps.isError ? <div className="panel-state" role="alert">接口定义读取失败。请刷新重试。</div> : !visible.length ? <div className="panel-state">没有匹配的接口变化。</div> : <div className="divide-y divide-slate-200">{visible.map((item) => <div key={item.key} className="px-5 py-3"><div className="flex flex-wrap items-center gap-3"><span className="status-chip" data-tone={item.kind === '新增' ? 'success' : item.kind === '删除' ? 'danger' : item.kind === '修改' ? 'warning' : 'neutral'}>{item.kind}</span><span className="font-mono text-xs break-all">{item.key}</span><span className="text-xs text-slate-500">{item.fields.join('、')}</span></div>{item.kind === '修改' && <details className="mt-2"><summary className="surface-link text-xs cursor-pointer">查看变化字段</summary><div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-3">{item.fields.map((field) => <div key={field} className="rounded-lg border border-slate-200 p-3 min-w-0"><strong className="text-xs">{field}</strong><pre className="mt-2 text-xs max-h-48 overflow-auto whitespace-pre-wrap break-all">旧：{canonical(item.before?.[field === 'Operation ID' ? 'operationId' : field === '摘要' ? 'summary' : field === '描述' ? 'description' : field === 'Tag' ? 'tags' : field === '参数' ? 'parameters' : field === 'Request Body' ? 'requestBody' : field === '响应 Schema' ? 'responses' : 'raw'])}\n新：{canonical(item.now?.[field === 'Operation ID' ? 'operationId' : field === '摘要' ? 'summary' : field === '描述' ? 'description' : field === 'Tag' ? 'tags' : field === '参数' ? 'parameters' : field === 'Request Body' ? 'requestBody' : field === '响应 Schema' ? 'responses' : 'raw'])}</pre></div>)}</div></details>}</div>)}</div>}</section><p className="mt-3 text-xs text-slate-500">此比较基于保存的文档版本和接口定义；JSON/YAML 键顺序不会算作变化。跨接口引用和全局组件的间接影响尚未展开。</p></>}
  </div>
}
