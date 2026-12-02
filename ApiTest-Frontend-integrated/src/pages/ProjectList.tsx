import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { enterpriseApi } from '../api/enterprise'
import { useProject } from '../components/ProjectContext'
import AppDialog from '../components/ui/AppDialog'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'
import { formatDateTime } from '../utils/format'
import type { ProjectDto } from '../types/enterprise'

const LEGACY = '00000000-0000-0000-0000-000000000001'

export default function ProjectList() {
  const { projects, loading, error, refresh, setProjectId } = useProject()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const toast = useToast()
  const [editing, setEditing] = useState<ProjectDto | null>(null)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<ProjectDto | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const save = useMutation({
    mutationFn: () => editing
      ? enterpriseApi.updateProject(editing.id, { name: name.trim(), description: description.trim() })
      : enterpriseApi.createProject({ name: name.trim(), description: description.trim() }),
    onSuccess: async (project) => {
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
      setProjectId(project.id)
      setOpen(false)
      toast.show(editing ? '项目已更新' : '项目已创建', 'success')
      navigate(`/projects/${project.id}`)
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) => enterpriseApi.deleteProject(id),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['projects'] }); toast.show('项目已删除', 'success'); setDeleteTarget(null) },
  })
  const openCreate = () => { setEditing(null); setName(''); setDescription(''); save.reset(); setOpen(true) }
  const openEdit = (project: ProjectDto) => { setEditing(project); setName(project.name); setDescription(project.description || ''); save.reset(); setOpen(true) }

  return <div className="page-wrap">
    <div className="page-header"><div><p className="page-eyebrow">PROJECTS / 系统</p><h1 className="page-title mt-2">系统管理</h1><p className="page-subtitle">以系统文档、环境、计划和执行历史。</p></div><button className="btn-primary" type="button" onClick={openCreate}>创建项目</button></div>
    <section className="card-saas overflow-hidden" aria-labelledby="project-list-heading">
      <div className="panel-heading mb-0 px-5 py-4 border-b border-slate-200"><h2 id="project-list-heading">系统列表</h2><span className="text-xs text-slate-500">{projects.length} 个项目</span></div>
      {loading ? <div className="panel-state" role="status">正在加载项目…</div> : error ? <div className="panel-state" role="alert">项目加载失败：{error} <button className="surface-link" type="button" onClick={refresh}>重试</button></div> : projects.length === 0 ? <div className="panel-state">还没有项目。创建一个项目以开始导入接口文档。</div> :
        <div className="divide-y divide-slate-200">{projects.map((project) => <div key={project.id} className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-slate-50">
          <span className="plan-row-icon" aria-hidden="true">⌁</span><div className="min-w-0 flex-1"><Link to={`/projects/${project.id}`} className="font-semibold text-slate-900 hover:text-brand-500">{project.name}</Link><p className="mt-1 text-xs text-slate-500 break-words">{project.description || '暂无描述'} · 创建于 {formatDateTime(project.createdAt)}</p></div>
          <div className="flex gap-2"><Link className="btn-secondary" to={`/projects/${project.id}`}>进入项目</Link>{project.id !== LEGACY && <><button type="button" className="btn-secondary" onClick={() => openEdit(project)}>编辑</button><button type="button" className="btn-secondary" onClick={() => { setDeleteError(''); setDeleteTarget(project) }}>删除</button></>}</div>
        </div>)}</div>}
    </section>
    {open && <AppDialog title={editing ? '编辑项目' : '创建项目'} description="项目将关联接口文档、环境和测试历史。" onClose={() => setOpen(false)} actions={<><button type="button" className="btn-secondary" onClick={() => setOpen(false)}>取消</button><button type="submit" form="project-form" className="btn-primary" disabled={save.isPending}>{save.isPending ? '保存中…' : editing ? '保存项目' : '创建项目'}</button></>}>
      <form id="project-form" noValidate onSubmit={(event) => { event.preventDefault(); if (name.trim()) save.mutate() }} className="space-y-4"><div><label className="field-label" htmlFor="project-name">项目名称 *</label><input id="project-name" className="field-control" value={name} onChange={(event) => setName(event.target.value)} maxLength={255} /></div><div><label className="field-label" htmlFor="project-description">项目描述</label><textarea id="project-description" className="field-control min-h-24 resize-none" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} /></div>{!name.trim() && <p className="field-error">请输入项目名称</p>}{save.error && <p className="inline-alert" role="alert">{save.error.message}</p>}</form>
    </AppDialog>}
    {deleteTarget && <ConfirmDialog title="删除项目" description={`确认删除「${deleteTarget.name}」？存在关联文档、环境、计划或运行记录时服务端会拒绝。`} actionLabel="删除项目" danger busy={remove.isPending} error={deleteError} onClose={() => setDeleteTarget(null)} onConfirm={async () => { try { await remove.mutateAsync(deleteTarget.id) } catch (err) { setDeleteError((err as Error).message) } }} />}
  </div>
}
