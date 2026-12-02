import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getRepository } from '../api/diff';

export default function RepoDetail() {
  const { repoId } = useParams<{ repoId: string }>();

  const { data: repo, isLoading } = useQuery({
    queryKey: ['repository', repoId],
    queryFn: () => getRepository(repoId!),
    enabled: !!repoId,
  });

  if (isLoading) {
    return <div className="p-8 text-slate-400">加载中...</div>;
  }

  if (!repo) {
    return <div className="p-8 text-red-400">仓库不存在</div>;
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link to="/repos" className="text-slate-400 hover:text-green-400 transition-colors">
          &larr; 返回
        </Link>
        <h1 className="text-2xl font-bold text-white">{repo.name}</h1>
      </div>

      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
        <dl className="grid grid-cols-2 gap-4">
          <div>
            <dt className="text-xs text-slate-500 uppercase mb-1">仓库 URL</dt>
            <dd className="text-sm text-white font-mono">{repo.repoUrl}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 uppercase mb-1">平台</dt>
            <dd className="text-sm text-white">{repo.platform}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 uppercase mb-1">默认分支</dt>
            <dd className="text-sm text-white">{repo.defaultBranch}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 uppercase mb-1">状态</dt>
            <dd>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                repo.status === 'ACTIVE' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
              }`}>
                {repo.status}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 uppercase mb-1">本地路径</dt>
            <dd className="text-sm text-white font-mono">{repo.localPath || '未克隆'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 uppercase mb-1">微服务</dt>
            <dd className="text-sm text-white">{repo.microserviceName || '-'}</dd>
          </div>
        </dl>
      </div>

      <div className="flex gap-4 mt-6">
        <Link
          to={`/repos/${repoId}/compare`}
          className="px-4 py-2 bg-green-500/20 text-green-400 border border-green-500/30 rounded-lg hover:bg-green-500/30 transition-colors"
        >
          版本对比
        </Link>
        <Link
          to={`/analysis?repoId=${repoId}`}
          className="px-4 py-2 bg-slate-700/50 text-slate-300 border border-slate-600/50 rounded-lg hover:bg-slate-700 transition-colors"
        >
          分析历史
        </Link>
      </div>
    </div>
  );
}
