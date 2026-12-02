import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getRepositories, createRepository, deleteRepository, cloneRepository } from '../api/diff';
import type { CreateRepoRequest } from '../types/diff';

export default function RepoList() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CreateRepoRequest>({
    name: '',
    repoUrl: '',
    platform: 'LOCAL',
    defaultBranch: 'main',
  });

  const { data: repos, isLoading } = useQuery({
    queryKey: ['repositories'],
    queryFn: getRepositories,
  });

  const createMutation = useMutation({
    mutationFn: createRepository,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['repositories'] });
      setShowForm(false);
      setForm({ name: '', repoUrl: '', platform: 'LOCAL', defaultBranch: 'main' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRepository,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['repositories'] }),
  });

  const cloneMutation = useMutation({
    mutationFn: cloneRepository,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['repositories'] }),
  });

  if (isLoading) {
    return <div className="p-8 text-slate-400">加载中...</div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-white">代码仓库管理</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-green-500/20 text-green-400 border border-green-500/30 rounded-lg hover:bg-green-500/30 transition-colors"
        >
          {showForm ? '取消' : '+ 添加仓库'}
        </button>
      </div>

      {showForm && (
        <div className="mb-8 p-6 bg-slate-800/50 border border-slate-700 rounded-xl">
          <h2 className="text-lg font-semibold text-white mb-4">添加新仓库</h2>
          <div className="grid grid-cols-2 gap-4">
            <input
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
              placeholder="仓库名称"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
              placeholder="仓库 URL"
              value={form.repoUrl}
              onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
            />
            <select
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
              value={form.platform}
              onChange={(e) => setForm({ ...form, platform: e.target.value })}
            >
              <option value="LOCAL">本地仓库</option>
              <option value="GITLAB">GitLab</option>
              <option value="GITHUB">GitHub</option>
            </select>
            <input
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
              placeholder="Token (可选)"
              value={form.credential || ''}
              onChange={(e) => setForm({ ...form, credential: e.target.value })}
            />
            <input
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
              placeholder="微服务名称 (可选)"
              value={form.microserviceName || ''}
              onChange={(e) => setForm({ ...form, microserviceName: e.target.value })}
            />
          </div>
          <button
            onClick={() => createMutation.mutate(form)}
            disabled={createMutation.isPending}
            className="mt-4 px-6 py-2 bg-green-500 text-black font-medium rounded-lg hover:bg-green-400 transition-colors disabled:opacity-50"
          >
            {createMutation.isPending ? '创建中...' : '创建仓库'}
          </button>
        </div>
      )}

      {repos && repos.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {repos.map((repo) => (
            <div
              key={repo.id}
              className="p-5 bg-slate-800/50 border border-slate-700/50 rounded-xl hover:border-slate-600/50 transition-colors"
            >
              <div className="flex items-center justify-between mb-3">
                <Link
                  to={`/repos/${repo.id}`}
                  className="text-lg font-semibold text-white hover:text-green-400 transition-colors"
                >
                  {repo.name}
                </Link>
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  repo.platform === 'GITLAB' ? 'bg-orange-500/20 text-orange-400' :
                  repo.platform === 'GITHUB' ? 'bg-purple-500/20 text-purple-400' :
                  'bg-slate-600/50 text-slate-400'
                }`}>
                  {repo.platform}
                </span>
              </div>
              {repo.description && (
                <p className="text-sm text-slate-400 mb-3">{repo.description}</p>
              )}
              <p className="text-xs text-slate-500 truncate mb-3 font-mono">{repo.repoUrl}</p>
              <div className="flex items-center justify-between">
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  repo.status === 'ACTIVE' ? 'bg-green-500/20 text-green-400' :
                  'bg-red-500/20 text-red-400'
                }`}>
                  {repo.status}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => cloneMutation.mutate(repo.id)}
                    className="text-xs px-2 py-1 text-slate-400 hover:text-green-400 transition-colors"
                  >
                    克隆
                  </button>
                  <Link
                    to={`/repos/${repo.id}/compare`}
                    className="text-xs px-2 py-1 text-slate-400 hover:text-green-400 transition-colors"
                  >
                    对比
                  </Link>
                  <button
                    onClick={() => deleteMutation.mutate(repo.id)}
                    className="text-xs px-2 py-1 text-slate-400 hover:text-red-400 transition-colors"
                  >
                    删除
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-slate-500">
          暂无仓库，点击"+ 添加仓库"开始
        </div>
      )}
    </div>
  );
}
