const labels: Record<string, string> = {
  passed: '通过', failed: '发现问题', error: '执行异常', running: '执行中', queued: '等待中', cancelled: '已取消', skipped: '已跳过',
}
const tones: Record<string, string> = {
  passed: 'success', failed: 'warning', error: 'danger', running: 'info', queued: 'neutral', cancelled: 'neutral', skipped: 'neutral',
}

export default function StatusChip({ status }: { status?: string | null }) {
  if (!status) return <span className="status-chip" data-tone="neutral">尚未执行</span>
  return <span className="status-chip" data-tone={tones[status] ?? 'neutral'}>{labels[status] ?? status}</span>
}
