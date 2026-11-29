import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { describeLevel, earnedPoints, formatPointChange, growthTotal, levelProgress, previousDate, shortDateFormat, weekdayFormat, type DailyResults } from '../dailyResults'
import { settlementLabel } from '../overdueSettlement'
import DailyReport from './DailyReport'
import '../styles/overdue-settlement.css'

export default function OverdueSettlement({ days, results, onClose }: {
  days: string[]
  results: DailyResults
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selectedDay, setSelectedDay] = useState<string>()
  const lastDay = days[days.length - 1]
  const cutoff = results[lastDay].settlementAt ?? '04:00'
  const before = levelProgress(results, previousDate(days[0]))
  const after = levelProgress(results, lastDay)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="settlement-dialog"
      aria-label="밀린 결산 결과"
      onCancel={(event) => {
        event.preventDefault()
        if (selectedDay) setSelectedDay(undefined)
        else onClose()
      }}
    >
      {selectedDay ? (
        <DailyReport dateKey={selectedDay} results={results} result={results[selectedDay]} onClose={() => setSelectedDay(undefined)} />
      ) : (
        <>
          <h2>다녀왔군요! 밀린 {days.length}일을 결산했어요</h2>
          <p>결산 시각({cutoff}) 기준으로 그날 상태를 계산했어요.</p>
          <ul className="settlement-days">
            {days.map((day) => {
              const result = results[day]
              const date = new Date(`${day}T00:00:00Z`)
              return (
                <li key={day}>
                  <button type="button" onClick={() => setSelectedDay(day)}>
                    <time dateTime={day}>{shortDateFormat.format(date)} ({weekdayFormat.format(date)})</time>
                    <span className="settlement-badge" data-outcome={result.outcome}>{settlementLabel(result)}</span>
                    <strong>{formatPointChange(earnedPoints(result))}</strong>
                    <span aria-hidden="true">›</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <dl className="settlement-overview">
            <div><dt>성장 포인트</dt><dd>{growthTotal(results, days[0])} → {growthTotal(results)}</dd></div>
            <div><dt>레벨</dt><dd>{describeLevel(before.level, after.level)}</dd></div>
            <div><dt>연속 완료</dt><dd>{after.streak}일</dd></div>
          </dl>
          <footer className="settlement-actions">
            <Link to="/growth" onClick={onClose}>성장 기록 보기</Link>
            <button type="button" onClick={onClose}>오늘 계획 세우기</button>
          </footer>
        </>
      )}
    </dialog>
  )
}
