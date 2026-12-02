import { useRef } from 'react'
import AppDialog from './AppDialog'

interface ConfirmDialogProps {
  title: string
  description: string
  actionLabel: string
  onConfirm: () => void
  onClose: () => void
  busy?: boolean
  error?: string | null
  danger?: boolean
  cancelLabel?: string
}

export default function ConfirmDialog({ title, description, actionLabel, onConfirm, onClose, busy = false, error, danger = false, cancelLabel = '取消' }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  return <AppDialog title={title} description={description} onClose={onClose} busy={busy} initialFocusRef={cancelRef} actions={<>
    <button ref={cancelRef} type="button" className="btn-secondary" disabled={busy} onClick={onClose}>{cancelLabel}</button>
    <button type="button" className={danger ? 'btn-danger' : 'btn-primary'} disabled={busy} aria-busy={busy} onClick={onConfirm}>{actionLabel}</button>
  </>}>
    {error && <p className="inline-alert" role="alert">{error}</p>}
  </AppDialog>
}
