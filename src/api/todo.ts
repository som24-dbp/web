import { request } from './client'
import type { Category, Id, Todo, TodoFilter, TodoInput, TodoStatus } from './types'

// 개인 투두 (내 소유이면서 팀 작업이 아닌 것, 우선순위 점수순)
export function listTodos(filter: TodoFilter = {}) {
  const query = new URLSearchParams()
  if (filter.keyword) query.set('keyword', filter.keyword)
  if (filter.categoryId) query.set('categoryId', filter.categoryId)
  if (filter.importance) query.set('importance', String(filter.importance))
  if (filter.status) query.set('status', filter.status)
  const suffix = query.toString() ? '?' + query.toString() : ''
  return request<Todo[]>('todos' + suffix)
}

export function createTodo(input: TodoInput) {
  return request<Todo>('todos', { method: 'POST', body: input })
}

export function updateTodo(id: Id, input: TodoInput) {
  return request<Todo>(`todos/${id}`, { method: 'PUT', body: input })
}

export function changeTodoStatus(id: Id, status: TodoStatus) {
  return request<Todo>(`todos/${id}/status`, { method: 'PATCH', body: { status } })
}

export function deleteTodo(id: Id) {
  return request<null>(`todos/${id}`, { method: 'DELETE' })
}

// 카테고리 (삭제할 때 사용 중이면 409 CATEGORY_IN_USE)
export function listCategories() {
  return request<Category[]>('categories')
}

export function createCategory(name: string) {
  return request<Category>('categories', { method: 'POST', body: { name } })
}

export function renameCategory(id: Id, name: string) {
  return request<Category>(`categories/${id}`, { method: 'PUT', body: { name } })
}

export function deleteCategory(id: Id) {
  return request<null>(`categories/${id}`, { method: 'DELETE' })
}
