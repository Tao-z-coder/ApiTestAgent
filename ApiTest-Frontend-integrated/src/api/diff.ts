import { request } from './client';
import type {
  RepositoryDto,
  CreateRepoRequest,
  CreateAnalysisRequest,
  AnalysisResponse,
  FileTreeNode,
  ChangeFileDto,
  ChangeClassDto,
  ChangeMethodDto,
  ApiChangeDto,
  AnalysisProgress,
} from '../types/diff';

// ============================================================
// 仓库管理 API
// ============================================================

export async function getRepositories(): Promise<RepositoryDto[]> {
  return request<RepositoryDto[]>('/api/repositories');
}

export async function getRepository(id: string): Promise<RepositoryDto> {
  return request<RepositoryDto>(`/api/repositories/${id}`);
}

export async function createRepository(req: CreateRepoRequest): Promise<RepositoryDto> {
  return request<RepositoryDto>('/api/repositories', {
    method: 'POST',
    body: JSON.stringify(req),
  });
}

export async function updateRepository(id: string, req: CreateRepoRequest): Promise<RepositoryDto> {
  return request<RepositoryDto>(`/api/repositories/${id}`, {
    method: 'PUT',
    body: JSON.stringify(req),
  });
}

export async function deleteRepository(id: string): Promise<void> {
  await request<void>(`/api/repositories/${id}`, { method: 'DELETE' });
}

export async function cloneRepository(id: string): Promise<RepositoryDto> {
  return request<RepositoryDto>(`/api/repositories/${id}/clone`, { method: 'POST' });
}

export async function syncRepository(id: string): Promise<RepositoryDto> {
  return request<RepositoryDto>(`/api/repositories/${id}/sync`, { method: 'POST' });
}

// ============================================================
// 分析 API
// ============================================================

export async function triggerAnalysis(req: CreateAnalysisRequest): Promise<AnalysisResponse> {
  return request<AnalysisResponse>('/api/analysis', {
    method: 'POST',
    body: JSON.stringify(req),
  });
}

export async function getAnalysis(id: string): Promise<AnalysisResponse> {
  return request<AnalysisResponse>(`/api/analysis/${id}`);
}

export async function getAnalysisList(params?: {
  repoId?: string;
  status?: string;
}): Promise<AnalysisResponse[]> {
  const searchParams = new URLSearchParams();
  if (params?.repoId) searchParams.set('repoId', params.repoId);
  if (params?.status) searchParams.set('status', params.status);
  const qs = searchParams.toString();
  return request<AnalysisResponse[]>(`/api/analysis${qs ? `?${qs}` : ''}`);
}

// ============================================================
// 变更查询 API
// ============================================================

export async function getChangedFiles(analysisId: string): Promise<FileTreeNode[]> {
  return request<FileTreeNode[]>(`/api/analysis/${analysisId}/files`);
}

export async function getFileDetail(analysisId: string, fileId: string): Promise<ChangeFileDto> {
  return request<ChangeFileDto>(`/api/analysis/${analysisId}/files/${fileId}`);
}

export async function getChangedClasses(analysisId: string): Promise<ChangeClassDto[]> {
  return request<ChangeClassDto[]>(`/api/analysis/${analysisId}/classes`);
}

export async function getChangedMethods(
  analysisId: string,
  opts?: { isApiEndpoint?: boolean }
): Promise<ChangeMethodDto[]> {
  const qs = opts?.isApiEndpoint ? '?isApiEndpoint=true' : '';
  return request<ChangeMethodDto[]>(`/api/analysis/${analysisId}/methods${qs}`);
}

export async function getApiChanges(analysisId: string): Promise<ApiChangeDto[]> {
  return request<ApiChangeDto[]>(`/api/analysis/${analysisId}/api-changes`);
}

// ============================================================
// SSE 进度流
// ============================================================

export function streamAnalysisProgress(
  analysisId: string,
  onProgress: (p: AnalysisProgress) => void,
  onDone: () => void,
  onError: (err: Error) => void
): () => void {
  const eventSource = new EventSource(`/api/analysis/${analysisId}/progress`);

  eventSource.addEventListener('progress', (event) => {
    try {
      const data = JSON.parse(event.data) as AnalysisProgress;
      onProgress(data);
      if (data.status === 'COMPLETED' || data.status === 'FAILED') {
        eventSource.close();
        onDone();
      }
    } catch {
      // ignore parse errors
    }
  });

  eventSource.onerror = () => {
    eventSource.close();
    onError(new Error('SSE 连接中断'));
  };

  return () => eventSource.close();
}
