import { useEffect, useRef } from 'react'

export default function ConfirmDialog({
  message,
  onConfirm,
  onCancel,
}: {
  message: string
  onConfirm(): void
  onCancel(): void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    cancelRef.current?.focus()
  }, [])
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Confirm"
      className="card dialog"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onCancel()
      }}
    >
      <p>{message}</p>
      <button type="button" ref={cancelRef} onClick={onCancel}>
        Cancel
      </button>{' '}
      <button type="button" onClick={onConfirm}>
        Confirm
      </button>
    </div>
  )
}
