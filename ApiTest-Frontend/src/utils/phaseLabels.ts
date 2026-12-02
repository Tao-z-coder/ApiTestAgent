const labels: Record<string, string> = {
  examples: '示例请求',
  coverage: '边界覆盖',
  fuzzing: '多样化输入',
  stateful: '状态探索',
}

export function phaseLabel(phase: string) {
  return labels[phase] || phase
}
