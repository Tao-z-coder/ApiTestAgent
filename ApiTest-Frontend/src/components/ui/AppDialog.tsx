import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'

interface AppDialogProps {
  title: string
  description?: string
  children: ReactNode
  actions?: ReactNode
  onClose: () => void
  busy?: boolean
  wide?: boolean
  initialFocusRef?: RefObject<HTMLElement>
}

export default function AppDialog({ title, description, children, actions, onClose, busy = false, wide = false, initialFocusRef }: AppDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement as HTMLElement | null
    dialog?.showModal()
    initialFocusRef?.current?.focus()
    return () => {
      dialog?.close()
      previousFocus?.focus()
    }
  }, [initialFocusRef])

  return <dialog
    ref={dialogRef}
    className="ui-dialog"
    style={{ width: wide ? 'min(900px, calc(100vw - 24px))' : undefined }}
    aria-labelledby={titleId}
    aria-describedby={description ? descriptionId : undefined}
    onCancel={(event) => {
      event.preventDefault()
      if (!busy) onCloseRef.current()
    }}
  >
    <div className="ui-dialog-header">
      <div><h2 id={titleId}>{title}</h2>{description && <p id={descriptionId} className="ui-dialog-description">{description}</p>}</div>
      <button type="button" className="icon-button" aria-label="关闭对话框" disabled={busy} onClick={onClose}>×</button>
    </div>
    <div className="ui-dialog-body">{children}</div>
    {actions && <div className="ui-dialog-actions">{actions}</div>}
  </dialog>
}
