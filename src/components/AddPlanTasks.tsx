import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Id } from '../api/types'
import '../styles/overdue-settlement.css'
import '../styles/add-plan-tasks.css'

function deadline(days?: number) {
  if (days === undefined) return '마감 없음'
  if (days === 0) return 'D-day'
  return days < 0 ? `D+${-days}` : `D-${days}`
}

export default function AddPlanTasks({ candidates, suggested, onClose, onAdd }: {
  candidates: { id: Id; title: string; team?: string; stars: number; dueIn?: number; score: number }[]
  suggested?: Id
  onClose: () => void
  onAdd: (ids: Id[]) => Promise<void>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [checked, setChecked] = useState<Id[]>(() => suggested === undefined ? [] : [suggested])
  const selected = candidates.filter(({ id }) => checked.includes(id)).map(({ id }) => id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="settlement-dialog add-plan-dialog"
      aria-labelledby="add-plan-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}
    >
      <h2 id="add-plan-title">계획에 할 일 추가</h2>
      <p>아직 오늘 계획에 없는 할 일이에요 · 점수순</p>
      {candidates.length ? (
        <ul className="today-tasks add-plan-candidates">
          {candidates.map((task) => (
            <li key={task.id}>
              <label>
                <input
                  type="checkbox"
                  checked={checked.includes(task.id)}
                  onChange={() => setChecked((ids) => ids.includes(task.id) ? ids.filter((id) => id !== task.id) : [...ids, task.id])}
                />
                <span>
                  <span className="today-task-title">
                    <strong>{task.title}</strong>
                    {task.team && <span className="task-team">팀 · {task.team}</span>}
                  </span>
                  <small>{'★'.repeat(task.stars) + '☆'.repeat(5 - task.stars)} · {deadline(task.dueIn)} · {task.score}점</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : <p>추가할 수 있는 할 일이 없습니다.</p>}
      {error && <p role="alert">{error}</p>}
      <footer className="settlement-actions add-plan-actions">
        {!busy && <Link to="/todos/new" state={{ fromPlan: true }}>+ 새 할 일 만들기</Link>}
        <button type="button" disabled={busy} className="add-plan-cancel" onClick={onClose}>취소</button>
        <button type="button" disabled={busy || !selected.length} onClick={async () => {
          setBusy(true)
          setError('')
          try { await onAdd(selected) }
          catch (error) { setError(error instanceof Error ? error.message : '계획에 할 일을 추가하지 못했습니다.') }
          finally { setBusy(false) }
        }}>{selected.length}개 추가</button>
      </footer>
    </dialog>
  )
}
