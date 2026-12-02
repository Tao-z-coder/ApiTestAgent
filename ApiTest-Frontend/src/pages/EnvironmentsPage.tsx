import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import AppDialog from '../components/ui/AppDialog'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'
import type { EnvironmentProfileDto, EnvironmentProfileInput } from '../types/enterprise'

type Field = { name: string; value?: string | null; sensitive?: boolean; configured?: boolean }
type Tab = 'basic' | 'request' | 'auth' | 'advanced'
const kinds: Record<string, string> = { development: '开发', test: '测试', staging: '预发布', production: '生产' }
const authNames: Record<string, string> = { none: '无鉴权', bearer: 'Bearer Token', api_key: 'API Key', basic: 'Basic Auth', custom: '自定义 Header' }
const empty: EnvironmentProfileInput = { name: '', baseUrl: '', description: '', environmentType: 'test', requestTimeout: 5, tlsVerify: true,
  proxyUrl: '', headers: [], variables: [], auth: { type: 'none', headerName: 'X-Api-Key', username: '', secret: '' } }

function FieldRows({ label, value, onChange }: { label: string; value: Field[]; onChange: (fields: Field[]) => void }) {
  const variable = label === '变量'
  const update = (index: number, changed: Partial<Field>) => onChange(value.map((field, position) => position === index ? { ...field, ...changed } : field))
  return <div className="space-y-2">
    {value.map((field, index) => <div className="env-field-row" key={index}>
      <input className="field-control" aria-label={`${label}名称`} placeholder={variable ? 'SERVICE_ID' : 'Accept'} value={field.name} onChange={(event) => update(index, { name: event.target.value })} />
      <input className="field-control" aria-label={`${label}值`} type={field.sensitive ? 'password' : 'text'} placeholder={field.configured && field.sensitive ? '已保存；留空则保留' : '填写值'} value={field.value || ''} onChange={(event) => update(index, { value: event.target.value })} />
      <label className="env-sensitive-toggle"><input type="checkbox" checked={Boolean(field.sensitive)} onChange={(event) => update(index, { sensitive: event.target.checked })} />敏感</label>
      <button type="button" className="btn-secondary" aria-label={`移除${label} ${field.name || index + 1}`} onClick={() => onChange(value.filter((_, position) => position !== index))}>移除</button>
    </div>)}
    <button type="button" className="surface-link text-sm" onClick={() => onChange([...value, { name: '', value: '', sensitive: false }])}>+ 添加{label}</button>
  </div>
}

export default function EnvironmentsPage({ embedded = false }: { embedded?: boolean }) {
  const { projectId, currentProject } = useProject()
  const [params] = useSearchParams()
  const returnDraft = params.get('returnDraft')
  const queryClient = useQueryClient()
  const toast = useToast()
  const query = useQuery({ queryKey: ['environment-profiles', projectId], queryFn: () => enterpriseApi.listEnvironmentProfiles(projectId), enabled: Boolean(projectId) })
  const [selectedId, setSelectedId] = useState('')
  useEffect(() => { if (query.data?.length && !query.data.some((item) => item.id === selectedId)) setSelectedId(query.data[0].id) }, [query.data, selectedId])
  const selected = query.data?.find((item) => item.id === selectedId)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<EnvironmentProfileDto | null>(null)
  const [form, setForm] = useState<EnvironmentProfileInput>(empty)
  const [tab, setTab] = useState<Tab>('basic')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showSecret, setShowSecret] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<EnvironmentProfileDto | null>(null)
  const [probe, setProbe] = useState<Record<string, { reachable: boolean; statusCode?: number; durationMs: number; error?: string }>>({})
  const [probing, setProbing] = useState('')
  const set = (change: Partial<EnvironmentProfileInput>) => setForm((value) => ({ ...value, ...change }))
  const auth = form.auth || { type: 'none' as const }
  const openForm = (item?: EnvironmentProfileDto) => {
    setEditing(item || null); setTab('basic'); setError(''); setShowSecret(false)
    setForm(item ? { name: item.name, baseUrl: item.baseUrl, description: item.description || '', environmentType: item.environmentType,
      requestTimeout: item.requestTimeout ?? 5, tlsVerify: item.tlsVerify, proxyUrl: item.proxyUrl || '',
      headers: item.headers.map((field) => ({ ...field, value: field.value || '' })),
      variables: item.variables.map((field) => ({ ...field, value: field.value || '' })),
      auth: { type: item.authType, headerName: item.authHeaderName || 'X-Api-Key', username: item.authUsername || '', secret: '' } } : empty)
    setOpen(true)
  }
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setError('')
    if (!form.name.trim() || !/^https?:\/\//i.test(form.baseUrl)) { setTab('basic'); setError('请填写名称及有效的 HTTP(S) Base URL'); return }
    if (!form.requestTimeout || form.requestTimeout < .1 || form.requestTimeout > 120) { setTab('advanced'); setError('请求超时应为 0.1–120 秒'); return }
    if (auth.type !== 'none' && !auth.secret && !(editing?.authConfigured && editing.authType === auth.type)) { setTab('auth'); setError('请填写鉴权值'); return }
    setBusy(true)
    try {
      const input = { ...form, name: form.name.trim(), baseUrl: form.baseUrl.trim(),
        headers: (form.headers || []).filter((field) => field.name.trim()), variables: (form.variables || []).filter((field) => field.name.trim()) }
      const saved = editing ? await enterpriseApi.updateEnvironmentProfile(projectId, editing.id, input)
        : await enterpriseApi.createEnvironmentProfile(projectId, input)
      await queryClient.invalidateQueries({ queryKey: ['environment-profiles', projectId] })
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
      await queryClient.invalidateQueries({ queryKey: ['project-overview', projectId] })
      setSelectedId(saved.id); setOpen(false)
      toast.show(editing ? '环境配置已保存' : '测试环境已创建', 'success')
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  const copy = async (item: EnvironmentProfileDto) => {
    setBusy(true)
    try {
      const result = await enterpriseApi.copyEnvironmentProfile(projectId, item.id, `${item.name}（副本）`)
      await queryClient.invalidateQueries({ queryKey: ['environment-profiles', projectId] })
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
      setSelectedId(result.id); toast.show('环境已复制', 'success')
    } catch (err) { toast.show(`复制失败：${(err as Error).message}`, 'error') } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!deleteTarget) return
    setBusy(true); setError('')
    try {
      await enterpriseApi.deleteEnvironmentProfile(projectId, deleteTarget.id)
      await queryClient.invalidateQueries({ queryKey: ['environment-profiles', projectId] })
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
      setDeleteTarget(null); toast.show('环境已删除', 'success')
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  const check = async (item: EnvironmentProfileDto) => {
    setProbing(item.id)
    try { const result = await enterpriseApi.probeEnvironmentProfile(projectId, item.id); setProbe((old) => ({ ...old, [item.id]: result })) }
    catch (err) { setProbe((old) => ({ ...old, [item.id]: { reachable: false, durationMs: 0, error: (err as Error).message } })) }
    finally { setProbing('') }
  }
  const makeDefault = async (item: EnvironmentProfileDto) => {
    setBusy(true)
    try {
      await enterpriseApi.makeDefaultEnvironment(projectId, item.id)
      await queryClient.invalidateQueries({ queryKey: ['environment-profiles', projectId] })
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.show(`已将「${item.name}」设为项目默认环境`, 'success')
    } catch (err) { toast.show(`设置默认环境失败：${(err as Error).message}`, 'error') }
    finally { setBusy(false) }
  }

  return <div className={embedded ? 'workspace-embedded' : 'page-wrap'}>
    {embedded ? <div className="workspace-panel-heading"><div><h2>测试环境</h2><p>在项目内统一管理测试目标、请求默认值与鉴权。</p></div><button className="btn-primary" type="button" onClick={() => openForm()}>新建环境</button></div>
      : <div className="page-header"><div><p className="page-eyebrow">PROJECT / ENVIRONMENTS</p><h1 className="page-title mt-2">测试环境</h1><p className="page-subtitle">当前项目：{currentProject?.name || '请选择项目'}</p></div><div className="flex flex-wrap gap-2">{returnDraft && <Link className="btn-secondary" to={`/plans/new?draft=${encodeURIComponent(returnDraft)}`}>返回计划草稿 →</Link>}<button className="btn-primary" type="button" disabled={!projectId} onClick={() => openForm()}>新建环境</button></div></div>}
    {!projectId ? <div className="panel-state">先<Link className="surface-link" to="/projects">选择项目 →</Link></div>
      : query.isLoading ? <div className="panel-state" role="status">正在加载环境…</div>
      : query.isError ? <div className="inline-alert" role="alert">环境加载失败：{query.error.message}<button className="surface-link ml-2" type="button" onClick={() => query.refetch()}>重试</button></div>
      : !query.data?.length ? <div className="workspace-empty"><strong>先配置测试目标</strong><p>保存 Base URL 与鉴权。创建的第一个环境会自动成为项目默认环境。</p><button className="btn-primary" type="button" onClick={() => openForm()}>添加第一个环境</button></div>
      : <div className="env-layout"><div className="env-list" role="list" aria-label="项目测试环境">{query.data.map((item) => <div role="listitem" key={item.id}><button type="button" className="env-list-item" data-active={item.id === selectedId} onClick={() => setSelectedId(item.id)}><span className="env-list-type" data-type={item.environmentType}>{kinds[item.environmentType]}</span><span className="min-w-0 flex-1"><strong>{item.name} {item.isDefault && <span className="env-default-mark">默认</span>}</strong><small>{item.baseUrl}</small></span><span className="env-list-end">{item.authConfigured ? '已鉴权' : '无鉴权'}</span></button></div>)}</div>
        {selected && <section className="env-detail" aria-label="环境详情"><div className="env-detail-head"><div><p className="page-eyebrow">{kinds[selected.environmentType]}环境 {selected.isDefault ? '· 项目默认' : ''}</p><h3>{selected.name}</h3><p>{selected.description || '暂无说明'}</p></div><div className="flex flex-wrap gap-2">{!selected.isDefault && <button className="btn-secondary" type="button" disabled={busy} onClick={() => void makeDefault(selected)}>设为默认</button>}<button className="btn-secondary" type="button" onClick={() => openForm(selected)}>编辑配置</button><button className="btn-secondary" type="button" disabled={busy} onClick={() => void copy(selected)}>复制</button><button className="btn-secondary" type="button" onClick={() => { setError(''); setDeleteTarget(selected) }}>删除</button></div></div>
          <div className="env-value-grid"><div><span>目标 Base URL</span><strong className="font-mono break-all">{selected.baseUrl}</strong></div><div><span>鉴权</span><strong>{authNames[selected.authType]}{selected.authConfigured ? ' · 已配置' : ''}</strong></div><div><span>请求超时</span><strong>{selected.requestTimeout ?? 5} 秒</strong></div><div><span>TLS 校验</span><strong>{selected.tlsVerify ? '开启' : '关闭'}</strong></div></div>
          <div className="env-detail-foot"><span>默认头 {selected.headers.length} 项 · 变量 {selected.variables.length} 项</span><button className="surface-link" type="button" disabled={Boolean(probing)} onClick={() => void check(selected)}>{probing === selected.id ? '检查中…' : '检查连通性 →'}</button></div>{probe[selected.id] && <p className="env-probe-result" data-ok={probe[selected.id].reachable} role="status">{probe[selected.id].reachable ? `已连接，目标返回 HTTP ${probe[selected.id].statusCode}` : `连接失败：${probe[selected.id].error}`} · {probe[selected.id].durationMs} ms</p>}
        </section>}</div>}
    {open && <AppDialog title={editing ? `编辑环境 · ${editing.name}` : '新建测试环境'} description="鉴权值加密保存在服务器；编辑时留空将保留已有值。" wide busy={busy} onClose={() => setOpen(false)} actions={<><button className="btn-secondary" type="button" disabled={busy} onClick={() => setOpen(false)}>取消</button><button className="btn-primary" type="submit" form="environment-profile-form" disabled={busy}>{busy ? '保存中…' : '保存环境'}</button></>}>
      <form id="environment-profile-form" noValidate onSubmit={(event) => void save(event)}><div className="form-tab-list" role="tablist" aria-label="环境配置部分" onKeyDown={(event) => { const order: Tab[] = ['basic','request','auth','advanced']; const index = order.indexOf(tab); const next = event.key === 'ArrowRight' ? order[(index + 1) % order.length] : event.key === 'ArrowLeft' ? order[(index + order.length - 1) % order.length] : event.key === 'Home' ? order[0] : event.key === 'End' ? order[order.length - 1] : null; if (next) { event.preventDefault(); setTab(next); event.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`)?.focus() } }}>{([['basic','基础'],['request','请求'],['auth','鉴权'],['advanced','高级']] as const).map(([value, label]) => <button role="tab" aria-selected={tab === value} aria-controls="env-config-panel" tabIndex={tab === value ? 0 : -1} data-tab={value} key={value} type="button" className="form-tab" data-active={tab === value} onClick={() => setTab(value)}>{label}</button>)}</div><div id="env-config-panel" role="tabpanel" aria-label={`${{basic:'基础',request:'请求',auth:'鉴权',advanced:'高级'}[tab]}配置`}>
        {tab === 'basic' && <div className="form-grid"><div><label className="field-label" htmlFor="env-name">环境名称 *</label><input id="env-name" className="field-control" value={form.name} onChange={(event) => set({ name: event.target.value })} /></div><div><label className="field-label" htmlFor="env-kind">环境类型</label><select id="env-kind" className="field-control" value={form.environmentType} onChange={(event) => set({ environmentType: event.target.value as EnvironmentProfileInput['environmentType'] })}>{Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><div className="form-span"><label className="field-label" htmlFor="env-url">Base URL *</label><input id="env-url" className="field-control" type="url" value={form.baseUrl} onChange={(event) => set({ baseUrl: event.target.value })} placeholder="https://api.example.com" /></div><div className="form-span"><label className="field-label" htmlFor="env-description">用途说明</label><textarea id="env-description" className="field-control min-h-20 resize-none" value={form.description || ''} onChange={(event) => set({ description: event.target.value })} placeholder="例如：每日接口测试，数据可重置" /></div></div>}
        {tab === 'request' && <div className="space-y-6"><div><h3 className="form-section-heading">默认请求头</h3><p className="text-xs text-slate-500 mb-3">同名计划头可以覆盖环境默认值；鉴权字段自动按敏感值保存。</p><FieldRows label="请求头" value={form.headers || []} onChange={(headers) => set({ headers })} /></div><div className="border-t border-slate-200 pt-5"><h3 className="form-section-heading">环境变量</h3><p className="text-xs text-slate-500 mb-3">可在 Base URL、Header 和鉴权值中引用 ${'{NAME}'}。</p><FieldRows label="变量" value={form.variables || []} onChange={(variables) => set({ variables })} /></div><p className="text-xs text-slate-500">环境级固定 Query 参数暂未开放：当前执行引擎只依据接口 Schema 生成 Query 输入，尚无安全的全局覆盖能力。</p></div>}
        {tab === 'auth' && <div className="space-y-4"><div><label className="field-label" htmlFor="env-auth-type">鉴权方式</label><select id="env-auth-type" className="field-control" value={auth.type} onChange={(event) => set({ auth: { ...auth, type: event.target.value as EnvironmentProfileDto['authType'], secret: '' } })}>{Object.entries(authNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>{(auth.type === 'api_key' || auth.type === 'custom') && <div><label className="field-label" htmlFor="env-auth-header">Header 名称</label><input id="env-auth-header" className="field-control" value={auth.headerName || ''} onChange={(event) => set({ auth: { ...auth, headerName: event.target.value } })} /></div>}{auth.type === 'basic' && <div><label className="field-label" htmlFor="env-auth-user">用户名</label><input id="env-auth-user" className="field-control" autoComplete="username" value={auth.username || ''} onChange={(event) => set({ auth: { ...auth, username: event.target.value } })} /></div>}{auth.type !== 'none' && <div><label className="field-label" htmlFor="env-auth-secret">{auth.type === 'basic' ? '密码' : '密钥或 Token'}</label><div className="flex gap-2"><input id="env-auth-secret" className="field-control" type={showSecret ? 'text' : 'password'} autoComplete="off" value={auth.secret || ''} onChange={(event) => set({ auth: { ...auth, secret: event.target.value } })} placeholder={editing?.authConfigured && editing.authType === auth.type ? '已配置；留空则保留' : '填写鉴权值'} /><button className="btn-secondary" type="button" aria-label={showSecret ? '隐藏鉴权值' : '显示鉴权值'} aria-pressed={showSecret} onClick={() => setShowSecret((value) => !value)}>{showSecret ? '隐藏' : '显示'}</button></div><p className="text-xs text-slate-500 mt-2">环境读取接口不会回传鉴权值。</p></div>}</div>}
        {tab === 'advanced' && <div className="form-grid"><div><label className="field-label" htmlFor="env-timeout">单请求超时（秒）</label><input id="env-timeout" className="field-control" type="number" min="0.1" max="120" step="0.1" value={form.requestTimeout ?? 5} onChange={(event) => set({ requestTimeout: Number(event.target.value) })} /></div><div className="flex items-end"><label className="env-check-row"><input type="checkbox" checked={form.tlsVerify !== false} onChange={(event) => set({ tlsVerify: event.target.checked })} />校验 TLS 证书</label></div><div className="form-span"><label className="field-label" htmlFor="env-proxy">HTTP 代理（可选）</label><input id="env-proxy" className="field-control" type="url" value={form.proxyUrl || ''} onChange={(event) => set({ proxyUrl: event.target.value })} placeholder="http://proxy.example.com:8080" /></div></div>}
        </div>{error && <p className="inline-alert mt-5" role="alert">{error}</p>}
      </form>
    </AppDialog>}
    {deleteTarget && <ConfirmDialog title="删除测试环境" description={`删除「${deleteTarget.name}」后，新运行无法继续引用此环境；历史报告不会改变。`} actionLabel="删除环境" danger busy={busy} error={error} onClose={() => setDeleteTarget(null)} onConfirm={() => void remove()} />}
  </div>
}
