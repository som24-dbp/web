import { useEffect, useRef, useState } from 'react'
import '../styles/overdue-settlement.css'

export default function DeleteTaskConfirmation({ title, onCancel, onDelete, onDeleted, inPlan }: {
  title: string
  onCancel: () => void
  onDelete: () => Promise<void>
  onDeleted: () => void
  inPlan: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function confirm() {
    if (busy) return
    setBusy(true)
    try {
      await onDelete()
    } catch (failure) {
      setBusy(false)
      setError(failure instanceof Error ? failure.message : '할 일을 삭제하지 못했습니다.')
      return
    }
    onDeleted()
  }

  return (
    <dialog
      ref={dialog}
      className="settlement-dialog day-confirmation"
      aria-labelledby="delete-task-title"
      aria-describedby="delete-task-description"
      onCancel={(event) => { event.preventDefault(); onCancel() }}
    >
      <h2 id="delete-task-title">‘{title}’을 삭제할까요?</h2>
      <p id="delete-task-description">
        {inPlan && <>오늘 계획에 들어 있는 할 일이에요. 삭제하면 오늘 계획에서도 빠져요.<br /></>}
        지난 성적표 기록은 그대로 남아요.
      </p>
      {error && <p role="alert">{error}</p>}
      <footer className="settlement-actions">
        <button type="button" className="day-confirmation-cancel" onClick={onCancel}>취소</button>
        <button type="button" onClick={() => void confirm()} disabled={busy}>삭제</button>
      </footer>
    </dialog>
  )
}
