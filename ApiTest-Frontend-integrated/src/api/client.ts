import type {
  PlanSummary,
  TestPlanConfig,
  RunResponse,
  RunCaseResultDto,
  OverviewMetrics,
  CreateRunRequest,
  AiAnalysisRequest,
  ApiOperationDto,
  SchemaUploadResponse,
} from '../types/api'

const API_BASE = '/api'

async function errorMessage(res: Response): Promise<string> {
  const raw = await res.text()
  try {
    const parsed = JSON.parse(raw)
    if (typeof parsed.error === 'string') return parsed.error
    if (typeof parsed.message === 'string') return parsed.message
  } catch { /* plain-text response */ }
  return raw || `HTTP ${res.status}`
}

export async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(path.startsWith(`${API_BASE}/`) ? path : API_BASE + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  if (!res.ok) {
    throw new Error(await errorMessage(res))
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export const api = {
  // Plans
  listPlans: () => request<PlanSummary[]>('/plans'),
  getPlan: (id: string) => request<TestPlanConfig>(`/plans/${id}`),
  createPlan: (body: TestPlanConfig) =>
    request<{ id: string; name: string; config: TestPlanConfig }>('/plans', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updatePlan: (id: string, body: TestPlanConfig) =>
    request<unknown>(`/plans/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deletePlan: (id: string) =>
    request<void>(`/plans/${id}`, { method: 'DELETE' }),
  copyPlan: (id: string) =>
    request<{ id: string; projectId?: string; documentId?: string }>(`/plans/${id}/copy`, { method: 'POST' }),

  // Runs
  createRun: (body: CreateRunRequest, idempotencyKey?: string) =>
    request<RunResponse>('/runs', { method: 'POST', body: JSON.stringify(body),
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined }),
  getRun: (runId: string) => request<RunResponse>(`/runs/${runId}`),
  getRunConfiguration: (runId: string) => request<TestPlanConfig>(`/runs/${runId}/config`),
  listRuns: (params?: { planId?: string; status?: string; from?: string; to?: string }) => {
    const q = new URLSearchParams()
    if (params?.planId) q.set('planId', params.planId)
    if (params?.status) q.set('status', params.status)
    if (params?.from) q.set('from', params.from)
    if (params?.to) q.set('to', params.to)
    const query = q.toString()
    return request<RunResponse[]>(`/runs${query ? '?' + query : ''}`)
  },

  // Report
  getRunSummary: (runId: string) => request<RunResponse>(`/runs/${runId}/summary`),
  getRunCases: (runId: string, status?: string) =>
    request<RunCaseResultDto[]>(
      `/runs/${runId}/cases${status ? '?status=' + encodeURIComponent(status) : ''}`
    ),
  getArtifactUrl: (runId: string, artifact: string) =>
    `${API_BASE}/runs/${runId}/artifacts/${artifact}`,

  uploadSchema: async (file: File): Promise<SchemaUploadResponse> => {
    const form = new FormData()
    form.append('file', file)
    const res = await fetch(API_BASE + '/schema/upload', {
      method: 'POST',
      body: form,
    })
    if (!res.ok) {
      throw new Error(await errorMessage(res))
    }
    return res.json()
  },

  getSchemaOperations: (fileId: string) =>
    request<ApiOperationDto[]>(`/schema/${encodeURIComponent(fileId)}/operations`),
  getSchemaOperationsFromUrl: (url: string) =>
    request<ApiOperationDto[]>('/schema/operations', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),

  // Overview
  overviewPlans: (params?: { name?: string; status?: string }) => {
    const q = new URLSearchParams()
    if (params?.name) q.set('name', params.name)
    if (params?.status) q.set('status', params.status)
    const query = q.toString()
    return request<PlanSummary[]>(`/overview/plans${query ? '?' + query : ''}`)
  },
  overviewMetrics: (params?: { from?: string; to?: string }) => {
    const q = new URLSearchParams()
    if (params?.from) q.set('from', params.from)
    if (params?.to) q.set('to', params.to)
    const query = q.toString()
    return request<OverviewMetrics>(`/overview/metrics${query ? '?' + query : ''}`)
  },

  /** 后端代理执行复现请求，避免 CORS，支持内网 API */
  reproduce: (body: { method: string; url: string; headers?: Record<string, string>; body?: string }) =>
    request<{ status: number; statusText: string; headers?: Record<string, string>; body: string }>('/reproduce', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  analyzeFailureStream: (
    body: AiAnalysisRequest,
    onChunk: (content: string) => void,
    onDone: () => void,
    onError: (error: string) => void,
  ): AbortController => {
    const controller = new AbortController()
    fetch(API_BASE + '/ai/analyze-failure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          onError(`HTTP ${res.status}`)
          return
        }
        const reader = res.body?.getReader()
        if (!reader) { onError('No stream'); return }
        const decoder = new TextDecoder()
        let buffer = ''
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''
          for (const line of lines) {
            if (line.startsWith('event:done') || line.startsWith('event: done')) {
              onDone()
              return
            }
            if (line.startsWith('event:error') || line.startsWith('event: error')) {
              continue
            }
            if (line.startsWith('data:')) {
              const data = line.slice(5).trim()
              if (!data) continue
              try {
                const parsed = JSON.parse(data)
                if (parsed.content) onChunk(parsed.content)
                if (parsed.error) { onError(parsed.error); return }
              } catch { /* skip non-json */ }
            }
          }
        }
        onDone()
      })
      .catch((err) => {
        if (err.name !== 'AbortError') onError(err.message)
      })
    return controller
  },
}
