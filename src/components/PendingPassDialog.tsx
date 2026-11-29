import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import '../styles/overdue-settlement.css'

export default function PendingPassDialog({ title, recipient, onClose }: {
  title: string
  recipient: string
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="settlement-dialog day-confirmation"
      aria-labelledby="pending-pass-title"
      aria-describedby="pending-pass-description"
      onCancel={(event) => { event.preventDefault(); onClose() }}
    >
      <h2 id="pending-pass-title">이미 보낸 요청이 있어요</h2>
      <p id="pending-pass-description">
        ‘{title}’ 작업은 {recipient}님에게 보낸 패스 요청이 아직 대기 중이에요.
        <br />
        한 작업에는 대기 중인 요청을 하나만 보낼 수 있어요.
      </p>
      <footer className="settlement-actions">
        <button type="button" className="day-confirmation-cancel" onClick={onClose}>닫기</button>
        <Link className="settlement-primary" to="/team/passes" state={{ sent: true }}>요청 목록 보기</Link>
      </footer>
    </dialog>
  )
}
