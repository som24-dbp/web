import DeleteTaskConfirmation from '../components/DeleteTaskConfirmation'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { dateKeyFormat, type TaskStatus } from '../dailyResults'
import { deleteTeamTask, saveTeamTask, type LocalTeam, type TeamTask } from '../localTeams'
import '../styles/my-todo.css'

export const teamTaskStatuses = { todo: '예정', doing: '진행 중', done: '완료' } satisfies Record<TaskStatus, string>

export default function TeamTaskForm({ team, task, actor }: { team: LocalTeam; task?: TeamTask; actor: string }) {
  const navigate = useNavigate()
  const [importance, setImportance] = useState(task?.importance ?? 3)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const teamPath = `/team/${team.code}`

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') ?? '').trim()
    if (!title) {
      setError('작업명을 입력해 주세요.')
      return
    }
    try {
      saveTeamTask(team.code, actor, {
        title,
        dueDate: String(data.get('dueDate') ?? ''),
        importance,
        assignee: String(data.get('assignee') ?? ''),
        status: task?.assignee === actor ? data.get('status') as TaskStatus : task?.status ?? 'todo',
      }, task?.id)
      navigate(teamPath, { replace: true })
    } catch (failure) {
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
          <input name="title" defaultValue={task?.title} maxLength={120} required />
        </label>
        <label className="todo-field">
          <span>마감일</span>
          <input name="dueDate" type="date" defaultValue={task?.dueDate} />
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
                <label key={member}>
                  <input name="assignee" type="radio" value={member} defaultChecked={(task?.assignee ?? team.leader) === member} required />
                  <span>{member}{member === team.leader && ' (팀장)'}</span>
                </label>
              ))}
            </div>
            <small>필수 · 한 명만 선택</small>
          </div>
        </div>
        {task?.assignee === actor && (
          <div className="todo-field">
            <span id="team-task-status">상태</span>
            <div>
              <div className="todo-status team-task-status" role="radiogroup" aria-labelledby="team-task-status">
                {Object.entries(teamTaskStatuses).map(([value, label]) => (
                  <label key={value}>
                    <input type="radio" name="status" value={value} defaultChecked={task.status === value} />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <small>담당자만 상태 변경 가능</small>
            </div>
          </div>
        )}
        {error && <p className="team-error" role="alert">{error}</p>}
        <footer className="today-plan-footer team-task-footer">
          {task && <button type="button" className="team-task-delete" onClick={() => setConfirmDelete(true)}>작업 삭제</button>}
          <Link className="team-link" to={teamPath}>취소</Link>
          <button type="submit">저장</button>
        </footer>
      </form>
      {task && confirmDelete && (
        <DeleteTaskConfirmation title={task.title} id={task.id} dateKey={dateKeyFormat.format(new Date())}
          onCancel={() => setConfirmDelete(false)} onDelete={() => deleteTeamTask(team.code, actor, task.id)}
          onDeleted={() => navigate(teamPath, { replace: true })} />
      )}
    </section>
  )
}
