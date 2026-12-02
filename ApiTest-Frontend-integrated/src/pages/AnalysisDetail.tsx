import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  getAnalysis,
  getChangedFiles,
  getChangedClasses,
  getChangedMethods,
  getApiChanges,
  getFileDetail,
  streamAnalysisProgress,
} from '../api/diff';
import type { AnalysisProgress, FileTreeNode, ChangeFileDto } from '../types/diff';

type Tab = 'files' | 'classes' | 'methods' | 'api' | 'tree';

export default function AnalysisDetail() {
  const { analysisId } = useParams<{ analysisId: string }>();
  const [activeTab, setActiveTab] = useState<Tab>('files');
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<ChangeFileDto | null>(null);
  const [expandedClass, setExpandedClass] = useState<string | null>(null);
  const [expandedMethod, setExpandedMethod] = useState<string | null>(null);

  const { data: analysis } = useQuery({
    queryKey: ['analysis', analysisId],
    queryFn: () => getAnalysis(analysisId!),
    enabled: !!analysisId,
  });

  const { data: files } = useQuery({
    queryKey: ['analysis', analysisId, 'files'],
    queryFn: () => getChangedFiles(analysisId!),
    enabled: !!analysisId && analysis?.status === 'COMPLETED',
  });

  const { data: classes } = useQuery({
    queryKey: ['analysis', analysisId, 'classes'],
    queryFn: () => getChangedClasses(analysisId!),
    enabled: !!analysisId && analysis?.status === 'COMPLETED',
  });

  const { data: methods } = useQuery({
    queryKey: ['analysis', analysisId, 'methods'],
    queryFn: () => getChangedMethods(analysisId!),
    enabled: !!analysisId && analysis?.status === 'COMPLETED',
  });

  const { data: apiChanges } = useQuery({
    queryKey: ['analysis', analysisId, 'api-changes'],
    queryFn: () => getApiChanges(analysisId!),
    enabled: !!analysisId && analysis?.status === 'COMPLETED',
  });

  // SSE progress
  useEffect(() => {
    if (!analysisId || analysis?.status === 'COMPLETED' || analysis?.status === 'FAILED') return;

    const cleanup = streamAnalysisProgress(
      analysisId,
      (p) => setProgress(p),
      () => {},
      () => {}
    );
    return cleanup;
  }, [analysisId, analysis?.status]);

  const handleSelectFile = useCallback(async (node: FileTreeNode) => {
    if (node.isDirectory || !node.fileId) return;
    setSelectedFileId(node.fileId);
    try {
      const detail = await getFileDetail(analysisId!, node.fileId);
      setSelectedFile(detail);
    } catch {
      setSelectedFile(null);
    }
  }, [analysisId]);

  if (!analysis) {
    return <div className="p-8 text-slate-400">加载中...</div>;
  }

  const isRunning = analysis.status === 'QUEUED' || analysis.status === 'RUNNING';

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* 头部信息 */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white mb-2">分析详情</h1>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-slate-400 font-mono">{analysisId?.substring(0, 8)}...</span>
          <span className={`px-2 py-0.5 rounded-full text-xs ${
            analysis.status === 'COMPLETED' ? 'bg-green-500/20 text-green-400' :
            analysis.status === 'RUNNING' || analysis.status === 'QUEUED' ? 'bg-blue-500/20 text-blue-400' :
            'bg-red-500/20 text-red-400'
          }`}>
            {analysis.status}
          </span>
          <span className="text-slate-500">{analysis.analysisType}</span>
        </div>
        <div className="text-xs text-slate-500 font-mono mt-1">
          {analysis.fromRef} → {analysis.toRef}
        </div>
      </div>

      {/* 进度条 (运行中) */}
      {isRunning && progress && (
        <div className="mb-6 p-4 bg-slate-800/50 border border-slate-700/50 rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-slate-300">{progress.phase}</span>
            <span className="text-sm text-green-400">{progress.progressPercent}%</span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-2">
            <div
              className="bg-green-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${progress.progressPercent}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 mt-2">{progress.message}</p>
        </div>
      )}

      {/* 统计摘要 */}
      {analysis.summary && (
        <div className="grid grid-cols-5 gap-4 mb-6">
          {[
            { label: '总文件', value: analysis.summary.totalFiles, color: 'text-white' },
            { label: '新增', value: analysis.summary.addedFiles, color: 'text-green-400' },
            { label: '修改', value: analysis.summary.modifiedFiles, color: 'text-yellow-400' },
            { label: '删除', value: analysis.summary.deletedFiles, color: 'text-red-400' },
            { label: '实体变更', value: analysis.summary.totalChanges, color: 'text-blue-400' },
          ].map((stat) => (
            <div key={stat.label} className="p-4 bg-slate-800/50 border border-slate-700/50 rounded-xl text-center">
              <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
              <div className="text-xs text-slate-500 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 切换 */}
      <div className="flex gap-1 mb-6 border-b border-slate-700">
        {[
          { key: 'files', label: '文件变更' },
          { key: 'classes', label: '类变更' },
          { key: 'methods', label: '方法变更' },
          { key: 'api', label: 'API 变更' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as Tab)}
            className={`px-4 py-2 text-sm transition-colors ${
              activeTab === tab.key
                ? 'text-green-400 border-b-2 border-green-400'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 内容区 */}
      {activeTab === 'files' && files && (
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-1 bg-slate-800/50 border border-slate-700/50 rounded-xl p-3 max-h-[70vh] overflow-y-auto">
            <FileTree nodes={files} onSelect={handleSelectFile} selectedId={selectedFileId} />
          </div>
          <div className="col-span-2 bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 max-h-[70vh] overflow-y-auto">
            {selectedFile ? (
              <FileDiffView file={selectedFile} />
            ) : (
              <div className="text-slate-500 text-center py-16">选择左侧文件查看 Diff</div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'classes' && (
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="py-3 px-4 text-xs text-slate-500 text-left">类名</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">类型</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">变更</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">模块</th>
              </tr>
            </thead>
            <tbody>
              {classes?.map((c) => (
                <>
                  <tr
                    key={c.id}
                    onClick={() => setExpandedClass(expandedClass === c.id ? null : c.id)}
                    className="border-b border-slate-800 hover:bg-slate-700/30 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 text-sm text-white font-mono">{c.className}</td>
                    <td className="py-3 px-4 text-sm text-slate-400">{c.classType}</td>
                    <td className="py-3 px-4">
                      <ChangeBadge type={c.changeType} />
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-400">{c.moduleName || '-'}</td>
                  </tr>
                  {expandedClass === c.id && (c.beforeCode || c.afterCode) && (
                    <tr>
                      <td colSpan={4} className="p-4 bg-slate-900/50">
                        <pre className="text-xs text-slate-300 overflow-x-auto">
                          <code>{c.beforeCode || c.afterCode}</code>
                        </pre>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'methods' && (
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="py-3 px-4 text-xs text-slate-500 text-left">方法名</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">所属类</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">变更</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">API</th>
              </tr>
            </thead>
            <tbody>
              {methods?.map((m) => (
                <>
                  <tr
                    key={m.id}
                    onClick={() => setExpandedMethod(expandedMethod === m.id ? null : m.id)}
                    className="border-b border-slate-800 hover:bg-slate-700/30 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 text-sm text-white font-mono">{m.methodName}</td>
                    <td className="py-3 px-4 text-sm text-slate-400">{m.className || '-'}</td>
                    <td className="py-3 px-4">
                      <ChangeBadge type={m.changeType} />
                    </td>
                    <td className="py-3 px-4">
                      {m.isApiEndpoint ? (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/20 text-green-400">
                          {m.httpMethod} {m.apiPath}
                        </span>
                      ) : '-'}
                    </td>
                  </tr>
                  {expandedMethod === m.id && (m.beforeCode || m.afterCode) && (
                    <tr>
                      <td colSpan={4} className="p-4 bg-slate-900/50">
                        <pre className="text-xs text-slate-300 overflow-x-auto">
                          <code>{m.beforeCode || m.afterCode}</code>
                        </pre>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'api' && (
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="py-3 px-4 text-xs text-slate-500 text-left">HTTP 方法</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">API 路径</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">方法</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">类</th>
                <th className="py-3 px-4 text-xs text-slate-500 text-left">变更</th>
              </tr>
            </thead>
            <tbody>
              {apiChanges?.map((a, idx) => (
                <tr key={idx} className="border-b border-slate-800 hover:bg-slate-700/30 transition-colors">
                  <td className="py-3 px-4">
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-700 text-slate-300 font-mono">
                      {a.httpMethod || '-'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm text-white font-mono">{a.apiPath || '-'}</td>
                  <td className="py-3 px-4 text-sm text-white">{a.methodName}</td>
                  <td className="py-3 px-4 text-sm text-slate-400">{a.className || '-'}</td>
                  <td className="py-3 px-4">
                    <ChangeBadge type={a.changeType} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ============================================================
// 子组件
// ============================================================

function FileTree({ nodes, onSelect, selectedId, depth = 0 }: {
  nodes: FileTreeNode[];
  onSelect: (n: FileTreeNode) => void;
  selectedId: string | null;
  depth?: number;
}) {
  return (
    <ul className="space-y-0.5">
      {nodes.map((node) => (
        <li key={node.path}>
          <button
            onClick={() => onSelect(node)}
            className={`w-full text-left px-2 py-1 rounded text-sm flex items-center gap-1.5 transition-colors ${
              !node.isDirectory && node.fileId === selectedId
                ? 'bg-green-500/20 text-green-400'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/30'
            }`}
            style={{ paddingLeft: `${depth * 16 + 8}px` }}
          >
            <span className="text-xs">{node.isDirectory ? (node.children?.length ? '📁' : '📂') : '📄'}</span>
            <span className="truncate">{node.name}</span>
            {!node.isDirectory && node.changeType && (
              <ChangeBadge type={node.changeType} />
            )}
          </button>
          {node.isDirectory && node.children && node.children.length > 0 && (
            <FileTree nodes={node.children} onSelect={onSelect} selectedId={selectedId} depth={depth + 1} />
          )}
        </li>
      ))}
    </ul>
  );
}

function FileDiffView({ file }: { file: ChangeFileDto }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white font-mono">{file.filePath}</h3>
        <ChangeBadge type={file.changeType} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="text-xs text-slate-500 mb-1">变更前</div>
          <pre className="text-xs text-slate-300 bg-slate-900/50 rounded-lg p-3 max-h-[50vh] overflow-auto font-mono">
            <code>{file.beforeContent || '(空文件)'}</code>
          </pre>
        </div>
        <div>
          <div className="text-xs text-slate-500 mb-1">变更后</div>
          <pre className="text-xs text-slate-300 bg-slate-900/50 rounded-lg p-3 max-h-[50vh] overflow-auto font-mono">
            <code>{file.afterContent || '(空文件)'}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}

function ChangeBadge({ type }: { type?: string }) {
  const style = type === 'ADD' ? 'bg-green-500/20 text-green-400' :
    type === 'DELETE' ? 'bg-red-500/20 text-red-400' :
    type === 'MODIFY' ? 'bg-yellow-500/20 text-yellow-400' :
    type === 'MOVE' || type === 'RENAME' ? 'bg-blue-500/20 text-blue-400' :
    'bg-slate-600/50 text-slate-400';

  return (
    <span className={`text-xs px-1.5 py-0.5 rounded-full ${style}`}>
      {type || '?'}
    </span>
  );
}
