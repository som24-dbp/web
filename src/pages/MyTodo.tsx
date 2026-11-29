import DeleteTaskConfirmation from '../components/DeleteTaskConfirmation'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { dateKeyFormat, growthTotal, readResults, taskTiming, type TaskStatus } from '../dailyResults'
import emptyCat from '../assets/home-empty-cat.svg'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import {
  categories, deletePersonalTodo, importantScore, priorityScore, readPersonalTodos, savePersonalTodo,
  type Category, type PersonalTodo,
} from '../personalTodos'
import '../styles/my-todo.css'

const statusLabels = { todo: '예정', doing: '진행 중', done: '완료' } satisfies Record<TaskStatus, string>

function TodoForm({ todo, today }: { todo?: PersonalTodo; today: string }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const fromPlan = !todo && state?.fromPlan === true
  const returnPath = fromPlan || (!todo && state?.fromEmptyPlan === true) ? '/home' : '/todos'
  const returnState = fromPlan ? { reopenPlan: true } : undefined
  const [importance, setImportance] = useState(todo?.importance ?? 3)
  const [dueDate, setDueDate] = useState(todo?.dueDate ?? '')
  const [error, setError] = useState('')
  const score = priorityScore(importance, dueDate, today)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') ?? '').trim()
    if (!title) {
      setError('제목을 입력해 주세요.')
      return
    }

    try {
      const id = todo?.id ?? crypto.randomUUID()
      savePersonalTodo({
        id,
        title,
        memo: String(data.get('memo') ?? '').trim(),
        importance,
        dueDate,
        category: data.get('category') as Category,
        status: todo ? data.get('status') as TaskStatus : 'todo',
      })
      navigate(returnPath, { replace: true, state: fromPlan ? { ...returnState, createdTodoId: id } : undefined })
    } catch {
      setError('할 일을 브라우저에 저장하지 못했습니다.')
    }
  }

  return (
    <section className="today-plan daily-report todo-board" aria-labelledby="todo-form-title">
      <Link to={returnPath} state={returnState} className="report-back todo-back">◀ 뒤로</Link>
      <header className="today-plan-header">
        <div>
          <h1 id="todo-form-title">{todo ? '할 일 수정' : '할 일 추가'}</h1>
          <p>개인 투두</p>
        </div>
      </header>

      <form className="todo-form" onSubmit={submit}>
        <label className="todo-field">
          <span>제목</span>
          <input name="title" defaultValue={todo?.title} required />
        </label>
        <label className="todo-field">
          <span>메모</span>
          <textarea name="memo" rows={2} defaultValue={todo?.memo} />
        </label>
        <div className="todo-field">
          <span id="todo-importance">중요도</span>
          <div className="todo-stars" role="radiogroup" aria-labelledby="todo-importance">
            {[1, 2, 3, 4, 5].map((value) => (
              <label key={value}>
                <input type="radio" name="importance" value={value} aria-label={`${value}점`} checked={importance === value} onChange={() => setImportance(value)} />
                <span aria-hidden="true">{importance >= value ? '★' : '☆'}</span>
              </label>
            ))}
            <small>{importance} / 5</small>
          </div>
        </div>
        <label className="todo-field">
          <span>마감일</span>
          <span>
            <input type="date" name="dueDate" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            <small>비워두면 ‘마감 없음’</small>
          </span>
        </label>
        <label className="todo-field">
          <span>카테고리</span>
          <select name="category" defaultValue={todo?.category ?? '학교'}>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        {todo && (
          <div className="todo-field">
            <span id="todo-status">상태</span>
            <div className="todo-status" role="radiogroup" aria-labelledby="todo-status">
              {Object.entries(statusLabels).map(([value, label]) => (
                <label key={value}>
                  <input type="radio" name="status" value={value} defaultChecked={todo.status === value} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}
        {error && <p role="alert" className="todo-error">{error}</p>}
        <footer className="today-plan-footer todo-footer">
          <output aria-live="polite">우선순위 {score}점{score >= importantScore && ` · 중요 작업 (${importantScore}점 이상)`}</output>
          <Link to={returnPath} state={returnState} className="todo-action">취소</Link>
          <button type="submit">저장</button>
        </footer>
      </form>
    </section>
  )
}

const filters = { all: '전체', doing: '진행 중', done: '완료' } as const

function TodoList({ today, todos, missing, refresh }: {
  today: string
  todos: PersonalTodo[]
  missing: boolean
  refresh: () => void
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [importance, setImportance] = useState('')
  const [filter, setFilter] = useState<keyof typeof filters>('all')
  const [sort, setSort] = useState<'score' | 'deadline'>('score')
  const [deleting, setDeleting] = useState<string>()
  const [error, setError] = useState('')
  const target = todos.find(({ id }) => id === deleting)
  const search = query.trim().toLocaleLowerCase()
  const visible = todos.filter((entry) =>
    (filter === 'all' || entry.status === filter)
    && (!category || entry.category === category)
    && (!importance || entry.importance === Number(importance))
    && (!search || [entry.title, entry.memo].some((value) => value.toLocaleLowerCase().includes(search))),
  ).map((entry) => ({ entry, score: priorityScore(entry.importance, entry.dueDate, today) })).sort((a, b) => {
    if ((a.entry.status === 'done') !== (b.entry.status === 'done')) return a.entry.status === 'done' ? 1 : -1
    if (sort === 'score') return b.score - a.score
    return (a.entry.dueDate || '9999-12-31').localeCompare(b.entry.dueDate || '9999-12-31')
  })

  function changeStatus(entry: PersonalTodo, status: TaskStatus) {
    try {
      savePersonalTodo({ ...entry, status })
      setError('')
      refresh()
    } catch {
      setError('할 일 상태를 저장하지 못했습니다.')
    }
  }

  if (!todos.length) {
    return (
      <section className="today-plan daily-report todo-board" aria-labelledby="todo-empty-title">
        <Link to="/home" className="report-back todo-back">◀ 뒤로</Link>
        <header className="today-plan-header">
          <div>
            <h1 id="todo-empty-title">내 투두</h1>
            <p>전체 0개</p>
          </div>
        </header>
        {missing && <p role="status">할 일을 찾을 수 없습니다.</p>}
        <div className="today-empty">
          <img src={emptyCat} alt="" />
          <h2>할 일을 추가해 볼까요?</h2>
          <p>과제, 시험공부, 동아리 일 무엇이든 좋아요.<br />중요도와 마감일을 넣으면 우선순위를 계산해 줘요.</p>
          <Link to="/todos/new">+ 할 일 추가</Link>
        </div>
      </section>
    )
  }

  return (
    <section className="today-plan daily-report todo-board" aria-label="내 투두">
      <Link to="/home" className="report-back todo-back">◀ 뒤로</Link>
      <div className="todo-list-search">
        <input type="search" aria-label="할 일 검색" value={query} onChange={(event) => setQuery(event.target.value)} />
        <select aria-label="카테고리 필터" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">카테고리</option>
          {categories.map((value) => <option key={value}>{value}</option>)}
        </select>
        <select aria-label="중요도 필터" value={importance} onChange={(event) => setImportance(event.target.value)}>
          <option value="">중요도</option>
          {[1, 2, 3, 4, 5].map((value) => <option value={value} key={value}>{value} / 5</option>)}
        </select>
        <Link to="/todos/new" className="todo-action todo-add" aria-label="할 일 추가">+</Link>
      </div>
      <div className="todo-list-toolbar">
        <div role="group" aria-label="할 일 상태 필터">
          {Object.entries(filters).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value as keyof typeof filters)}>{label}</button>
          ))}
        </div>
        <select aria-label="할 일 정렬" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
          <option value="score">점수순</option>
          <option value="deadline">마감순</option>
        </select>
      </div>
      {missing && <p role="status">할 일을 찾을 수 없습니다.</p>}
      {!visible.length ? (
        <div className="today-empty">
          <h2 role="status">조건에 맞는 할 일이 없어요</h2>
          <button type="button" onClick={() => {
            setQuery('')
            setCategory('')
            setImportance('')
            setFilter('all')
          }}>필터 초기화</button>
        </div>
      ) : (
        <ul className="today-tasks personal-todos">
          {visible.map(({ entry, score }) => (
            <li key={entry.id} data-status={entry.status}>
              <select className="todo-list-status" aria-label={`${entry.title} 상태`} value={entry.status} onChange={(event) => changeStatus(entry, event.target.value as TaskStatus)}>
                {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <div className="todo-list-copy">
                <div className="today-task-title"><strong>{entry.title}</strong>{score >= importantScore && <span className="task-important">중요</span>}</div>
                <small>{entry.category} · <span aria-label={`중요도 ${entry.importance} / 5`}>{'★'.repeat(entry.importance) + '☆'.repeat(5 - entry.importance)}</span> · {taskTiming(entry, today)}{entry.status !== 'done' && ` · ${score}점`}</small>
              </div>
              <div className="todo-row-actions">
                <Link to={`/todos/${entry.id}/edit`} aria-label={`${entry.title} 편집`}>편집</Link>
                <button type="button" aria-label={`${entry.title} 삭제`} onClick={() => setDeleting(entry.id)}>삭제</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {target && (
        <DeleteTaskConfirmation title={target.title} id={`personal:${target.id}`} dateKey={today}
          onCancel={() => setDeleting(undefined)} onDelete={() => deletePersonalTodo(target.id)}
          onDeleted={() => { setDeleting(undefined); setError(''); refresh() }} />
      )}
      {error && <p className="todo-error" role="alert">{error}</p>}
    </section>
  )
}

export default function MyTodo({ mode = 'list' }: { mode?: 'list' | 'new' | 'edit' }) {
  const now = useCampusClock()
  const { id } = useParams()
  const today = dateKeyFormat.format(now)
  const [todos, setTodos] = useState(readPersonalTodos)
  const todo = todos.find((entry) => entry.id === id)
  const points = growthTotal(readResults())

  return (
    <CampusDashboard now={now} growthPoints={points}>
      {mode !== 'list' && (mode === 'new' || todo) ? (
        <TodoForm key={todo?.id ?? 'new'} todo={todo} today={today} />
      ) : (
        <TodoList today={today} todos={todos} missing={mode === 'edit'} refresh={() => setTodos(readPersonalTodos())} />
      )}
    </CampusDashboard>
  )
}
