import { request } from './client'
import type { PlanSummary, RunResponse, TestPlanConfig } from '../types/api'
import type { ProjectDto, ProjectOverview, DocumentDto, OperationDetail, OperationStatusDto, EnvironmentDto, EnvironmentProfileDto, EnvironmentProfileInput, PlanDraftDto, AiJobDto, DefectDto } from '../types/enterprise'

export const enterpriseApi = {
  listProjects: () => request<ProjectDto[]>('/projects'),
  getProject: (id: string) => request<ProjectDto>(`/projects/${id}`),
  createProject: (input: { name: string; description?: string }) => request<ProjectDto>('/projects', { method: 'POST', body: JSON.stringify(input) }),
  updateProject: (id: string, input: { name: string; description?: string }) => request<ProjectDto>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteProject: (id: string) => request<void>(`/projects/${id}`, { method: 'DELETE' }),
  projectOverview: (id: string) => request<ProjectOverview>(`/projects/${id}/overview`),
  listDocuments: (projectId: string) => request<DocumentDto[]>(`/projects/${projectId}/documents`),
  getDocument: (projectId: string, documentId: string) => request<DocumentDto>(`/projects/${projectId}/documents/${documentId}`),
  importDocumentUrl: (projectId: string, input: { name: string; url: string }) => request<DocumentDto>(`/projects/${projectId}/documents/import-url`, { method: 'POST', body: JSON.stringify(input) }),
  refreshDocument: (projectId: string, documentId: string) => request<DocumentDto>(`/projects/${projectId}/documents/${documentId}/refresh`, { method: 'POST' }),
  listOperations: (projectId: string, documentId: string) => request<OperationDetail[]>(`/projects/${projectId}/documents/${documentId}/operations`),
  getOperation: (projectId: string, documentId: string, operationId: string) => request<OperationDetail>(`/projects/${projectId}/documents/${documentId}/operations/${operationId}`),
  operationStatus: (projectId: string) => request<OperationStatusDto[]>(`/projects/${projectId}/operation-status`),
  listEnvironments: (projectId: string) => request<EnvironmentDto[]>(`/projects/${projectId}/environments`),
  createEnvironment: (projectId: string, input: { name: string; baseUrl: string }) => request<EnvironmentDto>(`/projects/${projectId}/environments`, { method: 'POST', body: JSON.stringify(input) }),
  updateEnvironment: (projectId: string, id: string, input: { name: string; baseUrl: string }) => request<EnvironmentDto>(`/projects/${projectId}/environments/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteEnvironment: (projectId: string, id: string) => request<void>(`/projects/${projectId}/environments/${id}`, { method: 'DELETE' }),
  listEnvironmentProfiles: (projectId: string) => request<EnvironmentProfileDto[]>(`/projects/${projectId}/environment-profiles`),
  getEnvironmentProfile: (projectId: string, id: string) => request<EnvironmentProfileDto>(`/projects/${projectId}/environment-profiles/${id}`),
  createEnvironmentProfile: (projectId: string, input: EnvironmentProfileInput) => request<EnvironmentProfileDto>(`/projects/${projectId}/environment-profiles`, { method: 'POST', body: JSON.stringify(input) }),
  updateEnvironmentProfile: (projectId: string, id: string, input: EnvironmentProfileInput) => request<EnvironmentProfileDto>(`/projects/${projectId}/environment-profiles/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  copyEnvironmentProfile: (projectId: string, id: string, name: string) => request<EnvironmentProfileDto>(`/projects/${projectId}/environment-profiles/${id}/copy`, { method: 'POST', body: JSON.stringify({ name }) }),
  makeDefaultEnvironment: (projectId: string, id: string) => request<EnvironmentProfileDto>(`/projects/${projectId}/environment-profiles/${id}/default`, { method: 'PUT' }),
  probeEnvironmentProfile: (projectId: string, id: string) => request<{ reachable: boolean; statusCode?: number; durationMs: number; error?: string }>(`/projects/${projectId}/environment-profiles/${id}/probe`, { method: 'POST' }),
  deleteEnvironmentProfile: (projectId: string, id: string) => request<void>(`/projects/${projectId}/environment-profiles/${id}`, { method: 'DELETE' }),
  listPlans: (projectId: string) => request<PlanSummary[]>(`/projects/${projectId}/plans`),
  createPlan: (projectId: string, config: TestPlanConfig) => request<{ id: string; projectId: string; documentId: string }>(`/projects/${projectId}/plans`, { method: 'POST', body: JSON.stringify(config) }),
  listRuns: (projectId: string) => request<RunResponse[]>(`/projects/${projectId}/runs`),
  listDrafts: (projectId: string) => request<PlanDraftDto[]>(`/projects/${projectId}/drafts`),
  getDraft: (projectId: string, id: string) => request<PlanDraftDto>(`/projects/${projectId}/drafts/${id}`),
  createDraft: (projectId: string, input: { name: string; stepNo: number; config: Record<string, unknown> }) => request<PlanDraftDto>(`/projects/${projectId}/drafts`, { method: 'POST', body: JSON.stringify(input) }),
  updateDraft: (projectId: string, id: string, input: { name: string; stepNo: number; config: Record<string, unknown> }) => request<PlanDraftDto>(`/projects/${projectId}/drafts/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteDraft: (projectId: string, id: string) => request<void>(`/projects/${projectId}/drafts/${id}`, { method: 'DELETE' }),
  aiStatus: () => request<{ baseUrl: string; model: string; keyConfigured: boolean }>('/ai/status'),
  listAiJobs: (projectId: string) => request<AiJobDto[]>(`/ai/jobs?projectId=${encodeURIComponent(projectId)}`),
  getAiJob: (id: string) => request<AiJobDto>(`/ai/jobs/${id}`),
  startAiJob: (runId: string, caseId: string) => request<AiJobDto>('/ai/jobs', { method: 'POST', body: JSON.stringify({ runId, caseId }) }),
  listDefects: (projectId: string) => request<DefectDto[]>(`/projects/${projectId}/defects`),
  saveDefect: (projectId: string, runId: string, caseId: string) => request<DefectDto>(`/projects/${projectId}/defects`, { method: 'POST', body: JSON.stringify({ runId, caseId }) }),
  getDefect: (id: string) => request<DefectDto>(`/defects/${id}`),
  updateDefect: (id: string, input: { status?: string; severity?: string }) => request<DefectDto>(`/defects/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  retestDefect: (id: string) => request<RunResponse>(`/defects/${id}/retest`, { method: 'POST' }),
  verifyDefect: (id: string, runId: string) => request<DefectDto>(`/defects/${id}/verify`, { method: 'POST', body: JSON.stringify({ runId }) }),
}

export async function uploadProjectDocument(projectId: string, file: File, name: string): Promise<DocumentDto> {
  const body = new FormData()
  body.append('file', file)
  if (name.trim()) body.append('name', name.trim())
  const response = await fetch(`/api/projects/${projectId}/documents/upload`, { method: 'POST', body })
  if (!response.ok) {
    const raw = await response.text()
    let message = raw
    try { const parsed = JSON.parse(raw); message = parsed.error || parsed.message || raw } catch { /* plain text */ }
    throw new Error(message || `HTTP ${response.status}`)
  }
  return response.json()
}
