export interface RepositoryDto {
  id: string;
  name: string;
  description?: string;
  repoUrl: string;
  platform: 'GITLAB' | 'GITHUB' | 'LOCAL';
  platformId?: string;
  defaultBranch: string;
  authType?: string;
  apiBaseUrl?: string;
  localPath?: string;
  status: string;
  microserviceName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRepoRequest {
  name: string;
  description?: string;
  repoUrl: string;
  platform: string;
  platformId?: string;
  defaultBranch?: string;
  authType?: string;
  credential?: string;
  apiBaseUrl?: string;
  microserviceName?: string;
}

export interface CreateAnalysisRequest {
  repoId: string;
  analysisType: string;
  fromRef: string;
  toRef: string;
  prId?: string;
  fileExts?: string[];
}

export interface AnalysisResponse {
  id: string;
  repoId: string;
  analysisType: string;
  status: string;
  fromRef: string;
  toRef: string;
  prId?: string;
  summary: AnalysisSummary;
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number;
  errorMessage?: string;
}

export interface AnalysisSummary {
  totalFiles: number;
  addedFiles: number;
  modifiedFiles: number;
  deletedFiles: number;
  totalChanges: number;
}

export interface FileTreeNode {
  name: string;
  path: string;
  isDirectory: boolean;
  changeType?: string;
  fileId?: string;
  language?: string;
  additions?: number;
  deletions?: number;
  children?: FileTreeNode[];
}

export interface ChangeFileDto {
  id: string;
  filePath: string;
  fileName: string;
  packagePath?: string;
  changeType: string;
  oldFilePath?: string;
  moduleName?: string;
  language: string;
  additions?: number;
  deletions?: number;
  beforeContent?: string;
  afterContent?: string;
  diffPatch?: string;
}

export interface ChangeClassDto {
  id: string;
  fileId?: string;
  className: string;
  fullQualifiedName?: string;
  classType?: string;
  changeType: string;
  packageName?: string;
  moduleName?: string;
  superClass?: string;
  interfaces?: string[];
  annotations?: string[];
  beforeCode?: string;
  afterCode?: string;
  semEntityId?: string;
}

export interface ChangeMethodDto {
  id: string;
  fileId?: string;
  classId?: string;
  className?: string;
  methodName: string;
  fullSignature?: string;
  returnType?: string;
  parameterTypes?: string[];
  changeType: string;
  changeSubtype?: string;
  isApiEndpoint: boolean;
  httpMethod?: string;
  apiPath?: string;
  beforeCode?: string;
  afterCode?: string;
  semEntityId?: string;
  annotations?: string[];
}

export interface ApiChangeDto {
  methodId: string;
  className?: string;
  methodName: string;
  httpMethod?: string;
  apiPath?: string;
  changeType: string;
  fullSignature?: string;
  moduleName?: string;
  microserviceName?: string;
}

export interface AnalysisProgress {
  analysisId: string;
  status: string;
  phase: string;
  progressPercent: number;
  message: string;
}

export interface PrResponse {
  id: string;
  repoId: string;
  platform: string;
  prNumber: string;
  title: string;
  description?: string;
  authorName?: string;
  sourceBranch: string;
  targetBranch: string;
  sourceCommit?: string;
  targetCommit?: string;
  state: string;
  webUrl?: string;
}

export interface BranchInfo {
  name: string;
  isDefault: boolean;
  lastCommitSha?: string;
  lastCommitDate?: string;
}

export interface TagInfo {
  name: string;
  commitSha?: string;
}

export interface CommitInfo {
  sha: string;
  message: string;
  authorName: string;
  authorEmail: string;
  date: string;
}
