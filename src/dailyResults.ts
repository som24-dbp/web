import type { Todo } from './api/types'
import { personalStorageKey } from './localSession'
import { levelMinimums, promotionStreak } from './config'
import { readTeams } from './localTeams'
import { importantScore, priorityScore, readPersonalTodos } from './personalTodos'

export type PlanTaskId = string | number

export type PlanTask = {
  id: PlanTaskId
  title: string
  stars: number
  score: number
  dueIn?: number
  team?: string
  teamCode?: string
  assignee?: string
  personalId?: string
  status?: TaskStatus
  important?: boolean
  carried?: boolean
  passedTo?: string
}

const sampleTasks: PlanTask[] = [
  { id: 1, title: 'ERD 검토', stars: 4, dueIn: 0, score: 70, team: '데베프', important: true },
  { id: 2, title: '알고리즘 과제 3', stars: 4, dueIn: 1, score: 65, important: true, carried: true },
  { id: 3, title: 'DAO 테스트 코드', stars: 3, dueIn: 3, score: 45, team: '데베프', passedTo: '정현' },
  { id: 4, title: '영어 단어 외우기', stars: 2, dueIn: 6, score: 25 },
  { id: 5, title: '동아리 회의록 정리', stars: 1, score: 10 },
]

export const dateKeyFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })
export const weekdayFormat = new Intl.DateTimeFormat('ko-KR', { weekday: 'short', timeZone: 'UTC' })
export const shortDateFormat = new Intl.DateTimeFormat('en-US', { month: 'numeric', day: 'numeric', timeZone: 'UTC' })

export const statuses = { todo: '미완료', doing: '진행 중', done: '완료' } as const
export type TaskStatus = keyof typeof statuses

export type DailyResult = {
  confirmedAt: string
  selected: PlanTaskId[]
  added: PlanTaskId[]
  statuses: Partial<Record<PlanTaskId, TaskStatus>>
  carried: PlanTaskId[]
  taskSnapshot?: PlanTask[]
  automatic?: boolean
  acknowledged?: boolean
  outcome?: 'unconfirmed' | 'empty' | 'rest' | 'complete' | 'partial' | 'incomplete'
  settlementAt?: string
  pointChange?: number
}
export type DailyResults = Record<string, DailyResult>

const resultsKey = 'somtodo.dailyResults'

export function previousDate(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
}

export function resultTasks(result: DailyResult) {
  return result.taskSnapshot ?? sampleTasks.filter(({ id }) => result.selected.includes(id) || result.added.includes(id))
}

export function earnedPoints(result: DailyResult) {
  return result.pointChange ?? 2 * resultTasks(result).filter(({ id, passedTo }) => !passedTo && result.statuses[id] === 'done').length
}

export function readResults(): DailyResults {
  try {
    return JSON.parse(window.localStorage.getItem(personalStorageKey(resultsKey)) ?? '{}') ?? {}
  } catch {
    return {}
  }
}


export function growthTotal(results: DailyResults, before?: string) {
  return Object.entries(results).filter(([day]) => !before || day < before)
    .sort(([a], [b]) => a.localeCompare(b))
    .reduce((total, [, result]) => Math.max(0, total + earnedPoints(result)), 0)
}

export function formatPointChange(points: number) {
  return points > 0 ? `+${points}` : points < 0 ? `−${-points}` : '0'
}

export function levelProgress(results: DailyResults, through?: string) {
  let points = 0
  let level = 1
  let streak = 0
  let previous: string | undefined
  for (const [day, result] of Object.entries(results).sort(([a], [b]) => a.localeCompare(b))) {
    if (through && day > through) break
    if (previous !== previousDate(day)) streak = 0
    points = Math.max(0, points + earnedPoints(result))
    previous = day
    if (result.outcome === 'rest') continue
    const eligible = resultTasks(result).filter(({ passedTo }) => !passedTo)
    const complete = eligible.length > 0 && eligible.every(({ id }) => result.statuses[id] === 'done')
    streak = complete ? streak + 1 : 0
    if (points < levelMinimums[level - 1]) {
      while (level > 1 && points < levelMinimums[level - 1]) level -= 1
    } else if (level < levelMinimums.length && points >= levelMinimums[level] && streak >= promotionStreak) {
      level += 1
      streak = 0
    }
  }
  return { level, points, streak: through && previous !== through ? 0 : streak }
}

export function describeLevel(previous: number, current: number) {
  return previous === current ? `Lv.${current} 유지` : `Lv.${previous} → Lv.${current}`
}

export function writeResults(results: DailyResults) {
  window.localStorage.setItem(personalStorageKey(resultsKey), JSON.stringify(results))
}

const restDaysKey = 'somtodo.restDays'

export function readRestDays(): string[] {
  try {
    const days: unknown = JSON.parse(window.localStorage.getItem(personalStorageKey(restDaysKey)) ?? '[]')
    return Array.isArray(days) ? days.filter((day): day is string => typeof day === 'string') : []
  } catch {
    return []
  }
}

export const weeklyRestLimit = 1

function restWeekStart(dateKey: string) {
  const monday = new Date(`${dateKey}T00:00:00Z`)
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7)
  return monday
}

export function nextRestWeek(dateKey: string) {
  const monday = restWeekStart(dateKey)
  monday.setUTCDate(monday.getUTCDate() + 7)
  return monday
}

export function weeklyRestCount(dateKey: string, days = readRestDays()) {
  const from = restWeekStart(dateKey).toISOString().slice(0, 10)
  const until = nextRestWeek(dateKey).toISOString().slice(0, 10)
  return days.filter((day) => day >= from && day < until).length
}

export function writeRestDay(dateKey: string, rest: boolean) {
  const days = new Set(readRestDays())
  if (rest && !days.has(dateKey) && weeklyRestCount(dateKey, [...days]) >= weeklyRestLimit) {
    throw new Error('이번 주 휴식일을 이미 사용했어요.')
  }
  if (rest) days.add(dateKey)
  else days.delete(dateKey)
  window.localStorage.setItem(personalStorageKey(restDaysKey), JSON.stringify([...days]))
}


export function planTasks(nickname: string, dateKey: string): PlanTask[] {
  const assigned = readTeams().flatMap((team) => (team.tasks ?? [])
    .filter(({ assignee }) => assignee === nickname)
    .map((task) => {
      const score = priorityScore(task.importance, task.dueDate, dateKey)
      return {
        id: task.id,
        title: task.title,
        stars: task.importance,
        score,
        team: team.name,
        teamCode: team.code,
        assignee: task.assignee,
        status: task.status,
        important: score >= importantScore,
        dueIn: task.dueDate ? (Date.parse(task.dueDate) - Date.parse(dateKey)) / 86_400_000 : undefined,
      }
    }))
  const personal = readPersonalTodos().map((task) => {
    const score = priorityScore(task.importance, task.dueDate, dateKey)
    return {
      id: `personal:${task.id}`,
      personalId: task.id,
      title: task.title,
      stars: task.importance,
      score,
      status: task.status,
      important: score >= importantScore,
      dueIn: task.dueDate ? (Date.parse(task.dueDate) - Date.parse(dateKey)) / 86_400_000 : undefined,
    }
  })
  return [...assigned, ...personal].sort((first, second) => second.score - first.score)
}

export function taskTiming(task: { status: TaskStatus; completedAt?: string; dueDate: string }, today: string) {
  if (task.status === 'done' && task.completedAt) {
    const dateKey = dateKeyFormat.format(new Date(task.completedAt))
    return `${shortDateFormat.format(new Date(dateKey))} 완료`
  }
  if (!task.dueDate) return '마감 없음'
  const days = (Date.parse(task.dueDate) - Date.parse(today)) / 86_400_000
  const countdown = days === 0 ? 'D-day' : days > 0 ? `D-${days}` : `D+${-days}`
  return `${countdown} (${shortDateFormat.format(new Date(task.dueDate))})`
}

export function applyAcceptedPasses(tasks: PlanTask[], confirmedAt: string, through: number, nickname?: string) {
  const teams = readTeams()
  return tasks.map((task) => {
    if (!task.teamCode || task.passedTo) return task
    const pass = teams.find(({ code }) => code === task.teamCode)?.passes
      ?.filter((entry) => entry.taskId === task.id && entry.status === 'accepted'
        && entry.from === (task.assignee ?? nickname) && entry.respondedAt
        && entry.respondedAt >= confirmedAt && Date.parse(entry.respondedAt) <= through)
      .sort((a, b) => (a.respondedAt ?? '').localeCompare(b.respondedAt ?? ''))[0]
    return pass ? { ...task, passedTo: pass.to } : task
  })
}

export function todoTiming(todo: Todo, today: string) {
  if (todo.status === 'COMPLETED' && todo.completedAt) {
    return `${shortDateFormat.format(new Date(todo.completedAt.slice(0, 10)))} 완료`
  }
  if (!todo.dueDate) return '마감 없음'
  const days = Math.round((Date.parse(todo.dueDate) - Date.parse(today)) / 86_400_000)
  const countdown = days === 0 ? 'D-day' : days > 0 ? `D-${days}` : `D+${-days}`
  return `${countdown} (${shortDateFormat.format(new Date(todo.dueDate))})`
}
