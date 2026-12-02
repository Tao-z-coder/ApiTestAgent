export interface ProjectDto {
  id: string
  name: string
  description?: string | null
  defaultEnvironmentId?: string | null
  createdAt: string
  updatedAt: string
}

export interface ProjectOverview {
  documentCount: number
  operationCount: number
  environmentCount: number
  planCount: number
  runCount: number
  failedRunCount: number
  generatedCaseCount: number
  defectCount: number
  openDefectCount: number
}

export interface DocumentDto {
  id: string
  projectId: string
  name: string
  versionNo: number
  sourceType: 'url' | 'file'
  sourceUrl?: string | null
  fileId: string
  checksum: string
  parseStatus: string
  parseError?: string | null
  operationCount: number
  createdAt: string
}

export interface OperationDetail {
  id: string
  documentId: string
  method: string
  path: string
  operationId: string
  summary?: string | null
  description?: string | null
  tags: string[]
  parameters: Array<{ name: string; in: string; required: boolean; type?: string | null; description?: string | null }>
  requestBody?: Record<string, unknown> | null
  responses?: Record<string, unknown> | null
  raw?: Record<string, unknown> | null
}

export interface OperationStatusDto {
  method: string
  path: string
  status: string
  runId: string
  caseId: string
  startedAt?: string | null
}

export interface EnvironmentDto {
  id: string
  projectId: string
  name: string
  baseUrl: string
  createdAt: string
  updatedAt: string
}

export interface EnvironmentProfileDto extends EnvironmentDto {
  description?: string | null
  environmentType: 'development' | 'test' | 'staging' | 'production'
  requestTimeout?: number | null
  tlsVerify: boolean
  proxyUrl?: string | null
  headers: Array<{ name: string; value?: string | null; sensitive: boolean; configured: boolean }>
  variables: Array<{ name: string; value?: string | null; sensitive: boolean; configured: boolean }>
  authType: 'none' | 'bearer' | 'api_key' | 'basic' | 'custom'
  authHeaderName?: string | null
  authUsername?: string | null
  authConfigured: boolean
  isDefault: boolean
}

export interface EnvironmentProfileInput {
  name: string
  baseUrl: string
  description?: string
  environmentType?: EnvironmentProfileDto['environmentType']
  requestTimeout?: number
  tlsVerify?: boolean
  proxyUrl?: string
  headers?: Array<{ name: string; value?: string | null; sensitive?: boolean }>
  variables?: Array<{ name: string; value?: string | null; sensitive?: boolean }>
  auth?: { type: EnvironmentProfileDto['authType']; headerName?: string; username?: string; secret?: string }
}

export interface PlanDraftDto {
  id: string
  projectId: string
  name?: string | null
  stepNo: number
  config: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface AiJobDto {
  id: string
  runId: string
  caseId: string
  status: 'queued' | 'running' | 'completed' | 'error'
  model: string
  resultMarkdown?: string | null
  errorMessage?: string | null
  createdAt: string
  finishedAt?: string | null
}

export interface DefectDto {
  id: string
  projectId: string
  planId: string
  runId: string
  caseId: string
  fingerprint: string
  title: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  status: 'open' | 'investigating' | 'resolved' | 'verified' | 'reopened'
  failureSummary: string
  latestRunId?: string | null
  createdAt: string
  updatedAt: string
  occurrences: Array<{ id: string; runId: string; caseId: string; createdAt: string }>
}
