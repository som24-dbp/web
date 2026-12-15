import { useState } from 'react'
import { Link } from 'react-router-dom'
import emptyCat from '../assets/home-empty-cat.svg'
import { ReportDetail } from '../components/DailyReport'
import { listReports } from '../api/plan'
import type { DailyReportSummary } from '../api/types'
import { useResource } from '../api/useResource'
import { useHome } from '../homeStore'
import { businessDateKey } from '../personalTodos'
import { formatPointChange, shortDateFormat, weekdayFormat } from '../dailyResults'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import '../styles/growth.css'

const weekdays = ['일', '월', '화', '수', '목', '금', '토']
const legend = {
  complete: '전부 완료',
  partial: '일부 완료',
  incomplete: '미완료·미확정',
  rest: '휴식',
  empty: '기록 없음',
} as const

function daySummary(result?: DailyReportSummary, rest = false): keyof typeof legend {
  if (rest || result?.rest) return 'rest'
  if (!result) return 'empty'
  if (!result.targetCount && result.pointChange === 0) return 'empty'
  if (!result.doneCount) return 'incomplete'
  return result.doneCount === result.targetCount ? 'complete' : 'partial'
}

const asDate = (day: string) => new Date(`${day}T00:00:00Z`)
const asKey = (date: Date) => date.toISOString().slice(0, 10)

export default function Growth() {
  const now = useCampusClock()
  const currentDay = businessDateKey(now)
  const home = useHome()
  const { data: results, fallback } = useResource(currentDay, async () =>
    Object.fromEntries((await listReports()).map(report => [report.date, report])))
  const [selected, setSelected] = useState(currentDay)
  const [showReport, setShowReport] = useState(false)
  const month = asDate(`${selected.slice(0, 7)}-01`)
  const year = month.getUTCFullYear()
  const monthIndex = month.getUTCMonth()
  const days = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  if (!results) return <CampusDashboard now={now}>{fallback}</CampusDashboard>
  const result = results[selected]
  const summary = daySummary(result, selected === currentDay && home?.today.rest)
  const points = home?.character.growthPoint ?? 0
  const level = home?.character.level ?? 1
  const streak = home?.character.streakDays ?? 0
  const selectedDate = asDate(selected)

  function changeMonth(offset: number) {
    const nextMonth = new Date(Date.UTC(year, monthIndex + offset, 1))
    const nextKey = asKey(nextMonth)
    setSelected(nextKey.slice(0, 7) === currentDay.slice(0, 7) ? currentDay : nextKey)
  }

  return (
    <CampusDashboard now={now} growthPoints={points}>
      {Object.keys(results).length === 0 ? (
        <section className="today-plan daily-report" aria-labelledby="growth-empty-title">
          <Link className="report-back growth-back" to="/home">◀ 뒤로</Link>
          <header className="today-plan-header">
            <div>
              <h1 id="growth-empty-title">성장 기록</h1>
              <p>Lv.{level} · {points}P</p>
            </div>
          </header>
          <div className="today-empty">
            <img src={emptyCat} alt="" />
            <h2>아직 성적표가 없어요</h2>
            <p>오늘 계획을 확정하고 하루를 마치면<br />첫 성적표가 여기에 쌓여요.</p>
            <Link to="/home">오늘 계획 세우기</Link>
          </div>
        </section>
      ) : showReport && result ? (
        <ReportDetail date={selected} onClose={() => setShowReport(false)} />
      ) : (
        <section className="today-plan daily-report growth-calendar" aria-labelledby="growth-title">
          <Link className="report-back growth-back" to="/home">◀ 뒤로</Link>
          <header className="today-plan-header">
            <div>
              <h1 id="growth-title">성장 기록</h1>
              <p>Lv.{level} · {points}P · 연속 완료 {streak}일</p>
            </div>
            <div className="growth-month">
              <button type="button" aria-label="이전 달" onClick={() => changeMonth(-1)}>◀</button>
              <strong aria-live="polite">{year}.{String(monthIndex + 1).padStart(2, '0')}</strong>
              <button type="button" aria-label="다음 달" onClick={() => changeMonth(1)}>▶</button>
            </div>
          </header>
          <ul className="growth-legend" aria-label="완료 상태 범례">
            {(['complete', 'partial', 'incomplete', 'rest'] as const).map((status) => (
              <li key={status} data-state={status}>{legend[status]}</li>
            ))}
          </ul>
          <div className="growth-grid">
            {weekdays.map((day) => <span className="growth-weekday" key={day}>{day}</span>)}
            {Array.from({ length: month.getUTCDay() }, (_, index) => <span key={`blank-${index}`} />)}
            {Array.from({ length: days }, (_, index) => {
              const day = index + 1
              const key = asKey(new Date(Date.UTC(year, monthIndex, day)))
              const status = daySummary(results[key], key === currentDay && home?.today.rest)
              return (
                <button
                  key={key}
                  type="button"
                  data-state={status}
                  aria-label={`${monthIndex + 1}월 ${day}일 · ${legend[status]}`}
                  aria-pressed={selected === key}
                  aria-current={currentDay === key ? 'date' : undefined}
                  onClick={() => setSelected(key)}
                >{day}</button>
              )
            })}
          </div>
          <div className="growth-summary">
            <div>
              <strong>
                {shortDateFormat.format(selectedDate)} ({weekdayFormat.format(selectedDate)}) · {legend[summary]}
                {result && ` · ${formatPointChange(result.pointChange)}P`}
              </strong>
              {result && (
                <p>완료 {result.doneCount} / {result.targetCount} · 미완료 {result.targetCount - result.doneCount}개
                  {result.settleType === 'AUTO' && ' · 자동 결산'}
                </p>
              )}
            </div>
            <button type="button" disabled={!result} onClick={() => setShowReport(true)}>성적표 보기</button>
          </div>
        </section>
      )}
    </CampusDashboard>
  )
}
