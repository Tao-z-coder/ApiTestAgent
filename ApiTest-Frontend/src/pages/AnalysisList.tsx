import { useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getAnalysisList } from '../api/diff';

export default function AnalysisList() {
  const [searchParams] = useSearchParams();
  const repoId = searchParams.get('repoId') || undefined;

  const { data: analyses, isLoading } = useQuery({
    queryKey: ['analyses', repoId],
    queryFn: () => getAnalysisList({ repoId }),
  });

  if (isLoading) {
    return <div className="p-8 text-slate-400">加载中...</div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-white">
          分析记录
          {repoId && <span className="text-sm font-normal text-slate-400 ml-3">仓库: {repoId}</span>}
        </h1>
        <Link
          to="/repos"
          className="px-4 py-2 bg-green-500/20 text-green-400 border border-green-500/30 rounded-lg hover:bg-green-500/30 transition-colors text-sm"
        >
          + 新建分析
        </Link>
      </div>

      {analyses && analyses.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left border-b border-slate-700">
                <th className="py-3 px-4 text-xs text-slate-500 uppercase font-medium">分析 ID</th>
                <th className="py-3 px-4 text-xs text-slate-500 uppercase font-medium">类型</th>
                <th className="py-3 px-4 text-xs text-slate-500 uppercase font-medium">状态</th>
                <th className="py-3 px-4 text-xs text-slate-500 uppercase font-medium">文件</th>
                <th className="py-3 px-4 text-xs text-slate-500 uppercase font-medium">变更</th>
                <th className="py-3 px-4 text-xs text-slate-500 uppercase font-medium">耗时</th>
                <th className="py-3 px-4 text-xs text-slate-500 uppercase font-medium">时间</th>
              </tr>
            </thead>
            <tbody>
              {analyses.map((a) => (
                <tr key={a.id} className="border-b border-slate-800 hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 px-4">
                    <Link to={`/analysis/${a.id}`} className="text-green-400 font-mono text-sm hover:underline">
                      {a.id.substring(0, 8)}...
                    </Link>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700/50 text-slate-300">
                      {a.analysisType.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      a.status === 'COMPLETED' ? 'bg-green-500/20 text-green-400' :
                      a.status === 'RUNNING' ? 'bg-blue-500/20 text-blue-400' :
                      a.status === 'FAILED' ? 'bg-red-500/20 text-red-400' :
                      'bg-slate-600/50 text-slate-400'
                    }`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm text-slate-300">
                    {a.summary ? (
                      <span>
                        <span className="text-green-400">+{a.summary.addedFiles}</span>
                        {' / '}
                        <span className="text-yellow-400">~{a.summary.modifiedFiles}</span>
                        {' / '}
                        <span className="text-red-400">-{a.summary.deletedFiles}</span>
                      </span>
                    ) : '-'}
                  </td>
                  <td className="py-3 px-4 text-sm text-slate-300">{a.summary?.totalChanges || '-'}</td>
                  <td className="py-3 px-4 text-sm text-slate-400">
                    {a.durationMs ? `${(a.durationMs / 1000).toFixed(1)}s` : '-'}
                  </td>
                  <td className="py-3 px-4 text-sm text-slate-400">
                    {a.finishedAt ? new Date(a.finishedAt).toLocaleString() : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-16 text-slate-500">
          暂无分析记录
        </div>
      )}
    </div>
  );
}
