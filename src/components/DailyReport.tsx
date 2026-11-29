import { readSettlementTime } from '../profile'
import { settlementLabel } from '../overdueSettlement'
import { describeLevel, earnedPoints, formatPointChange, growthTotal, levelProgress, previousDate, resultTasks, shortDateFormat, type DailyResult, type DailyResults, type PlanTaskId } from '../dailyResults'

export default function DailyReport({ dateKey, results, result, onClose, onCarry }: {
  dateKey: string
  results: DailyResults
  result: DailyResult
  onClose: () => void
  onCarry?: (ids: PlanTaskId[]) => void
}) {
  const planned = resultTasks(result)
  const handedOff = planned.filter(({ passedTo }) => passedTo)
  const eligible = planned.filter(({ passedTo }) => !passedTo)
  const completed = eligible.filter(({ id }) => result.statuses[id] === 'done')
  const incomplete = eligible.filter(({ id }) => result.statuses[id] !== 'done')
  const important = eligible.filter(({ important }) => important)
  const importantDone = completed.filter(({ important }) => important)
  const points = earnedPoints(result)
  const priorPoints = growthTotal(results, dateKey)

  const { level, streak } = levelProgress(results, dateKey)
  const previousLevel = levelProgress(results, previousDate(dateKey)).level

  const metrics = [
    { label: '전체 완료', value: `${completed.length} / ${eligible.length}`, note: handedOff.length ? `인계 ${handedOff.length}건 제외` : '계획에 포함된 할 일' },
    { label: '중요 작업', value: `${importantDone.length} / ${important.length}`, note: important.length && importantDone.length === important.length ? '모두 완료' : '중요 할 일 기준' },
    { label: '포인트', value: formatPointChange(points), note: `${priorPoints} → ${Math.max(0, priorPoints + points)}` },
    { label: '연속 완료', value: `${streak}일`, note: streak ? '계획 모두 완료' : '전체 완료 기준' },
  ]

  return (
    <section className="today-plan daily-report" aria-labelledby="daily-report-title">
      <button type="button" className="report-back" onClick={onClose}>◀ 뒤로</button>
      <header className="today-plan-header">
        <div>
          <h1 id="daily-report-title">{shortDateFormat.format(new Date(`${dateKey}T00:00:00Z`))} 성적표</h1>
          <p>{result.automatic ? `자동 결산 · ${settlementLabel(result)}` : '직접 마침'} · {result.settlementAt ?? readSettlementTime(dateKey)} 기준</p>
        </div>
        <strong className="report-level">{describeLevel(previousLevel, level)}</strong>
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
        {[...completed, ...incomplete, ...handedOff].map((task) => {
          const status = task.passedTo ? 'passed' : result.statuses[task.id] === 'done' ? 'done' : 'incomplete'
          return (
            <li key={task.id} data-result={status}>
              <span className="today-task-title">
                <strong>{task.title}</strong>
                {task.team && <span className="task-team">팀 · {task.team}</span>}
                {task.important && <span className="task-important">중요</span>}
                {result.added.includes(task.id) && <span>확정 후 추가</span>}
              </span>
              <span className="report-result">{status === 'passed' ? '인계' : status === 'done' ? '완료' : '미완료'}</span>
            </li>
          )
        })}
      </ul>
      <footer className="today-plan-footer report-footer">
        {onCarry && <button type="button" className="report-carry" disabled={!incomplete.length || !!result.carried.length} onClick={() => onCarry(incomplete.map(({ id }) => id))}>
          {result.carried.length ? '내일로 이월 완료' : '미완료 내일로 이월'}
        </button>}
        <button type="button" onClick={onClose}>확인</button>
      </footer>
    </section>
  )
}

