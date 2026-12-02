type IconName = 'overview' | 'document' | 'play' | 'report' | 'project' | 'task' | 'environment' | 'defect' | 'ai' | 'menu' | 'panel' | 'close' | 'activity' | 'plus'

export default function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const }
  const content = {
    overview: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
    document: <><path d="M6 3.5h8l4 4v13H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" /><path d="M14 3.5v4h4M8 12h7M8 16h7" /></>,
    play: <><circle cx="12" cy="12" r="8.5" /><path d="m10 8.5 5 3.5-5 3.5v-7Z" /></>,
    report: <><path d="M5 4h14v16H5zM8 9h8M8 13h8M8 17h5" /></>,
    project: <><path d="M3.5 7.5h6l2 2h9v9.5a1.5 1.5 0 0 1-1.5 1.5h-14A1.5 1.5 0 0 1 3.5 19z" /><path d="M3.5 7.5v-2A1.5 1.5 0 0 1 5 4h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v2" /></>,
    task: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="m8 10 2 2 3-4M8 16h8" /></>,
    environment: <><path d="M4 7h16M4 12h16M4 17h16" /><circle cx="8" cy="7" r="1.5" fill="currentColor" stroke="none" /><circle cx="16" cy="12" r="1.5" fill="currentColor" stroke="none" /><circle cx="10" cy="17" r="1.5" fill="currentColor" stroke="none" /></>,
    defect: <><path d="M8 7V5a4 4 0 0 1 8 0v2M7 9l-3-2M17 9l3-2M7 14H4M17 14h3M7 18l-3 2M17 18l3 2" /><rect x="7" y="7" width="10" height="14" rx="5" /><path d="M12 10v8" /></>,
    ai: <><path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3ZM19 17l.6 1.4L21 19l-1.4.6L19 21l-.6-1.4L17 19l1.4-.6L19 17Z" /></>,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    panel: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M13 12h5" /></>,
    close: <path d="M5 5 19 19M19 5 5 19" />,
    activity: <><circle cx="5" cy="12" r="2" /><circle cx="18" cy="6" r="2" /><circle cx="18" cy="18" r="2" /><path d="m7 11 9-4M7 13l9 4" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
  }[name]
  return <svg {...common}>{content}</svg>
}
