import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { describeLevel, formatPointChange, shortDateFormat, weekdayFormat } from '../dailyResults'
import type { DailyReportSummary } from '../api/types'
import { ReportDetail } from './DailyReport'
import '../styles/overdue-settlement.css'

export default function OverdueSettlement({ reports, onClose }: {
  reports: DailyReportSummary[]
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selectedDay, setSelectedDay] = useState<string>()
  const latest = reports[0]
  const oldest = reports[reports.length - 1]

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
        <ReportDetail date={selectedDay} onClose={() => setSelectedDay(undefined)} />
      ) : (
        <>
          <h2>최근 자동 결산 {reports.length}일</h2>
          <p>결산 시각(오전 4시) 기준으로 그날 상태를 계산했어요.</p>
          <ul className="settlement-days">
            {reports.map(result => {
              const day = result.date
              const date = new Date(`${day}T00:00:00Z`)
              return (
                <li key={day}>
                  <button type="button" onClick={() => setSelectedDay(day)}>
                    <time dateTime={day}>{shortDateFormat.format(date)} ({weekdayFormat.format(date)})</time>
                    <span className="settlement-badge">{result.rest ? '휴식일' : result.confirmed ? `${result.doneCount}/${result.targetCount} 완료` : '계획 미확정'}</span>
                    <strong>{formatPointChange(result.pointChange)}</strong>
                    <span aria-hidden="true">›</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <dl className="settlement-overview">
            <div><dt>성장 포인트</dt><dd>{latest.pointAfter}</dd></div>
            <div><dt>레벨</dt><dd>{describeLevel(oldest.levelBefore, latest.levelAfter)}</dd></div>
            <div><dt>연속 완료</dt><dd>{latest.streakAfter}일</dd></div>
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
