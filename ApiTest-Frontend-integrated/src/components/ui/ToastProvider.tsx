import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Tone = 'success' | 'info' | 'warning' | 'error'
type ToastAction = { label: string; to?: string; onClick?: () => void }
type Toast = { id: number; message: string; tone: Tone; action?: ToastAction; leaving?: boolean }
type ToastApi = { show: (message: string, tone?: Tone, action?: ToastAction) => void }
const ToastContext = createContext<ToastApi | null>(null)
let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.map((toast) => toast.id === id ? { ...toast, leaving: true } : toast))
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 180)
  }, [])
  const show = useCallback((message: string, tone: Tone = 'info', action?: ToastAction) => {
    const id = ++nextId
    setToasts((current) => [...current.filter((toast) => toast.message !== message).slice(-2), { id, message, tone, action }])
    window.setTimeout(() => dismiss(id), tone === 'error' ? 9000 : action ? 7500 : 4500)
  }, [dismiss])
  const api = useMemo(() => ({ show }), [show])

  return <ToastContext.Provider value={api}>
    {children}
    <div className="toast-viewport" aria-label="通知">
      {toasts.map((toast) => <div key={toast.id} className="app-toast" data-tone={toast.tone} data-leaving={toast.leaving || undefined} role={toast.tone === 'error' ? 'alert' : 'status'}>
        <span className="toast-indicator" aria-hidden="true" />
        <span className="toast-copy">{toast.message}</span>
        {toast.action && (toast.action.to ? <Link className="toast-action" to={toast.action.to} onClick={() => dismiss(toast.id)}>{toast.action.label}</Link> : <button type="button" className="toast-action" onClick={() => { toast.action?.onClick?.(); dismiss(toast.id) }}>{toast.action.label}</button>)}
        <button type="button" className="toast-close" aria-label="关闭通知" onClick={() => dismiss(toast.id)}>×</button>
      </div>)}
    </div>
  </ToastContext.Provider>
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('ToastProvider is required')
  return context
}
