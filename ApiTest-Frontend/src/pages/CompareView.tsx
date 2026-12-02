import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { getRepository, triggerAnalysis } from '../api/diff';

export default function CompareView() {
  const { repoId } = useParams<{ repoId: string }>();
  const navigate = useNavigate();

  const [analysisType, setAnalysisType] = useState('BRANCH_TO_BRANCH');
  const [fromRef, setFromRef] = useState('main');
  const [toRef, setToRef] = useState('');

  const { data: repo } = useQuery({
    queryKey: ['repository', repoId],
    queryFn: () => getRepository(repoId!),
    enabled: !!repoId,
  });

  const mutation = useMutation({
    mutationFn: triggerAnalysis,
    onSuccess: (data) => {
      navigate(`/analysis/${data.id}`);
    },
  });

  const analysisTypes = [
    { value: 'BRANCH_TO_BRANCH', label: '分支对比' },
    { value: 'COMMIT_TO_COMMIT', label: 'Commit 对比' },
    { value: 'TAG_TO_TAG', label: 'Tag 对比' },
    { value: 'MR_DIFF', label: 'MR 对比' },
    { value: 'PR_DIFF', label: 'PR 对比' },
  ];

  const handleSubmit = () => {
    mutation.mutate({
      repoId: repoId!,
      analysisType,
      fromRef,
      toRef,
      fileExts: ['.java'],
    });
  };

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-white mb-2">版本对比分析</h1>
      {repo && (
        <p className="text-sm text-slate-400 mb-8">
          仓库: {repo.name} ({repo.platform})
        </p>
      )}

      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6 space-y-5">
        <div>
          <label className="block text-sm text-slate-400 mb-2">对比类型</label>
          <div className="flex flex-wrap gap-2">
            {analysisTypes.map((t) => (
              <button
                key={t.value}
                onClick={() => setAnalysisType(t.value)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  analysisType === t.value
                    ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                    : 'bg-slate-700/50 text-slate-400 border border-slate-600/50 hover:border-slate-500/50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-slate-400 mb-2">源版本 (From)</label>
            <input
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm font-mono"
              placeholder={analysisType.includes('BRANCH') ? 'main' : 'commit sha / tag'}
              value={fromRef}
              onChange={(e) => setFromRef(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-2">目标版本 (To)</label>
            <input
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm font-mono"
              placeholder={analysisType.includes('BRANCH') ? 'feature/xxx' : 'commit sha / tag'}
              value={toRef}
              onChange={(e) => setToRef(e.target.value)}
            />
          </div>
        </div>

        {mutation.isError && (
          <div className="text-red-400 text-sm">{(mutation.error as Error).message}</div>
        )}

        <button
          onClick={handleSubmit}
          disabled={!fromRef || !toRef || mutation.isPending}
          className="w-full py-3 bg-green-500 text-black font-semibold rounded-lg hover:bg-green-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {mutation.isPending ? '分析启动中...' : '开始语义分析'}
        </button>
      </div>

      <div className="mt-6 p-4 bg-slate-800/30 border border-slate-700/30 rounded-lg">
        <h3 className="text-sm font-medium text-slate-300 mb-2">执行流程</h3>
        <ol className="text-xs text-slate-500 space-y-1 list-decimal list-inside">
          <li>拉取/克隆仓库到本地</li>
          <li>切换到对应版本并进行代码准备</li>
          <li>执行 SEM 语义级 Diff 分析</li>
          <li>解析结构化结果（文件/类/方法/Api变更）</li>
          <li>持久化结果并生成可视化报告</li>
        </ol>
      </div>
    </div>
  );
}
