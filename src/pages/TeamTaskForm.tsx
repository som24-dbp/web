import DeleteTaskConfirmation from '../components/DeleteTaskConfirmation'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { businessDateKey } from '../personalTodos'
import type { TeamDetail, Todo, TodoStatus } from '../api/types'
import { createTeamTask, updateTeamTask, deleteTeamTask } from '../api/team'
import '../styles/my-todo.css'

export const teamTaskStatuses = { PLANNED: '예정', IN_PROGRESS: '진행 중', COMPLETED: '완료' } satisfies Record<TodoStatus, string>

export default function TeamTaskForm({ team, task }: { team: TeamDetail; task?: Todo }) {
  const navigate = useNavigate()
  const [importance, setImportance] = useState(task?.importance ?? 3)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const teamPath = `/team/${team.id}`

  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') ?? '').trim()
    if (!title) {
      setError('작업명을 입력해 주세요.')
      return
    }
    if (busy) return
    setBusy(true)
    try {
      const input = {
        title, importance,
        description: String(data.get('description') ?? '').trim() || null,
        dueDate: String(data.get('dueDate') ?? '') || null,
        assigneeId: String(data.get('assignee') ?? ''),
      }
      if (task) await updateTeamTask(team.id, task.id, input)
      else await createTeamTask(team.id, input)
      navigate(teamPath, { replace: true })
    } catch (failure) {
      setBusy(false)
      setError(failure instanceof Error ? failure.message : '작업을 저장하지 못했습니다.')
    }
  }

  return (
    <section className="today-plan daily-report team-board" aria-labelledby="team-task-title">
      <Link className="report-back team-link" to={teamPath}>◀ 뒤로</Link>
      <header className="today-plan-header">
        <div>
          <h1 id="team-task-title">{task ? '팀 작업 수정' : '팀 작업 추가'}</h1>
          <p>{team.name} · 팀장만 편집할 수 있어요</p>
        </div>
        <div className="today-task-title"><span className="task-team">팀 · {team.name}</span></div>
      </header>

      <form className="todo-form" onSubmit={submit}>
        <label className="todo-field">
          <span>작업명</span>
          <input name="title" defaultValue={task?.title} maxLength={200} required />
        </label>
        <label className="todo-field">
          <span>메모</span>
          <textarea name="description" rows={2} maxLength={2000} defaultValue={task?.description ?? ''} />
        </label>
        <label className="todo-field">
          <span>마감일</span>
          <input name="dueDate" type="date" defaultValue={task?.dueDate ?? ''} />
        </label>
        <div className="todo-field">
          <span id="team-task-importance">중요도</span>
          <div className="todo-stars" role="radiogroup" aria-labelledby="team-task-importance">
            {[1, 2, 3, 4, 5].map((value) => (
              <label key={value}>
                <input name="importance" type="radio" value={value} aria-label={`${value}점`} checked={importance === value} onChange={() => setImportance(value)} />
                <span aria-hidden="true">{importance >= value ? '★' : '☆'}</span>
              </label>
            ))}
            <small>{importance} / 5</small>
          </div>
        </div>
        <div className="todo-field">
          <span id="team-assignee">담당자 *</span>
          <div>
            <div className="team-assignees" role="radiogroup" aria-labelledby="team-assignee">
              {team.members.map((member) => (
                <label key={member.userId}>
                  <input name="assignee" type="radio" value={member.userId} defaultChecked={(task?.owner.id ?? team.leader.id) === member.userId} required />
                  <span>{member.nickname}{member.userId === team.leader.id && ' (팀장)'}</span>
                </label>
              ))}
            </div>
            <small>필수 · 한 명만 선택</small>
          </div>
        </div>
        {error && <p className="team-error" role="alert">{error}</p>}
        <footer className="today-plan-footer team-task-footer">
          {task && <button type="button" className="team-task-delete" onClick={() => setConfirmDelete(true)}>작업 삭제</button>}
          <Link className="team-link" to={teamPath}>취소</Link>
          <button type="submit" disabled={busy}>저장</button>
        </footer>
      </form>
      {task && confirmDelete && (
        <DeleteTaskConfirmation title={task.title} id={task.id} dateKey={businessDateKey()} serverInPlan={task.inTodayPlan}
          onCancel={() => setConfirmDelete(false)} onDelete={async () => { await deleteTeamTask(team.id, task.id) }}
          onDeleted={() => navigate(teamPath, { replace: true })} />
      )}
    </section>
  )
}
