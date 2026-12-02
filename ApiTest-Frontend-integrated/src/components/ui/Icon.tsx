export type IconName = 'overview' | 'document' | 'play' | 'report' | 'project' | 'task' | 'environment' | 'defect' | 'ai' | 'menu' | 'panel' | 'close' | 'activity' | 'plus' | 'arrow-left' | 'chevron-down' | 'target' | 'layers' | 'book' | 'settings' | 'browser' | 'mobile' | 'monitor' | 'flask' | 'pulse' | 'workflow' | 'graph' | 'bot' | 'code' | 'cube' | 'shield' | 'chart' | 'link'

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
    'arrow-left': <path d="M20 12H4m6-6-6 6 6 6" />,
    'chevron-down': <path d="m6 9 6 6 6-6" />,
    target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4" /><path d="m12 12 8-8M16 4h4v4" /></>,
    layers: <><path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5" /></>,
    book: <><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Z" /><path d="M12 5v15M6 8h3M15 8h3" /></>,
    settings: <><path d="m10 3-1 3-3 1-3 3 2 2-1 4 3 1 2 4 3-1 3 1 2-4 3-1-1-4 2-2-3-3-3-1-1-3h-4Z" /><circle cx="12" cy="12" r="3" /></>,
    browser: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M7 6.5h.01M10 6.5h.01" /></>,
    mobile: <><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M10 5h4M11 19h2" /></>,
    monitor: <><rect x="3" y="3" width="18" height="13" rx="2" /><path d="M12 16v5M8 21h8" /></>,
    flask: <><path d="M9 3h6M10 3v6l-6 10a1.3 1.3 0 0 0 1 2h14a1.3 1.3 0 0 0 1-2L14 9V3M7 15h10" /></>,
    pulse: <path d="M2 12h5l3-8 4 16 3-8h5" />,
    workflow: <><path d="M7 7h10v10M7 7v10" /><rect x="3" y="3" width="6" height="6" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="6" height="7" rx="1" /></>,
    graph: <><circle cx="5" cy="5" r="2.5" /><circle cx="19" cy="5" r="2.5" /><circle cx="12" cy="19" r="2.5" /><path d="m6 7 5 10M18 7l-5 10M8 5h8" /></>,
    bot: <><rect x="4" y="7" width="16" height="14" rx="2" /><path d="M12 3v4M10 3h4M2 12h2M20 12h2M8 12h.01M16 12h.01M8 17h8" /></>,
    code: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m9 9-3 3 3 3m6-6 3 3-3 3" /></>,
    cube: <><path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10" /></>,
    shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></>,
    chart: <><path d="M4 3v17h17M7 15l4-5 4 3 5-8" /></>,
    link: <><path d="m10 13 4-4M9 15l-2 2a3.5 3.5 0 0 1-5-5l5-5a3.5 3.5 0 0 1 5 0m0 2 2-2a3.5 3.5 0 0 1 5 5l-5 5a3.5 3.5 0 0 1-5 0" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
  }[name]
  return <svg {...common}>{content}</svg>
}
