/** 与后端 API 一致的类型定义 */

export interface SchemaSource {
  type: 'url' | 'file'
  url?: string
  fileId?: string
}

export interface FilterConfig {
  includePath?: string[]
  includeMethod?: string[]
  includeTag?: string[]
  includeOperationId?: string[]
  excludePath?: string[]
  excludeMethod?: string[]
  excludeTag?: string[]
  excludeOperationId?: string[]
  includePathRegex?: string
  includeMethodRegex?: string
  includeTagRegex?: string
  includeOperationIdRegex?: string
  excludePathRegex?: string
  excludeMethodRegex?: string
  excludeTagRegex?: string
  excludeOperationIdRegex?: string
  includeBy?: string
  excludeBy?: string
  excludeDeprecated?: boolean
}

export interface NetworkConfig {
  headers?: { name: string; value: string }[]
  auth?: string
  proxy?: string
  tlsVerify?: boolean | string
  rateLimit?: string
  maxRedirects?: number
  requestTimeout?: number
  requestCert?: string
  requestCertKey?: string
}

export interface GenerationConfig {
  mode?: 'positive' | 'negative' | 'all'
  maxExamples?: number
  seed?: number
  noShrink?: boolean
  generationDeterministic?: boolean
  generationAllowX00?: boolean
  generationCodec?: string
  generationWithSecurityParameters?: boolean
  generationUniqueInputs?: boolean
  generationDatabase?: string
}

export interface ReportConfig {
  report?: string[]
  reportDir?: string
  reportJunitPath?: string
  reportNdjsonPath?: string
  reportHarPath?: string
  reportVcrPath?: string
  outputSanitize?: boolean
  outputTruncate?: boolean
}

export interface TestPlanConfig {
  id?: string
  projectId?: string
  documentId?: string
  environmentId?: string
  inheritEnvironment?: boolean
  strategyPreset?: string
  name: string
  schema: SchemaSource
  baseUrl?: string
  workers?: number | 'auto'
  phases?: string[]
  suppressHealthCheck?: string[]
  warnings?: 'off' | string[]
  checks?: string[]
  excludeChecks?: string[]
  maxFailures?: number | null
  continueOnFailure?: boolean
  maxResponseTime?: number | null
  waitForSchema?: number
  filters?: FilterConfig
  network?: NetworkConfig
  generation?: GenerationConfig
  report?: ReportConfig
}

export interface PlanSummary {
  planId: string
  projectId?: string
  documentId?: string
  name: string
  schemaSource: string
  baseUrl: string | null
  lastRunAt: string | null
  lastRunId: string | null
  lastRunStatus: string | null
  lastRunStats: { passed: number; failed: number; error: number; skipped?: number } | null
  lastRunDuration: number | null
}

export interface RunStatsDto {
  total: number
  passed: number
  failed: number
  error: number
  skipped: number
}

export interface RunResponse {
  runId: string
  planId: string
  planName: string
  projectId?: string
  generatedCases?: number | null
  status: string
  /** 状态说明：如「测试完成，部分用例未通过」与「执行异常」 */
  statusMessage?: string | null
  startedAt: string | null
  finishedAt: string | null
  durationSeconds: number | null
  phases: unknown
  stats: RunStatsDto | null
  reportDir: string | null
  logTail: string | null
  /** 执行进度 0-100 */
  progressPercent?: number | null
  /** 当前阶段 */
  progressPhase?: string | null
  /** 进度类型 */
  progressType?: 'determinate' | 'indeterminate' | null
  /** 已完成接口数 */
  completedOperations?: number | null
  /** 总接口数 */
  totalOperations?: number | null
  /** 最近一次进度更新时间 */
  lastProgressAt?: string | null
}

export interface CaseFailureDto {
  type?: string
  message?: string
  testCaseIds?: string[]
}

export interface RunCaseResultDto {
  id: string
  operationId?: string
  method: string
  path: string
  status: string
  duration?: number
  check?: string
  failureMessage?: string
  testCaseIds?: string[]
  failures?: CaseFailureDto[]
  request?: { method: string; path: string; headers?: Record<string, string>; body?: string }
  response?: { status?: number; body?: string; headers?: Record<string, string> }
  curl?: string
}

export interface OverviewMetrics {
  totalPlans: number
  totalRuns: number
  totalTests: number
  totalFailures: number
  totalErrors: number
  avgDurationSeconds: number
  trend?: { date: string; runs: number; failures: number }[]
}

export interface CreateRunRequest {
  planId?: string
  config?: TestPlanConfig
}

export interface AiAnalysisRequest {
  method: string
  path: string
  failureMessage: string
  testCaseId?: string
  failureType?: string
}

export interface ApiOperationDto {
  path: string
  method: string
  operationId: string
  summary?: string
  description?: string
  tags?: string[]
  parameters?: { name: string; in: string; required: boolean; type?: string; description?: string }[]
  requestBodyRequired?: boolean
}

export interface SchemaUploadResponse {
  fileId: string
  fileName: string
}
