import { useState } from 'react'
import { carryItems, getReport } from '../api/plan'
import type { DailyReport as Report } from '../api/types'
import { messageOf, useResource } from '../api/useResource'
import { describeLevel, formatPointChange, previousDate, shortDateFormat } from '../dailyResults'
import { businessDateKey } from '../personalTodos'

export function ReportDetail({ date, onClose }: { date: string; onClose: () => void }) {
  const { data, fallback } = useResource(date, () => getReport(date))
  if (!data) return <><button className="report-back" onClick={onClose}>◀ 뒤로</button>{fallback}</>
  return <DailyReport key={date} result={data} onClose={onClose} />
}

export default function DailyReport({ result: initial, onClose }: { result: Report; onClose: () => void }) {
  const [result, setResult] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { date: dateKey, items: planned } = result
  const today = businessDateKey()
  const canCarry = dateKey === today || dateKey === previousDate(today)
  const incomplete = planned.filter(item => item.result === 'NOT_DONE' && item.todoId && !item.carried)
  const [selected, setSelected] = useState(() => incomplete.map(item => item.id))
  async function carry() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      setResult(await carryItems(dateKey, selected))
      setSelected([])
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }
  const metrics = [
    { label: '전체 완료', value: `${result.doneCount} / ${result.targetCount}`, note: result.handoverCount ? `인계 ${result.handoverCount}건 제외` : '평가 대상' },
    { label: '중요 작업', value: `${result.importantDone} / ${result.importantCount}`, note: '확정 당시 기준' },
    { label: '포인트', value: formatPointChange(result.pointChange), note: `누적 ${result.pointAfter}P` },
    { label: '연속 완료', value: `${result.streakAfter}일`, note: '결산 후 기준' },
  ]

  return (
    <section className="today-plan daily-report" aria-labelledby="daily-report-title">
      <button type="button" className="report-back" onClick={onClose}>◀ 뒤로</button>
      <header className="today-plan-header">
        <div>
          <h1 id="daily-report-title">{shortDateFormat.format(new Date(`${dateKey}T00:00:00Z`))} 성적표</h1>
          <p>{result.settleType === 'AUTO' ? '자동 결산' : '직접 마침'} · {result.rest ? '휴식일' : result.confirmed ? '계획 확정' : '계획 미확정'}</p>
        </div>
        <strong className="report-level">{describeLevel(result.levelBefore, result.levelAfter)}</strong>
      </header>
      <dl className="report-metrics">
        {metrics.map(({ label, value, note }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd><strong>{value}</strong><small>{note}</small></dd>
          </div>
        ))}
      </dl>
      <h2>항목별 결과</h2>
      {!planned.length && <p className="today-plan-hint">집계할 할 일이 없습니다.</p>}
      <ul className="today-tasks report-tasks">
        {planned.map((task) => {
          const status = task.result === 'HANDED_OVER' ? 'passed' : task.result === 'DONE' ? 'done' : 'incomplete'
          return (
            <li key={task.id} data-result={status}>
              <span className="today-task-title">
                {canCarry && incomplete.includes(task) && <input type="checkbox" aria-label={`${task.title} 이월`}
                  disabled={busy} checked={selected.includes(task.id)}
                  onChange={() => setSelected(ids => ids.includes(task.id) ? ids.filter(id => id !== task.id) : [...ids, task.id])} />}
                {task.carried && <span>이월 완료</span>}
                <strong>{task.title}</strong>
                {task.important && <span className="task-important">중요</span>}
                {task.addedLate && <span>확정 후 추가</span>}
              </span>
              <span className="report-result">{status === 'passed' ? '인계' : status === 'done' ? '완료' : '미완료'}</span>
            </li>
          )
        })}
      </ul>
      {error && <p role="alert">{error}</p>}
      <footer className="today-plan-footer report-footer">
        {canCarry && incomplete.length > 0 && <button className="report-carry" disabled={busy || !selected.length} onClick={carry}>
          선택한 {selected.length}개 이월
        </button>}
        <button type="button" onClick={onClose}>확인</button>
      </footer>
    </section>
  )
}

