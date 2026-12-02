import { Link, useParams } from 'react-router-dom'
import Icon from '../components/ui/Icon'
import { useProject } from '../components/ProjectContext'
import { agentRegistry } from './navigation'

export default function AgentWorkspacePage() {
  const { agentId } = useParams()
  const { currentProject } = useProject()
  const agent = agentRegistry.find(item => item.id === agentId && item.id !== 'api')
  if (!agent) return <div className="page-wrap"><h1 className="page-title">智能体不存在</h1><Link className="surface-link" to="/professional">返回专业测试</Link></div>

  return <div className="page-wrap tool-page">
    <div className="page-header"><div><p className="page-eyebrow">{agent.short}</p><h1 className="page-title mt-2">{agent.name}</h1><p className="page-subtitle">{agent.description}</p></div><Link className="btn-secondary" to="/professional">全部智能体</Link></div>
    <section className="card-saas p-6">
      <div className="flex items-center gap-3"><span className="agent-card-icon"><Icon name={agent.icon} size={24} /></span><div><h2 className="text-lg font-semibold">工作台</h2><p className="page-subtitle">当前项目：{currentProject?.name || '请在顶部选择项目'}</p></div></div>
      <div className="agent-tags mt-5">{agent.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
    </section>
    <section className="card-saas p-6 mt-5"><h2 className="text-lg font-semibold">测试任务</h2><p className="page-subtitle">当前工作区提供智能体入口与项目上下文，尚未配置任务创建和执行功能。</p><Link className="surface-link inline-block mt-4" to="/professional">返回专业测试 →</Link></section>
  </div>
}
