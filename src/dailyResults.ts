import type { Todo } from './api/types'

export const weekdayFormat = new Intl.DateTimeFormat('ko-KR', { weekday: 'short', timeZone: 'UTC' })
export const shortDateFormat = new Intl.DateTimeFormat('en-US', { month: 'numeric', day: 'numeric', timeZone: 'UTC' })

export function previousDate(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
}

export function formatPointChange(points: number) {
  return points > 0 ? `+${points}` : points < 0 ? `−${-points}` : '0'
}

export function describeLevel(previous: number, current: number) {
  return previous === current ? `Lv.${current} 유지` : `Lv.${previous} → Lv.${current}`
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

export function weeklyRestCount(dateKey: string, days: string[]) {
  const from = restWeekStart(dateKey).toISOString().slice(0, 10)
  const until = nextRestWeek(dateKey).toISOString().slice(0, 10)
  return days.filter((day) => day >= from && day < until).length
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
