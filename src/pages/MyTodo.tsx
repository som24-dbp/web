import DeleteTaskConfirmation from '../components/DeleteTaskConfirmation'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  changeTodoStatus, createCategory, createTodo, deleteCategory, deleteTodo, listCategories, listTodos,
  renameCategory, updateTodo,
} from '../api/todo'
import { isApiError } from '../api/client'
import type { Category, Todo, TodoStatus } from '../api/types'
import { shortDateFormat } from '../dailyResults'
import emptyCat from '../assets/home-empty-cat.svg'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import { refreshHome } from '../homeStore'
import { businessDateKey, importantScore, priorityScore } from '../personalTodos'
import '../styles/my-todo.css'

// 개인 투두·카테고리는 서버 데이터(/api/todos, /api/categories)를 쓴다.
const statusLabels = { PLANNED: '예정', IN_PROGRESS: '진행 중', COMPLETED: '완료' } satisfies Record<TodoStatus, string>

function errorMessage(failure: unknown, fallback: string) {
  return failure instanceof Error && failure.message ? failure.message : fallback
}

function timing(todo: Todo, today: string) {
  if (todo.status === 'COMPLETED' && todo.completedAt) {
    return `${shortDateFormat.format(new Date(todo.completedAt.slice(0, 10)))} 완료`
  }
  if (!todo.dueDate) return '마감 없음'
  const days = Math.round((Date.parse(todo.dueDate) - Date.parse(today)) / 86_400_000)
  const countdown = days === 0 ? 'D-day' : days > 0 ? `D-${days}` : `D+${-days}`
  return `${countdown} (${shortDateFormat.format(new Date(todo.dueDate))})`
}

function TodoForm({ todo, categories, today }: { todo?: Todo; categories: Category[]; today: string }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const fromPlan = !todo && state?.fromPlan === true
  const returnPath = fromPlan || (!todo && state?.fromEmptyPlan === true) ? '/home' : '/todos'
  const returnState = fromPlan ? { reopenPlan: true } : undefined
  const [importance, setImportance] = useState(todo?.importance ?? 3)
  const [dueDate, setDueDate] = useState(todo?.dueDate ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const score = priorityScore(importance, dueDate, today)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') ?? '').trim()
    if (!title) {
      setError('제목을 입력해 주세요.')
      return
    }

    const input = {
      title,
      description: String(data.get('memo') ?? '').trim() || null,
      importance,
      dueDate: dueDate || null,
      categoryId: String(data.get('category') ?? '') || null,
    }

    setBusy(true)
    try {
      let saved = todo ? await updateTodo(todo.id, input) : await createTodo(input)
      const status = data.get('status') as TodoStatus | null
      if (todo && status && status !== saved.status) saved = await changeTodoStatus(todo.id, status)
      void refreshHome()
      navigate(returnPath, { replace: true, state: fromPlan ? { ...returnState, createdTodoId: saved.id } : undefined })
    } catch (failure) {
      setError(errorMessage(failure, '할 일을 저장하지 못했습니다.'))
      setBusy(false)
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
          <input name="title" defaultValue={todo?.title} maxLength={200} required />
        </label>
        <label className="todo-field">
          <span>메모</span>
          <textarea name="memo" rows={2} maxLength={2000} defaultValue={todo?.description ?? ''} />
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
          <select name="category" defaultValue={todo?.category?.id ?? ''}>
            <option value="">카테고리 없음</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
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
          <button type="submit" disabled={busy}>저장</button>
        </footer>
      </form>
    </section>
  )
}

// 카테고리 추가·이름 변경·삭제 (쓰는 투두가 있으면 서버가 409 CATEGORY_IN_USE)
function CategoryPanel({ categories, onChanged }: { categories: Category[]; onChanged: () => Promise<void> }) {
  const [editing, setEditing] = useState<string>()
  const [error, setError] = useState('')

  async function run(action: () => Promise<unknown>) {
    setError('')
    try {
      await action()
      setEditing(undefined)
      await onChanged()
    } catch (failure) {
      setError(isApiError(failure, 'CATEGORY_IN_USE')
        ? '이 카테고리를 쓰는 할 일이 있어서 삭제할 수 없어요.'
        : errorMessage(failure, '카테고리를 저장하지 못했습니다.'))
    }
  }

  return (
    <div className="todo-categories" aria-label="카테고리 관리">
      <ul>
        {categories.map((category) => (
          <li key={category.id}>
            {editing === category.id ? (
              <form onSubmit={(event) => {
                event.preventDefault()
                const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
                if (name) void run(() => renameCategory(category.id, name))
              }}>
                <input name="name" defaultValue={category.name} maxLength={100} aria-label="카테고리 이름" autoFocus required />
                <button type="submit">저장</button>
                <button type="button" onClick={() => setEditing(undefined)}>취소</button>
              </form>
            ) : (
              <>
                <span>{category.name}</span>
                <button type="button" onClick={() => setEditing(category.id)} aria-label={`${category.name} 이름 변경`}>변경</button>
                <button type="button" onClick={() => void run(() => deleteCategory(category.id))} aria-label={`${category.name} 삭제`}>삭제</button>
              </>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const name = String(new FormData(form).get('name') ?? '').trim()
        if (name) void run(() => createCategory(name)).then(() => form.reset())
      }}>
        <input name="name" placeholder="새 카테고리" maxLength={100} aria-label="새 카테고리 이름" required />
        <button type="submit">추가</button>
      </form>
      {error && <p className="todo-error" role="alert">{error}</p>}
    </div>
  )
}

const filters = { all: '전체', IN_PROGRESS: '진행 중', COMPLETED: '완료' } as const

function TodoList({ today, todos, categories, missing, reload, reloadCategories }: {
  today: string
  todos: Todo[]
  categories: Category[]
  missing: boolean
  reload: () => Promise<void>
  reloadCategories: () => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [importance, setImportance] = useState('')
  const [filter, setFilter] = useState<keyof typeof filters>('all')
  const [sort, setSort] = useState<'score' | 'deadline'>('score')
  const [deleting, setDeleting] = useState<string>()
  const [managing, setManaging] = useState(false)
  const [error, setError] = useState('')
  const target = todos.find(({ id }) => id === deleting)
  const search = query.trim().toLocaleLowerCase()
  // 서버가 점수순으로 주고, 화면에서 바로 반응하도록 검색·필터·정렬은 여기서 한다
  const visible = todos.filter((entry) =>
    (filter === 'all' || entry.status === filter)
    && (!category || entry.category?.id === category)
    && (!importance || entry.importance === Number(importance))
    && (!search || [entry.title, entry.description ?? ''].some((value) => value.toLocaleLowerCase().includes(search))),
  ).sort((a, b) => {
    if ((a.status === 'COMPLETED') !== (b.status === 'COMPLETED')) return a.status === 'COMPLETED' ? 1 : -1
    if (sort === 'score') return b.priorityScore - a.priorityScore
    return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31')
  })

  async function changeStatus(entry: Todo, status: TodoStatus) {
    try {
      await changeTodoStatus(entry.id, status)
      setError('')
      void refreshHome()
      await reload()
    } catch (failure) {
      setError(errorMessage(failure, '할 일 상태를 저장하지 못했습니다.'))
    }
  }

  const categoryButton = (
    <button type="button" className="todo-category-toggle" aria-expanded={managing} onClick={() => setManaging((open) => !open)}>
      카테고리 관리
    </button>
  )

  if (!todos.length) {
    return (
      <section className="today-plan daily-report todo-board" aria-labelledby="todo-empty-title">
        <Link to="/home" className="report-back todo-back">◀ 뒤로</Link>
        <header className="today-plan-header">
          <div>
            <h1 id="todo-empty-title">내 투두</h1>
            <p>전체 0개</p>
          </div>
          {categoryButton}
        </header>
        {managing && <CategoryPanel categories={categories} onChanged={reloadCategories} />}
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
          {categories.map((value) => <option key={value.id} value={value.id}>{value.name}</option>)}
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
        {categoryButton}
        <select aria-label="할 일 정렬" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
          <option value="score">점수순</option>
          <option value="deadline">마감순</option>
        </select>
      </div>
      {managing && <CategoryPanel categories={categories} onChanged={reloadCategories} />}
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
          {visible.map((entry) => (
            <li key={entry.id} data-status={entry.status === 'COMPLETED' ? 'done' : entry.status === 'IN_PROGRESS' ? 'doing' : 'todo'}>
              <select className="todo-list-status" aria-label={`${entry.title} 상태`} value={entry.status} onChange={(event) => void changeStatus(entry, event.target.value as TodoStatus)}>
                {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <div className="todo-list-copy">
                <div className="today-task-title"><strong>{entry.title}</strong>{entry.important && <span className="task-important">중요</span>}</div>
                <small>{entry.category?.name ?? '카테고리 없음'} · <span aria-label={`중요도 ${entry.importance} / 5`}>{'★'.repeat(entry.importance) + '☆'.repeat(5 - entry.importance)}</span> · {timing(entry, today)}{entry.status !== 'COMPLETED' && ` · ${entry.priorityScore}점`}</small>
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
          serverInPlan={target.inTodayPlan}
          onCancel={() => setDeleting(undefined)}
          onDelete={async () => { await deleteTodo(target.id) }}
          onDeleted={() => { setDeleting(undefined); setError(''); void refreshHome(); void reload() }} />
      )}
      {error && <p className="todo-error" role="alert">{error}</p>}
    </section>
  )
}

export default function MyTodo({ mode = 'list' }: { mode?: 'list' | 'new' | 'edit' }) {
  const now = useCampusClock()
  const { id } = useParams()
  const today = businessDateKey(now)
  const [todos, setTodos] = useState<Todo[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setTodos(await listTodos())
  }, [])

  const reloadCategories = useCallback(async () => {
    const [nextCategories, nextTodos] = await Promise.all([listCategories(), listTodos()])
    setCategories(nextCategories)
    setTodos(nextTodos)
  }, [])

  useEffect(() => {
    reloadCategories()
      .catch((failure) => setError(errorMessage(failure, '할 일을 불러오지 못했습니다.')))
      .finally(() => setLoaded(true))
  }, [reloadCategories])

  const todo = todos.find((entry) => entry.id === id)

  return (
    <CampusDashboard now={now} growthPoints={0}>
      {!loaded ? (
        <section className="today-plan daily-report todo-board" aria-busy="true"><p role="status">불러오는 중…</p></section>
      ) : error ? (
        <section className="today-plan daily-report todo-board"><p role="alert" className="todo-error">{error}</p></section>
      ) : mode !== 'list' && (mode === 'new' || todo) ? (
        <TodoForm key={todo?.id ?? 'new'} todo={todo} categories={categories} today={today} />
      ) : (
        <TodoList today={today} todos={todos} categories={categories} missing={mode === 'edit'}
          reload={reload} reloadCategories={reloadCategories} />
      )}
    </CampusDashboard>
  )
}
