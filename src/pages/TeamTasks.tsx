import DeleteTaskConfirmation from '../components/DeleteTaskConfirmation'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { dateKeyFormat, taskTiming, type TaskStatus } from '../dailyResults'
import { deleteTeamTask, setTeamTaskStatus, type LocalTeam } from '../localTeams'
import { importantScore, priorityScore } from '../personalTodos'
import { teamTaskStatuses } from './TeamTaskForm'

const filters = { all: '전체', doing: '진행 중', done: '완료' } as const

export default function TeamTasks({ team, teams, nickname, now, taskMode, refresh }: {
  team?: LocalTeam
  teams: LocalTeam[]
  nickname: string
  now: Date
  taskMode?: 'new' | 'edit'
  refresh: () => void
}) {
  const navigate = useNavigate()
  const [filter, setFilter] = useState<keyof typeof filters>('all')
  const [sort, setSort] = useState<'deadline' | 'priority'>('deadline')
  const [deleting, setDeleting] = useState<number>()
  const [error, setError] = useState('')
  const today = dateKeyFormat.format(now)
  const leader = team?.leader === nickname
  const tasks = team?.tasks ?? []
  const target = tasks.find(({ id }) => id === deleting)
  const completed = tasks.filter(({ status }) => status === 'done').length
  const visible = tasks.filter(({ status }) => filter === 'all' || status === filter)
    .map((task) => ({ task, score: priorityScore(task.importance, task.dueDate, today) }))
    .sort((a, b) => {
      if ((a.task.status === 'done') !== (b.task.status === 'done')) return a.task.status === 'done' ? 1 : -1
      if (sort === 'priority' && a.score !== b.score) return b.score - a.score
      return (a.task.dueDate || '9999-12-31').localeCompare(b.task.dueDate || '9999-12-31')
    })

  function changeStatus(id: number, status: TaskStatus) {
    if (!team) return
    try {
      setTeamTaskStatus(team.code, nickname, id, status)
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
              <select aria-label="팀 전환" value={team.code} onChange={(event) => navigate(`/team/${event.target.value}`)}>
                {teams.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
              </select>
            </h1>
            <p>완료 {completed} / 전체 {tasks.length} · 팀원 {team.members.length}명 · 초대 코드 {team.code}</p>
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
            {leader && <Link className="team-link team-add-work" to={`/team/${team.code}/tasks/new`}>+ 작업</Link>}
          </div>
          {!visible.length ? <p className="today-plan-hint">{tasks.length ? '이 상태의 작업이 없습니다.' : '등록된 팀 작업이 없습니다.'}</p> : (
            <ul className="today-tasks team-work-list" tabIndex={0} aria-label="팀 작업 목록">
              {visible.map(({ task, score }) => {
                const own = task.assignee === nickname
                const done = task.status === 'done'
                const path = `/team/${team.code}/tasks/${task.id}`
                return (
                  <li key={task.id} className="team-work-row" data-status={task.status}>
                    <div>
                      {own ? (
                        <select className="team-work-status" aria-label={`${task.title} 상태`} value={task.status} onChange={(event) => changeStatus(task.id, event.target.value as TaskStatus)}>
                          {Object.entries(teamTaskStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      ) : <span className="team-work-status">{teamTaskStatuses[task.status]}</span>}
                    </div>
                    <div className="team-work-copy">
                      <div className="today-task-title"><strong>{task.title}</strong>{score >= importantScore && <span className="task-important">중요</span>}</div>
                      <small>담당 {task.assignee}{own ? '(나)' : ''} · <span aria-label={`중요도 ${task.importance} / 5`}>{'★'.repeat(task.importance) + '☆'.repeat(5 - task.importance)}</span> · {taskTiming(task, today)}</small>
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
              onCancel={() => setDeleting(undefined)} onDelete={() => deleteTeamTask(team.code, nickname, target.id)}
              onDeleted={() => { setDeleting(undefined); setError(''); refresh() }} />
          )}
          {error && <p className="team-error" role="alert">{error}</p>}
        </>
      ) : <h1>팀을 찾을 수 없습니다.</h1>}
    </section>
  )
}
