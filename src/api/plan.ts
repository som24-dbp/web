import { request } from './client'
import type { DailyReport, DailyReportSummary, Id, TodayPlan } from './types'

// 오늘 계획 API는 모두 갱신된 TodayPlan을 돌려준다. 응답으로 화면을 다시 그리면 된다.
export function getTodayPlan() {
  return request<TodayPlan>('plans/today')
}

export function confirmPlan(todoIds: Id[]) {
  return request<TodayPlan>('plans/today/confirm', { method: 'POST', body: { todoIds } })
}

// 확정 후 추가는 한 번에 1건
export function addPlanItem(todoId: Id) {
  return request<TodayPlan>('plans/today/items', { method: 'POST', body: { todoId } })
}

export function markRestDay() {
  return request<TodayPlan>('plans/today/rest', { method: 'POST' })
}

export function cancelRestDay() {
  return request<TodayPlan>('plans/today/rest', { method: 'DELETE' })
}

// 하루 마치기: 밀린 날을 먼저 자동 결산하고 오늘 성적표를 돌려준다
export function finishDay() {
  return request<DailyReport>('day/finish', { method: 'POST' })
}

export function getReport(date: string) {
  return request<DailyReport>(`reports/${date}`)
}

// 성장 기록 (최근 날짜부터, items 없음)
export function listReports() {
  return request<DailyReportSummary[]>('reports')
}

// 오늘·어제 성적표의 NOT_DONE 항목을 다음 날 후보로 이월
export function carryItems(date: string, itemIds: Id[]) {
  return request<DailyReport>(`reports/${date}/carry`, { method: 'POST', body: { itemIds } })
}
