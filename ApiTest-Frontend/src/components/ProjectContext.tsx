import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { enterpriseApi } from '../api/enterprise'
import type { ProjectDto } from '../types/enterprise'

type ContextValue = {
  projects: ProjectDto[]
  projectId: string
  currentProject?: ProjectDto
  setProjectId: (id: string) => void
  loading: boolean
  error: string | null
  refresh: () => void
}

const ProjectContext = createContext<ContextValue | null>(null)

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projectId, updateProjectId] = useState(() => {
    try { return window.localStorage.getItem('apitest.currentProject') || '' } catch { return '' }
  })
  const query = useQuery({ queryKey: ['projects'], queryFn: enterpriseApi.listProjects, staleTime: 5000 })
  const projects = query.data ?? []

  useEffect(() => {
    if (!projects.length) return
    if (!projects.some((project) => project.id === projectId)) updateProjectId(projects[0].id)
  }, [projects, projectId])

  const setProjectId = (id: string) => {
    updateProjectId(id)
    try { window.localStorage.setItem('apitest.currentProject', id) } catch { /* storage optional */ }
  }
  const currentProject = projects.find((project) => project.id === projectId)
  const value = useMemo<ContextValue>(() => ({
    projects, projectId, currentProject, setProjectId,
    loading: query.isLoading, error: query.error?.message || null,
    refresh: () => { void query.refetch() },
  }), [projects, projectId, currentProject, query.isLoading, query.error, query.refetch])
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
}

export function useProject() {
  const value = useContext(ProjectContext)
  if (!value) throw new Error('ProjectProvider is required')
  return value
}
