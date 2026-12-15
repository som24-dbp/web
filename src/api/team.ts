import { request } from './client'
import type { Id, PassDirection, TaskPass, Team, TeamDetail, TeamTaskInput, Todo, TodoStatus } from './types'

export function listTeams() {
  return request<Team[]>('teams')
}

export function createTeam(teamName: string) {
  return request<Team>('teams', { method: 'POST', body: { teamName } })
}

export function joinTeam(inviteCode: string) {
  return request<Team>('teams/join', { method: 'POST', body: { inviteCode } })
}

export function getTeam(teamId: Id) {
  return request<TeamDetail>(`teams/${teamId}`)
}

// 팀 작업 등록·수정·삭제는 팀장만, 상태 변경은 담당자만
export function createTeamTask(teamId: Id, input: TeamTaskInput) {
  return request<Todo>(`teams/${teamId}/tasks`, { method: 'POST', body: input })
}

export function updateTeamTask(teamId: Id, todoId: Id, input: TeamTaskInput) {
  return request<Todo>(`teams/${teamId}/tasks/${todoId}`, { method: 'PUT', body: input })
}

export function changeTeamTaskStatus(teamId: Id, todoId: Id, status: TodoStatus) {
  return request<Todo>(`teams/${teamId}/tasks/${todoId}/status`, { method: 'PATCH', body: { status } })
}

export function deleteTeamTask(teamId: Id, todoId: Id) {
  return request<null>(`teams/${teamId}/tasks/${todoId}`, { method: 'DELETE' })
}

// 할 일 패스
export function requestPass(todoId: Id, toUserId: Id, message?: string) {
  return request<TaskPass>('passes', { method: 'POST', body: { todoId, toUserId, message: message || null } })
}

export function listPasses(box: Lowercase<PassDirection> = 'received') {
  return request<TaskPass[]>(`passes?box=${box}`)
}

export function getPass(passId: Id) {
  return request<TaskPass>(`passes/${passId}`)
}

export function acceptPass(passId: Id) {
  return request<TaskPass>(`passes/${passId}/accept`, { method: 'POST' })
}

export function rejectPass(passId: Id) {
  return request<TaskPass>(`passes/${passId}/reject`, { method: 'POST' })
}
