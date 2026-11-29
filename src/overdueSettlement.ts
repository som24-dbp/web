import { personalStorageKey } from './localSession'
import { applyAcceptedPasses, dateKeyFormat, earnedPoints, growthTotal, readRestDays, readResults, resultTasks, type DailyResult, type DailyResults, type PlanTaskId } from './dailyResults'
import { readPlanAvailability } from './planAvailability'
import { readSettlementTime } from './profile'

const plansKey = 'somtodo.confirmedPlans'

function readConfirmedPlans(): DailyResults {
  try {
    return JSON.parse(window.localStorage.getItem(personalStorageKey(plansKey)) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

export function readConfirmedPlan(dateKey: string) {
  return readConfirmedPlans()[dateKey]
}

export function saveConfirmedPlan(dateKey: string, plan: DailyResult) {
  window.localStorage.setItem(personalStorageKey(plansKey), JSON.stringify({ ...readConfirmedPlans(), [dateKey]: plan }))
}

function openPlanWithTask(dateKey: string, taskId: PlanTaskId) {
  if (readResults()[dateKey]) return undefined
  const plan = readConfirmedPlan(dateKey)
  return plan && (plan.selected.includes(taskId) || plan.added.includes(taskId)) ? plan : undefined
}

export function isTaskInOpenPlan(dateKey: string, taskId: PlanTaskId) {
  return !!openPlanWithTask(dateKey, taskId)
}

export function deleteTaskAndUpdatePlan(dateKey: string, taskId: PlanTaskId, deleteTask: () => void) {
  const plan = openPlanWithTask(dateKey, taskId)
  if (!plan) {
    deleteTask()
    return
  }

  const statuses = { ...plan.statuses }
  delete statuses[taskId]
  saveConfirmedPlan(dateKey, {
    ...plan,
    selected: plan.selected.filter((id) => id !== taskId),
    added: plan.added.filter((id) => id !== taskId),
    statuses,
    taskSnapshot: plan.taskSnapshot?.filter(({ id }) => id !== taskId),
  })

  try {
    deleteTask()
  } catch (failure) {
    saveConfirmedPlan(dateKey, plan)
    throw failure
  }
}

const outcomes = {
  unconfirmed: '계획 미확정',
  empty: '할 일 없음',
  rest: '휴식일',
  complete: '전부 완료',
  partial: '일부 완료',
  incomplete: '미완료',
}

export function settlementLabel(result: DailyResult) {
  return result.outcome ? outcomes[result.outcome] : '정산 완료'
}

function nextDateKey(day: string) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

function cutoff(day: string, time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  const civilDay = Date.parse(`${day}T00:00:00+09:00`)
  const cutoffHour = hours < 12 ? hours + 24 : hours
  return civilDay + (cutoffHour * 60 + minutes) * 60_000
}

export function settleOverdue(
  now: Date,
  results: DailyResults,
  plans = readConfirmedPlans(),
  rests = readRestDays(),
  timeForDay = readSettlementTime,
  availability = readPlanAvailability(),
) {
  const first = [...Object.keys(plans), ...Object.keys(results).filter((day) => results[day].confirmedAt)].sort()[0]
  const today = dateKeyFormat.format(now)
  if (!first || first >= today) return results

  const observed = Object.entries(availability).sort(([a], [b]) => a.localeCompare(b))
  let observation = 0
  let knownAvailability: boolean | undefined
  let updated = results
  let balance = growthTotal(results, first)
  for (let day = first; day < today; day = nextDateKey(day)) {
    while (observed[observation] && observed[observation][0] <= day) {
      knownAvailability = observed[observation][1]
      observation += 1
    }
    const existing = results[day]
    if (existing) {
      balance = Math.max(0, balance + earnedPoints(existing))
      continue
    }
    const settlementAt = timeForDay(day)
    const deadline = cutoff(day, settlementAt)
    if (deadline > now.getTime()) break

    const plan = plans[day]
    const taskSnapshot = plan ? applyAcceptedPasses(resultTasks(plan), plan.confirmedAt, deadline) : []
    const eligible = taskSnapshot.filter(({ passedTo }) => !passedTo)
    const done = eligible.filter(({ id }) => plan.statuses[id] === 'done').length
    const outcome: NonNullable<DailyResult['outcome']> = rests.includes(day) ? 'rest'
      : !plan ? (knownAvailability === false ? 'empty' : 'unconfirmed')
        : done === 0 ? 'incomplete' : done === eligible.length ? 'complete' : 'partial'
    const points = outcome === 'unconfirmed' ? -5 : outcome === 'partial' ? 1 : outcome === 'complete' ? done * 2 : 0
    const pointChange = Math.max(-balance, points)
    balance += pointChange
    if (updated === results) updated = { ...results }
    updated[day] = {
      ...(plan ?? { confirmedAt: '', selected: [], added: [], statuses: {}, carried: [] }),
      taskSnapshot,
      automatic: true,
      outcome,
      pointChange,
      settlementAt,
    }
  }
  return updated
}
