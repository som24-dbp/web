import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AddPlanTasks from '../components/AddPlanTasks'
import RestDayConfirmation from '../components/RestDayConfirmation'
import FinishDayConfirmation from '../components/FinishDayConfirmation'
import LevelChange from '../components/LevelChange'
import OverdueSettlement from '../components/OverdueSettlement'
import { readConfirmedPlan, saveConfirmedPlan, settleOverdue } from '../overdueSettlement'
import DailyReport from '../components/DailyReport'
import emptyCat from '../assets/home-empty-cat.svg'
import {
  applyAcceptedPasses, dateKeyFormat, growthTotal, levelProgress, planTasks, previousDate, readRestDays, readResults, resultTasks, shortDateFormat,
  statuses, weekdayFormat, weeklyRestCount, weeklyRestLimit, writeRestDay, writeResults,
  type DailyResult, type DailyResults, type PlanTaskId, type TaskStatus,
} from '../dailyResults'
import { readPersonalTodos, savePersonalTodo } from '../personalTodos'
import { setTeamTaskStatus } from '../localTeams'
import { readNickname, readSettlementTime } from '../profile'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'

function deadline(date: Date, days?: number) {
  if (days === undefined) return '마감 없음'
  const due = new Date(date)
  due.setUTCDate(due.getUTCDate() + days)
  return `${days === 0 ? 'D-day' : days < 0 ? `D+${-days}` : `D-${days}`} (${shortDateFormat.format(due)})`
}

const confirmedTimeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

function TodayPlan({ dateKey, results, onSave }: {
  dateKey: string
  results: DailyResults
  onSave: (result: DailyResult) => void
}) {
  const { state } = useLocation()
  const result = results[dateKey]
  const [storedPlan, setStoredPlan] = useState(() => readConfirmedPlan(dateKey))
  const settlementTime = readSettlementTime(dateKey)
  const nickname = readNickname() || '게스트'
  const currentTasks = planTasks(nickname, dateKey)
  const handedOff = storedPlan
    ? applyAcceptedPasses(resultTasks(storedPlan), storedPlan.confirmedAt, Date.now(), nickname).filter(({ passedTo }) => passedTo)
    : []
  const handedOffById = new Map(handedOff.map((task) => [task.id, task]))
  const currentIds = new Set(currentTasks.map(({ id }) => id))
  const legacyTasks = storedPlan
    ? resultTasks(storedPlan).filter(({ id, teamCode, personalId }) => !currentIds.has(id) && !teamCode && !personalId)
    : []
  const tasks = result ? resultTasks(result) : [
    ...currentTasks.map((task) => handedOffById.get(task.id) ?? task),
    ...handedOff.filter(({ id }) => !currentIds.has(id)),
    ...legacyTasks,
  ]
  const [statusError, setStatusError] = useState('')
  const carried = results[previousDate(dateKey)]?.carried ?? []
  const [selected, setSelected] = useState(() => result?.selected ?? storedPlan?.selected ?? carried.filter((id) => currentIds.has(id)))
  const [confirmedAt, setConfirmedAt] = useState(() => {
    const timestamp = result?.confirmedAt || storedPlan?.confirmedAt
    return timestamp ? new Date(timestamp) : undefined
  })
  const [rest, setRest] = useState(() => readRestDays().includes(dateKey))
  const [showReport, setShowReport] = useState(false)
  const [showLevelChange, setShowLevelChange] = useState(false)
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [confirmRest, setConfirmRest] = useState(false)
  const [restError, setRestError] = useState('')
  const [added, setAdded] = useState(result?.added ?? storedPlan?.added ?? [])
  const [taskStatuses, setTaskStatuses] = useState<Partial<Record<PlanTaskId, TaskStatus>>>(result?.statuses ?? storedPlan?.statuses ?? {})
  const [adding, setAdding] = useState(() => !!storedPlan && !result && state?.reopenPlan === true)
  const [suggested, setSuggested] = useState<PlanTaskId | undefined>(() =>
    typeof state?.createdTodoId === 'string' ? `personal:${state.createdTodoId}` : undefined,
  )
  const finished = !!result
  const draftTasks = tasks.filter(({ id, status }) => status !== 'done' || selected.includes(id))
  const empty = !finished && !confirmedAt && !rest && draftTasks.length === 0
  const today = new Date(`${dateKey}T00:00:00Z`)
  const planned = tasks.filter(({ id }) => selected.includes(id) || added.includes(id))
  const eligible = planned.filter(({ passedTo }) => !passedTo)
  const completed = eligible.filter(({ id, status }) => (taskStatuses[id] ?? status) === 'done')
  const unfinished = eligible.filter(({ id, status }) => (taskStatuses[id] ?? status) !== 'done')
  const importantCount = (confirmedAt ? eligible : planned).filter(({ important }) => important).length
  const importantCompleted = completed.filter(({ important }) => important).length
  const available = currentTasks.filter(({ id, passedTo, status }) =>
    !passedTo && status !== 'done' && !selected.includes(id) && !added.includes(id),
  )

  function persistPlan(at: Date, additions: PlanTaskId[], changes: typeof taskStatuses) {
    const snapshot = tasks.filter(({ id }) => selected.includes(id) || additions.includes(id))
    const finalStatuses = Object.fromEntries(snapshot.map(({ id, status }) => [id, changes[id] ?? status ?? 'todo']))
    const saved = { confirmedAt: at.toISOString(), selected, added: additions, statuses: finalStatuses, carried: [], taskSnapshot: snapshot, settlementAt: settlementTime }
    saveConfirmedPlan(dateKey, saved)
    setStoredPlan(saved)
    return saved
  }

  function toggle(id: PlanTaskId) {
    setSelected((ids) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id])
  }

  const beforeLevel = levelProgress(results, previousDate(dateKey)).level
  const after = levelProgress(results, dateKey)

  function updateRest(next: boolean) {
    try {
      writeRestDay(dateKey, next)
      setRest(next)
      setRestError('')
      setConfirmRest(false)
    } catch (failure) {
      setConfirmRest(false)
      setRestError(failure instanceof Error ? failure.message : '휴식일을 저장하지 못했습니다.')
    }
  }

  function finishDay() {
    if (!confirmedAt || finished) return
    const saved = persistPlan(confirmedAt, added, taskStatuses)
    const nextLevel = levelProgress({ ...results, [dateKey]: saved }, dateKey).level
    onSave(saved)
    setConfirmFinish(false)
    setAdding(false)
    if (beforeLevel !== nextLevel) setShowLevelChange(true)
    else setShowReport(true)
  }

  if (showLevelChange && result && beforeLevel !== after.level) {
    return (
      <section className="today-plan" aria-label="오늘의 계획">
        <LevelChange before={beforeLevel} after={after.level} points={after.points} onContinue={() => {
          setShowLevelChange(false)
          setShowReport(true)
        }} />
      </section>
    )
  }

  if (showReport && result) {
    return <DailyReport dateKey={dateKey} results={results} result={result}
      onClose={() => setShowReport(false)}
      onCarry={(ids) => onSave({ ...result, carried: ids })} />
  }

  return (
    <section className="today-plan" aria-labelledby="today-plan-title">
      <header className="today-plan-header">
        <div>
          <h1 id="today-plan-title">오늘의 계획</h1>
          <p>
            <time dateTime={dateKey}>{shortDateFormat.format(today)} ({weekdayFormat.format(today)})</time>
            {confirmedAt && <> · <time dateTime={confirmedAt.toISOString()}>{confirmedTimeFormat.format(confirmedAt)}</time> 확정</>}
            {' · 결산 '}{settlementTime}
          </p>
        </div>
        {confirmedAt ? !finished && (
          <button type="button" className="today-plan-add" aria-expanded={adding} onClick={() => setAdding(true)}>
            + 할 일 추가
          </button>
        ) : !finished && !empty && (
          <button type="button" className="today-plan-rest" onClick={() => {
            setRestError('')
            if (rest) updateRest(false)
            else setConfirmRest(true)
          }}>
            {rest ? '휴식일 취소' : '휴식일로 지정'}
          </button>
        )}
      </header>

      {restError && <p className="today-rest-error" role="alert">{restError}</p>}
      {confirmRest && (
        <RestDayConfirmation
          dateKey={dateKey}
          remaining={Math.max(0, weeklyRestLimit - weeklyRestCount(dateKey))}
          onCancel={() => setConfirmRest(false)}
          onConfirm={() => updateRest(true)}
        />
      )}
      {rest ? <p role="status">오늘은 휴식일입니다.</p> : empty ? (
        <div className="today-empty">
          <img src={emptyCat} alt="" />
          <h2>아직 할 일이 없어요</h2>
          <p>계획을 세우려면 할 일이 하나 이상 있어야 해요.<br />할 일이 없는 날은 점수 변화 없이 지나가요 (0점).</p>
          <Link to="/todos/new" state={{ fromEmptyPlan: true }}>+ 할 일 추가</Link>
        </div>
      ) : confirmedAt ? (
        <>
          {adding && !finished && (
            <AddPlanTasks
              candidates={available}
              suggested={suggested}
              onClose={() => { setAdding(false); setSuggested(undefined) }}
              onAdd={(ids) => {
                const additions = [...added, ...ids]
                persistPlan(confirmedAt, additions, taskStatuses)
                setAdded(additions)
                setAdding(false)
                setSuggested(undefined)
              }}
            />
          )}
          <div className="today-progress">
            <strong>{completed.length} / {eligible.length} 완료</strong>
            <span>중요 {importantCompleted} / {importantCount}</span>
            <progress aria-label="오늘 계획 완료율" max={eligible.length || 1} value={completed.length} />
          </div>
          <ul className="today-tasks confirmed-tasks">
            {[...eligible, ...planned.filter(({ passedTo }) => passedTo)].map((task) => (
              <li className={task.passedTo ? 'passed-task' : undefined} key={task.id}>
                <div>
                  <span className="today-task-title">
                    <strong>{task.title}</strong>
                    {task.team && <span className="task-team">팀 · {task.team}</span>}
                    {task.important && <span className="task-important">중요</span>}
                    {added.includes(task.id) && <span>확정 후 추가</span>}
                    {task.passedTo && <span>인계됨 → {task.passedTo}</span>}
                  </span>
                  <small>{task.passedTo ? '패스 수락됨 · 오늘 평가에서 제외' : (
                    <>{'★'.repeat(task.stars) + '☆'.repeat(5 - task.stars)} {task.dueIn === undefined ? '마감 없음' : task.dueIn < 0 ? `D+${-task.dueIn}` : task.dueIn ? `D-${task.dueIn}` : 'D-day'}</>
                  )}</small>
                </div>
                {!task.passedTo && (
                  <select
                    aria-label={`${task.title} 상태`}
                    value={taskStatuses[task.id] ?? task.status ?? 'todo'}
                    data-status={taskStatuses[task.id] ?? task.status ?? 'todo'}
                    disabled={finished}
                    onChange={(event) => {
                      const value = event.target.value as TaskStatus
                      try {
                        if (task.teamCode && typeof task.id === 'number') setTeamTaskStatus(task.teamCode, nickname, task.id, value)
                        if (task.personalId) {
                          const todo = readPersonalTodos().find(({ id }) => id === task.personalId)
                          if (todo) savePersonalTodo({ ...todo, status: value })
                        }
                        const changes = { ...taskStatuses, [task.id]: value }
                        persistPlan(confirmedAt, added, changes)
                        setTaskStatuses(changes)
                        setStatusError('')
                      } catch {
                        setStatusError('할 일 상태를 저장하지 못했습니다.')
                      }
                    }}
                  >
                    {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                )}
              </li>
            ))}
          </ul>
          {statusError && <p role="alert">{statusError}</p>}
          <footer className="today-plan-footer confirmed-footer">
            {finished ? (
              <><strong role="status">하루를 마쳤습니다.</strong><button type="button" onClick={() => setShowReport(true)}>성적표 보기</button></>
            ) : (
              <>
                <span>결산 시각 {settlementTime}</span>
                <button type="button" onClick={() => {
                  if (unfinished.length) setConfirmFinish(true)
                  else {
                    try { finishDay() } catch { setStatusError('성적표를 저장하지 못했습니다.') }
                  }
                }}>하루 마치기</button>
              </>
            )}
          </footer>
          {confirmFinish && !finished && (
            <FinishDayConfirmation titles={unfinished.map(({ title }) => title)}
              onCancel={() => setConfirmFinish(false)}
              onConfirm={finishDay} />
          )}
        </>
      ) : (
        <>
          <p className="today-plan-hint">오늘 할 일을 골라 계획을 확정하세요 (1개 이상) · 점수순</p>
          <ul className="today-tasks">
            {draftTasks.map((task) => (
              <li key={task.id}>
                <label>
                  <input type="checkbox" checked={selected.includes(task.id)} onChange={() => toggle(task.id)} />
                  <span>
                    <span className="today-task-title">
                      <strong>{task.title}</strong>
                      {task.team && <span className="task-team">팀 · {task.team}</span>}
                      {task.important && <span className="task-important">중요</span>}
                      {(task.carried || carried.includes(task.id)) && <span>어제 이월</span>}
                    </span>
                    <small><span aria-label={`별점 ${task.stars}점`}>{'★'.repeat(task.stars) + '☆'.repeat(5 - task.stars)}</span> {deadline(today, task.dueIn)} · {task.score}점</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <footer className="today-plan-footer">
            <span>{selected.length}개 선택 · 중요 {importantCount}개</span>
            <button type="button" disabled={planned.length === 0} onClick={() => {
              const started = new Date()
              persistPlan(started, added, taskStatuses)
              setConfirmedAt(started)
            }}>
              계획 확정
            </button>
          </footer>
        </>
      )}
    </section>
  )
}

export default function Home() {
  const now = useCampusClock()
  const [results, setResults] = useState(readResults)
  const dateKey = dateKeyFormat.format(now)
  const minute = Math.floor(now.getTime() / 60_000)
  useEffect(() => {
    const current = readResults()
    const settled = settleOverdue(new Date(minute * 60_000), current)
    if (settled !== current) {
      writeResults(settled)
      setResults(settled)
    }
  }, [minute])

  const pending = Object.keys(results).filter((day) => results[day].automatic && !results[day].acknowledged).sort()

  function acknowledge() {
    const next = { ...results }
    for (const day of pending) next[day] = { ...next[day], acknowledged: true }
    writeResults(next)
    setResults(next)
  }

  function saveResult(result: DailyResult) {
    const next = { ...results, [dateKey]: result }
    writeResults(next)
    setResults(next)
  }

  return (
    <CampusDashboard now={now} growthPoints={growthTotal(results)} level={levelProgress(results).level}>
      <TodayPlan key={dateKey} dateKey={dateKey} results={results} onSave={saveResult} />
      {pending.length > 0 && <OverdueSettlement days={pending} results={results} onClose={acknowledge} />}
    </CampusDashboard>
  )
}
