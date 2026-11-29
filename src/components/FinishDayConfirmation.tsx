import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import '../styles/overdue-settlement.css'

export default function FinishDayConfirmation({ titles, onCancel, onConfirm }: {
  titles: string[]
  onCancel: () => void
  onConfirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const visibleTitles = titles.slice(0, 3).join(', ')
  const remaining = titles.length - 3

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="settlement-dialog day-confirmation"
      aria-labelledby="finish-day-title"
      aria-describedby="finish-day-description"
      onCancel={(event) => { event.preventDefault(); onCancel() }}
    >
      <h2 id="finish-day-title">하루를 마칠까요?</h2>
      <p id="finish-day-description">
        아직 안 끝난 할 일이 {titles.length}개 있어요 ({visibleTitles}{remaining > 0 && ` 외 ${remaining}개`}).
        <br />
        마치면 지금 상태로 성적표가 만들어지고, 이후에 완료해도 오늘 점수는 바뀌지 않아요.
      </p>
      {error && <p role="alert">{error}</p>}
      <footer className="settlement-actions">
        <button type="button" className="day-confirmation-cancel" onClick={onCancel}>조금 더 할게요</button>
        <button type="button" onClick={() => {
          try { onConfirm() } catch { setError('성적표를 저장하지 못했습니다.') }
        }}>하루 마치기</button>
      </footer>
    </dialog>
  )
}

export function FinishDayPreview() {
  const now = useCampusClock()
  const navigate = useNavigate()
  const close = () => navigate('/home')
  return (
    <CampusDashboard now={now} growthPoints={23} level={2}>
      <section className="today-plan" aria-hidden="true"><h1>오늘의 계획</h1></section>
      <FinishDayConfirmation titles={['알고리즘 과제 3']} onCancel={close} onConfirm={close} />
    </CampusDashboard>
  )
}
