import OverdueSettlement from '../components/OverdueSettlement'
import { currentUser } from '../profile'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AddPlanTasks from '../components/AddPlanTasks'
import RestDayConfirmation from '../components/RestDayConfirmation'
import FinishDayConfirmation from '../components/FinishDayConfirmation'
import LevelChange from '../components/LevelChange'
import DailyReport from '../components/DailyReport'
import { useResource, messageOf } from '../api/useResource'
import * as plans from '../api/plan'
import { changeTeamTaskStatus } from '../api/team'
import { changeTodoStatus } from '../api/todo'
import type { DailyReport as Report, TodayPlan as Plan, TodoStatus } from '../api/types'
import { refreshHome } from '../homeStore'
import { businessDateKey } from '../personalTodos'
import { settlementTime } from '../config'
import emptyCat from '../assets/home-empty-cat.svg'
import { shortDateFormat, weekdayFormat, weeklyRestCount, weeklyRestLimit } from '../dailyResults'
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

const statuses = { PLANNED: '미완료', IN_PROGRESS: '진행 중', COMPLETED: '완료' }

function TodayPlan({ initial }: { initial: Plan }) {
  const { state } = useLocation()
  const [plan, setPlan] = useState(initial)
  const [selected, setSelected] = useState<string[]>([])
  const [adding, setAdding] = useState(!!state?.reopenPlan)
  const [confirmRest, setConfirmRest] = useState(false)
  const [remaining, setRemaining] = useState(0)
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [report, setReport] = useState<Report>()
  const [showLevelChange, setShowLevelChange] = useState(false)
  const [error, setError] = useState('')
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const { date: dateKey, rest, confirmed, settled: finished } = plan
  const today = new Date(dateKey)
  const confirmedAt = plan.confirmedAt && new Date(plan.confirmedAt)
  const draftTasks = plan.candidates.filter(item => !item.inTodayPlan).map(item => ({
    id: item.id, title: item.title, stars: item.importance, team: item.team?.name,
    score: item.priorityScore, important: item.important, carried: item.carried,
    dueIn: item.dueDate ? (Date.parse(item.dueDate) - Date.parse(dateKey)) / 86400000 : undefined,
  }))
  useEffect(() => {
    if (busy || adding || report || finished) return
    let active = true
    function refresh() {
      plans.getTodayPlan().then(next => {
        if (!active) return
        setPlan(next)
        setSelected(ids => ids.filter(id => next.candidates.some(item => item.id === id && !item.inTodayPlan)))
      }).catch(error => { if (active) setError(messageOf(error)) })
    }
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
    }
  }, [busy, adding, report, finished])

  const empty = !confirmed && !draftTasks.length
  const eligible = plan.items.filter(item => item.result !== 'HANDED_OVER')
  const completed = eligible.filter(item => item.todoStatus === 'COMPLETED')
  const unfinished = eligible.filter(item => item.todoStatus !== 'COMPLETED')
  const importantCount = (confirmed ? eligible : draftTasks.filter(item => selected.includes(item.id)))
    .filter(item => item.important).length
  const importantCompleted = completed.filter(item => item.important).length

  function toggle(id: string) {
    setSelected(ids => ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id])
  }

  async function run(action: () => Promise<void>) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    try {
      await action()
      void refreshHome()
    } catch (failure) {
      setError(messageOf(failure))
      // A second tab or another team member may have changed the plan.
      try { setPlan(await plans.getTodayPlan()) } catch { /* keep the original error */ }
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  function updateRest(mark: boolean) {
    setConfirmRest(false)
    void run(async () => setPlan(await (mark ? plans.markRestDay() : plans.cancelRestDay())))
  }

  function finishDay() {
    setConfirmFinish(false)
    void run(async () => {
      const result = await plans.finishDay()
      setReport(result)
      setShowLevelChange(result.levelChange !== 'SAME')
      setPlan(previous => ({ ...previous, settled: true }))
    })
  }

  async function addItems(ids: string[]) {
    try {
      for (const id of ids) setPlan(await plans.addPlanItem(id))
    } catch (error) {
      const latest = await plans.getTodayPlan().catch(() => null)
      if (latest) setPlan(latest)
      if (latest?.settled) setError(messageOf(error))
      throw error
    }
    setAdding(false)
    void refreshHome()
  }

  if (report && showLevelChange) {
    return <section className="today-plan">
      <LevelChange before={report.levelBefore} after={report.levelAfter} points={report.pointAfter}
        onContinue={() => setShowLevelChange(false)} />
    </section>
  }
  if (report) return <DailyReport result={report} onClose={() => setReport(undefined)} />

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
        {!finished && (confirmed ? (
          <button type="button" disabled={busy} className="today-plan-add" aria-expanded={adding} onClick={() => setAdding(true)}>
            + 할 일 추가
          </button>
        ) : (
          <button type="button" disabled={busy} className="today-plan-rest" onClick={() => {
            if (rest) updateRest(false)
            else void run(async () => {
              const reports = await plans.listReports()
              setRemaining(Math.max(0, weeklyRestLimit - weeklyRestCount(dateKey, reports.filter(r => r.rest).map(r => r.date))))
              setConfirmRest(true)
            })
          }}>
            {rest ? '휴식일 취소' : '휴식일로 지정'}
          </button>
        ))}
      </header>

      {error && <p className="today-rest-error" role="alert">{error}</p>}
      {confirmRest && (
        <RestDayConfirmation
          dateKey={dateKey}
          remaining={remaining}
          onCancel={() => setConfirmRest(false)}
          onConfirm={() => updateRest(true)}
        />
      )}
      {finished ? (
        <div className="today-empty">
          <h2>하루를 마쳤습니다.</h2>
          <button disabled={busy} onClick={() => run(async () => setReport(await plans.getReport(dateKey)))}>성적표 보기</button>
        </div>
      ) : rest ? <p role="status">오늘은 휴식일입니다.</p> : empty ? (
        <div className="today-empty">
          <img src={emptyCat} alt="" />
          <h2>아직 할 일이 없어요</h2>
          <p>계획을 세우려면 할 일이 하나 이상 있어야 해요.<br />마감일과 중요도를 입력하면 우선순위를 계산해요.</p>
          <Link to="/todos/new" state={{ fromEmptyPlan: true }}>+ 할 일 추가</Link>
        </div>
      ) : confirmed ? (
        <>
          {adding && !finished && (
            <AddPlanTasks
              candidates={draftTasks}
              suggested={state?.createdTodoId}
              onClose={() => setAdding(false)}
              onAdd={addItems}
            />
          )}
          <div className="today-progress">
            <strong>{completed.length} / {eligible.length} 완료</strong>
            <span>중요 {importantCompleted} / {importantCount}</span>
            <progress aria-label="오늘 계획 완료율" max={eligible.length || 1} value={completed.length} />
          </div>
          <ul className="today-tasks confirmed-tasks">
            {plan.items.map(item => {
              const handed = item.result === 'HANDED_OVER'
              const todoId = item.todoId
              return (
                <li className={handed ? 'passed-task' : undefined} key={item.id}>
                  <div>
                    <span className="today-task-title">
                      <strong>{item.title}</strong>
                      {item.teamId && <span className="task-team">팀 작업</span>}
                      {item.important && <span className="task-important">중요</span>}
                      {item.addedLate && <span>확정 후 추가</span>}
                    </span>
                    <small>{handed ? '인계됨 · 평가 제외' : item.scoreSnapshot != null && `확정 점수 ${item.scoreSnapshot}점`}</small>
                  </div>
                  {!handed && todoId && item.todoStatus && (
                    <select aria-label={`${item.title} 상태`} value={item.todoStatus} disabled={busy}
                      data-status={item.todoStatus === 'COMPLETED' ? 'done' : item.todoStatus === 'IN_PROGRESS' ? 'doing' : 'todo'}
                      onChange={event => {
                        const status = event.target.value as TodoStatus
                        void run(async () => {
                          if (item.teamId) await changeTeamTaskStatus(item.teamId, todoId, status)
                          else await changeTodoStatus(todoId, status)
                          setPlan(await plans.getTodayPlan())
                        })
                      }}>
                      {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  )}
                </li>
              )
            })}
          </ul>
          <footer className="today-plan-footer confirmed-footer">
            <span>결산 시각 {settlementTime}</span>
            <button type="button" disabled={busy} onClick={() => unfinished.length ? setConfirmFinish(true) : finishDay()}>
              하루 마치기
            </button>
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
                      {task.carried && <span>어제 이월</span>}
                    </span>
                    <small><span aria-label={`별점 ${task.stars}점`}>{'★'.repeat(task.stars) + '☆'.repeat(5 - task.stars)}</span> {deadline(today, task.dueIn)} · {task.score}점</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <footer className="today-plan-footer">
            <span>{selected.length}개 선택 · 중요 {importantCount}개</span>
            <button type="button" disabled={busy || !selected.length}
              onClick={() => run(async () => setPlan(await plans.confirmPlan(selected)))}>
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
  const date = businessDateKey(now)
  const { data, fallback } = useResource(date, plans.getTodayPlan)
  const { data: reports } = useResource(date, plans.listReports)
  const seenKey = `somtodo.lastAutoReport.${currentUser()?.id}`
  const [seen, setSeen] = useState(() => localStorage.getItem(seenKey))
  const recent = reports?.filter(report => report.settleType === 'AUTO' && (!seen || report.date > seen)) ?? []

  return (
    <CampusDashboard now={now}>
      {data ? <TodayPlan key={data.date} initial={data} /> : fallback}
      {data && recent.length > 0 && <OverdueSettlement reports={recent} onClose={() => {
        setSeen(recent[0].date)
        localStorage.setItem(seenKey, recent[0].date)
      }} />}
    </CampusDashboard>
  )
}
