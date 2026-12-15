import { todoTiming } from '../dailyResults'
import DeleteTaskConfirmation from '../components/DeleteTaskConfirmation'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Team, TeamDetail, TodoStatus } from '../api/types'
import { changeTeamTaskStatus, deleteTeamTask } from '../api/team'
import { businessDateKey } from '../personalTodos'
import { refreshHome } from '../homeStore'
import { teamTaskStatuses } from './TeamTaskForm'

const filters = { all: '전체', IN_PROGRESS: '진행 중', COMPLETED: '완료' } as const

export default function TeamTasks({ team, teams, actor, now, taskMode, refresh }: {
  team?: TeamDetail
  teams: Team[]
  actor: string
  now: Date
  taskMode?: 'new' | 'edit'
  refresh: () => void
}) {
  const navigate = useNavigate()
  const [filter, setFilter] = useState<keyof typeof filters>('all')
  const [sort, setSort] = useState<'deadline' | 'priority'>('deadline')
  const [deleting, setDeleting] = useState<string>()
  const [error, setError] = useState('')
  const today = businessDateKey(now)
  const leader = team?.myRole === 'LEADER'
  const tasks = team?.tasks ?? []
  const target = tasks.find(({ id }) => id === deleting)
  const completed = tasks.filter(({ status }) => status === 'COMPLETED').length
  const visible = tasks.filter(({ status }) => filter === 'all' || status === filter)
    .map((task) => ({ task, score: task.priorityScore }))
    .sort((a, b) => {
      if ((a.task.status === 'COMPLETED') !== (b.task.status === 'COMPLETED')) return a.task.status === 'COMPLETED' ? 1 : -1
      if (sort === 'priority' && a.score !== b.score) return b.score - a.score
      return (a.task.dueDate || '9999-12-31').localeCompare(b.task.dueDate || '9999-12-31')
    })

  async function changeStatus(id: string, status: TodoStatus) {
    if (!team) return
    try {
      await changeTeamTaskStatus(team.id, id, status)
      void refreshHome()
      setError('')
      refresh()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '상태를 변경하지 못했습니다.')
    }
  }

  return (
    <section className="today-plan daily-report team-board team-work-board" aria-label="팀 작업">
      <Link className="report-back team-link" to="/team">◀ 뒤로</Link>
      {team ? (
        <>
          <header className="team-work-header">
            <h1>
              <select aria-label="팀 전환" value={team.id} onChange={(event) => navigate(`/team/${event.target.value}`)}>
                {teams.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </h1>
            <p>완료 {completed} / 전체 {tasks.length} · 팀원 {team.members.length}명 · 초대 코드 {team.inviteCode}</p>
          </header>
          {taskMode && <p role="status">{leader ? '작업을 찾을 수 없습니다.' : '팀장만 작업을 편집할 수 있습니다.'}</p>}
          <div className="team-work-toolbar">
            <div role="group" aria-label="작업 상태 필터">
              {Object.entries(filters).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value as keyof typeof filters); setDeleting(undefined) }}>{label}</button>
              ))}
            </div>
            <select aria-label="작업 정렬" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
              <option value="deadline">마감순</option>
              <option value="priority">우선순위순</option>
            </select>
            {leader && <Link className="team-link team-add-work" to={`/team/${team.id}/tasks/new`}>+ 작업</Link>}
          </div>
          {!visible.length ? <p className="today-plan-hint">{tasks.length ? '이 상태의 작업이 없습니다.' : '등록된 팀 작업이 없습니다.'}</p> : (
            <ul className="today-tasks team-work-list" tabIndex={0} aria-label="팀 작업 목록">
              {visible.map(({ task, score }) => {
                const own = task.owner.id === actor
                const done = task.status === 'COMPLETED'
                const path = `/team/${team.id}/tasks/${task.id}`
                return (
                  <li key={task.id} className="team-work-row" data-status={done ? 'done' : task.status === 'IN_PROGRESS' ? 'doing' : 'todo'}>
                    <div>
                      {own ? (
                        <select className="team-work-status" aria-label={`${task.title} 상태`} value={task.status} onChange={(event) => changeStatus(task.id, event.target.value as TodoStatus)}>
                          {Object.entries(teamTaskStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      ) : <span className="team-work-status">{teamTaskStatuses[task.status]}</span>}
                    </div>
                    <div className="team-work-copy">
                      <div className="today-task-title"><strong>{task.title}</strong>{task.important && <span className="task-important">중요</span>}</div>
                      <small>담당 {task.owner.nickname}{own ? '(나)' : ''} · <span aria-label={`중요도 ${task.importance} / 5`}>{'★'.repeat(task.importance) + '☆'.repeat(5 - task.importance)}</span> · {todoTiming(task, today)}</small>
                    </div>
                    <div className="team-work-actions">
                      {own && !done && <Link to={`${path}/pass`}>패스</Link>}
                      {leader && <><Link to={`${path}/edit`}>편집</Link><button type="button" onClick={() => setDeleting(task.id)}>삭제</button></>}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {leader && target && (
            <DeleteTaskConfirmation title={target.title} id={target.id} dateKey={today}
              onCancel={() => setDeleting(undefined)} serverInPlan={target.inTodayPlan} onDelete={async () => { await deleteTeamTask(team.id, target.id); void refreshHome() }}
              onDeleted={() => { setDeleting(undefined); setError(''); refresh() }} />
          )}
          {error && <p className="team-error" role="alert">{error}</p>}
        </>
      ) : <h1>팀을 찾을 수 없습니다.</h1>}
    </section>
  )
}
