import { personalStorageKey } from './localSession'
import type { TaskStatus } from './dailyResults'

export const categories = ['학교', '개인', '동아리', '기타'] as const
export type Category = (typeof categories)[number]
export type PersonalTodo = {
  id: string
  title: string
  memo: string
  importance: number
  dueDate: string
  category: Category
  status: TaskStatus
  completedAt?: string
}

const key = 'somtodo.personalTodos'
export const importantScore = 55

export function readPersonalTodos(): PersonalTodo[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(personalStorageKey(key)) ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

export function savePersonalTodo(todo: PersonalTodo) {
  const todos = readPersonalTodos()
  const previous = todos.find(({ id }) => id === todo.id)
  const completedAt = todo.status === 'done' ? previous?.completedAt ?? new Date().toISOString() : undefined
  const updated = { ...todo, completedAt }
  const next = todos.some(({ id }) => id === todo.id)
    ? todos.map((entry) => entry.id === todo.id ? updated : entry)
    : [...todos, updated]
  window.localStorage.setItem(personalStorageKey(key), JSON.stringify(next))
}

export function deletePersonalTodo(id: string) {
  const next = readPersonalTodos().filter((todo) => todo.id !== id)
  window.localStorage.setItem(personalStorageKey(key), JSON.stringify(next))
}

export function priorityScore(importance: number, dueDate: string, today: string) {
  if (!dueDate) return importance * 10
  const days = (Date.parse(dueDate) - Date.parse(today)) / 86_400_000
  const urgency = days <= 0 ? 30 : days <= 2 ? 25 : days <= 3 ? 15 : days <= 7 ? 5 : 0
  return importance * 10 + urgency
}
