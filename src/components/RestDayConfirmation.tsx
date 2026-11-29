import { useEffect, useRef } from 'react'
import { nextRestWeek, shortDateFormat, weekdayFormat } from '../dailyResults'
import '../styles/overdue-settlement.css'

export default function RestDayConfirmation({ dateKey, remaining, onCancel, onConfirm }: {
  dateKey: string
  remaining: number
  onCancel: () => void
  onConfirm: () => void
}) {
  const nextMonday = nextRestWeek(dateKey)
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
      aria-labelledby="rest-day-title"
      aria-describedby="rest-day-description"
      onCancel={(event) => { event.preventDefault(); onCancel() }}
    >
      <h2 id="rest-day-title">{remaining ? '오늘을 휴식일로 할까요?' : '이번 주 휴식일을 이미 썼어요'}</h2>
      {remaining ? (
        <p id="rest-day-description">
          이번 주 휴식일은 {remaining}번 남았어요.
          <br />
          오늘은 포인트가 바뀌지 않고, 연속 완료 일수도 그대로 이어져요.
        </p>
      ) : (
        <p id="rest-day-description">
          휴식일은 일주일(월~일)에 한 번만 지정할 수 있어요.
          <br />
          다음 휴식일은 <time dateTime={nextMonday.toISOString().slice(0, 10)}>{shortDateFormat.format(nextMonday)} ({weekdayFormat.format(nextMonday)})</time>부터 가능해요.
        </p>
      )}
      <footer className="settlement-actions">
        {remaining ? (
          <>
            <button type="button" className="day-confirmation-cancel" onClick={onCancel}>취소</button>
            <button type="button" onClick={onConfirm}>휴식일로 지정</button>
          </>
        ) : <button type="button" onClick={onCancel}>확인</button>}
      </footer>
    </dialog>
  )
}
