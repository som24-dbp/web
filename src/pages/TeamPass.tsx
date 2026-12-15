import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { shortDateFormat, weekdayFormat } from '../dailyResults'
import { getTeam, getPass, listPasses, requestPass, acceptPass, rejectPass } from '../api/team'
import { isApiError } from '../api/client'
import type { TaskPass, TeamDetail } from '../api/types'
import { useResource, messageOf } from '../api/useResource'
import { currentUser } from '../profile'
import { refreshHome } from '../homeStore'
import { characterFromServer } from '../characters'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import PendingPassDialog from '../components/PendingPassDialog'
import PassResult from '../components/PassResult'
import '../styles/team.css'
import '../styles/team-pass.css'

const statuses = { pending: '대기', accepted: '수락', rejected: '거절', closed: '종료' }
const listPath = '/team/passes'

function formatDeadline(value: string) {
  if (!value) return '마감 없음'
  const date = new Date(`${value}T00:00:00Z`)
  return `마감 ${shortDateFormat.format(date)} (${weekdayFormat.format(date)})`
}

function displayPass(entry: TaskPass, detail?: TeamDetail) {
  const task = detail?.tasks.find(item => item.id === entry.todo.id)
  const sender = detail?.members.find(member => member.userId === entry.from.id)
  return {
    team: entry.team,
    pass: {
      id: entry.id, title: entry.todo.title, dueDate: task?.dueDate ?? '', importance: task?.importance,
      from: entry.from.nickname ?? '팀원', to: entry.to.nickname ?? '팀원',
      message: entry.message, status: entry.status.toLowerCase() as keyof typeof statuses,
      senderCharacter: characterFromServer(sender?.characterType),
    },
  }
}

export default function TeamPass({ previewClosed = false }: { previewClosed?: boolean }) {
  const now = useCampusClock()
  const { passId, code, taskId } = useParams()
  const navigate = useNavigate()
  const actor = currentUser()?.id
  const location = useLocation()
  const [tab, setTab] = useState<'received' | 'sent'>(() => location.state?.sent ? 'sent' : 'received')
  const [error, setError] = useState('')
  const [duplicateRecipient, setDuplicateRecipient] = useState<string | null>(null)
  const [responded, setResponded] = useState(false)
  const [closedByResponse, setClosedByResponse] = useState(false)
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<TaskPass>()
  const { data, fallback } = useResource(location.pathname, async () => {
    if (previewClosed) return {}
    if (code) return { team: await getTeam(code) }
    if (passId) {
      const entry = await getPass(passId)
      const detail = entry.team && entry.status !== 'CLOSED'
        ? await getTeam(entry.team.id).catch(error => {
            if (isApiError(error, 'FORBIDDEN') || isApiError(error, 'NOT_FOUND')) return undefined
            throw error
          })
        : undefined
      return { entry, detail }
    }
    const [received, sent] = await Promise.all([listPasses(), listPasses('sent')])
    return { received, sent }
  })
  const received = data?.received?.map(entry => displayPass(entry)) ?? []
  const sent = data?.sent?.map(entry => displayPass(entry)) ?? []
  const entry = answer?.id === passId && answer ? answer : data?.entry
  const opened = entry && displayPass(entry, data?.detail)
  const closed = closedByResponse || entry?.status === 'CLOSED'
  const boardRequest = opened && entry?.direction === 'RECEIVED' && entry.status === 'PENDING' ? opened : undefined
  const importance = boardRequest?.pass.importance
  const team = data?.team
  const task = team?.tasks.find(item => item.id === taskId)
  const recipients = team?.members.filter(member => member.userId !== actor) ?? []
  const canRequest = team && task && task.owner.id === actor && task.status !== 'COMPLETED' && recipients.length > 0

  async function respond(accept: boolean) {
    if (!entry || busy) return
    setBusy(true)
    try {
      setAnswer(await (accept ? acceptPass(entry.id) : rejectPass(entry.id)))
      setResponded(true)
      void refreshHome()
    } catch (failure) {
      if (isApiError(failure, 'PASS_INVALID')) setClosedByResponse(true)
      else if (isApiError(failure, 'PASS_ALREADY_ANSWERED')) {
        navigate(listPath, { replace: true, state: { message: failure.message } })
      } else setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!task || busy) return
    const form = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await requestPass(task.id, String(form.get('recipient')), String(form.get('message') ?? '').trim())
      navigate(listPath, { state: { sent: true }, replace: true })
    } catch (failure) {
      if (isApiError(failure, 'PASS_PENDING')) {
        const sent = await listPasses('sent').catch(() => [])
        setDuplicateRecipient(sent.find(item => item.todo.id === task.id && item.status === 'PENDING')?.to.nickname ?? '팀원')
      } else setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  if (previewClosed) return <ClosedPassDialog title="ERD 검토" onClose={() => navigate(listPath)} />
  if (!data) return <CampusDashboard now={now}>{fallback}</CampusDashboard>
  return (
    <CampusDashboard now={now}>
      {closed && opened && (
        <ClosedPassDialog title={opened.pass.title} onClose={() => navigate(listPath, { replace: true })} />
      )}
      {duplicateRecipient !== null && task && (
        <PendingPassDialog title={task.title} recipient={duplicateRecipient} onClose={() => setDuplicateRecipient(null)} />
      )}
      {!closed && entry?.direction === 'RECEIVED' && opened && (opened.pass.status === 'accepted' || opened.pass.status === 'rejected') ? (
        <PassResult key={opened.pass.id} pass={opened.pass} animate={responded} />
      ) : canRequest ? (
        <form className="help-wanted-board help-wanted-send" aria-label="패스 요청 등록" onSubmit={send}>
          <Link className="team-link help-wanted-back" to={`/team/${team.id}`}>◀ 뒤로</Link>
          <div className="help-wanted-note">
            <header>
              <h1>{task.title}</h1>
              <select name="recipient" aria-label="받는 사람" defaultValue="" required>
                <option value="" disabled>팀원 선택</option>
                {recipients.map((member) => <option key={member.userId} value={member.userId}>{member.nickname}</option>)}
              </select>
            </header>
            <textarea name="message" aria-label="요청 메시지" rows={3} maxLength={500} />
            <dl>
              <div><dt>마감기한</dt><dd>{task.dueDate?.replaceAll('-', '.') || '마감 없음'}</dd></div>
              <div><dt>우선순위</dt><dd aria-label={`${task.importance}점`}>{'★'.repeat(task.importance)}</dd></div>
            </dl>
            {error && <p className="team-error" role="alert">{error}</p>}
          </div>
          <button type="submit" disabled={busy} className="help-wanted-accept"><span>등록</span></button>
          <button type="button" className="help-wanted-reject" onClick={() => navigate(`/team/${team.id}`)}><span>취소</span></button>
        </form>
      ) : boardRequest ? (
        <section className="help-wanted-board" aria-label="Help Wanted">
          <Link className="team-link help-wanted-back" to={listPath}>◀ 뒤로</Link>
          <div className="help-wanted-note">
            <header>
              <h1>{boardRequest.pass.title}</h1>
              <span>{boardRequest.pass.from}</span>
            </header>
            <p className="help-wanted-message">{boardRequest.pass.message || '—'}</p>
            <dl>
              <div><dt>마감기한</dt><dd>{boardRequest.pass.dueDate.replaceAll('-', '.') || '마감 없음'}</dd></div>
              <div><dt>우선순위</dt><dd aria-label={importance ? `${importance}점` : undefined}>{importance ? '★'.repeat(importance) : '—'}</dd></div>
            </dl>
            {error && <p className="team-error" role="alert">{error}</p>}
          </div>
          <button type="button" className="help-wanted-accept" aria-label="수락" disabled={closed || busy} onClick={() => respond(true)} />
          <button type="button" className="help-wanted-reject" aria-label="거절" disabled={closed || busy} onClick={() => respond(false)} />
        </section>
      ) : <section className="today-plan daily-report team-board pass-board" aria-labelledby="pass-title">
        <Link className="report-back team-link" to={taskId ? `/team/${code}` : passId ? listPath : '/team'}>◀ 뒤로</Link>
        {taskId ? (
          <>
            <h1 id="pass-title">패스 요청</h1>
            <p role="status">{task && task.owner.id === actor && task.status !== 'COMPLETED' && !recipients.length ? '패스를 받으려면 다른 팀원이 있어야 합니다.' : '패스를 요청할 수 없는 작업입니다.'}</p>
          </>
        ) : passId ? (
          <>
            <h1 id="pass-title">Help Wanted</h1>
            {opened ? (
              <div className="team-card pass-detail">
                <strong>{opened.pass.title}</strong>
                <small>팀 · {opened.team?.name} · {opened.pass.from} → {opened.pass.to} · {formatDeadline(opened.pass.dueDate)}</small>
                <p>{opened.pass.message || '—'}</p>
                <div className="pass-actions">
                  <span className="pass-status" data-status={opened.pass.status}>{statuses[opened.pass.status]}</span>
                </div>
              </div>
            ) : <p role="status">받은 요청을 찾을 수 없습니다.</p>}
          </>
        ) : (
          <>
            <header className="today-plan-header">
              <div>
                <h1 id="pass-title">할 일 패스</h1>
                <p>작업명과 요청자를 확인하고 응답해요</p>
              </div>
            </header>
            {location.state?.message && <p role="status">{location.state.message}</p>}
            <div className="pass-tabs" role="group" aria-label="요청 종류">
              <button type="button" aria-pressed={tab === 'received'} onClick={() => setTab('received')}>받은 요청 ({received.filter(({ pass }) => pass.status === 'pending').length})</button>
              <button type="button" aria-pressed={tab === 'sent'} onClick={() => setTab('sent')}>보낸 요청 ({sent.filter(({ pass }) => pass.status === 'pending').length})</button>
            </div>
            <ul className="today-tasks pass-list">
              {(tab === 'received' ? received : sent).map(({ team: entryTeam, pass }) => {
                const status = pass.status
                return <li className="team-card pass-row" key={pass.id}>
                  {tab === 'received' ? (
                    <div className="pass-description">
                      <div className="today-task-title"><strong>{pass.title}</strong><span className="task-team">팀 · {entryTeam?.name}</span></div>
                      <small>{pass.from} → 나</small>
                      <small className="pass-message">“{pass.message || '—'}”</small>
                    </div>
                  ) : <strong>{pass.title} → {pass.to}</strong>}
                  <div className="pass-actions">
                    <span className="pass-status" data-status={status}>{statuses[status]}</span>
                    <Link className="team-link pass-open" to={`${listPath}/${pass.id}`} aria-label={`${pass.title} 요청 열기`}>열기</Link>
                  </div>
                </li>
              })}
            </ul>
            {(tab === 'received' ? received : sent).length === 0 && (
              <p className="today-plan-hint">{tab === 'received' ? '받은 요청이 없습니다.' : '보낸 요청이 없습니다.'}</p>
            )}
          </>
        )}
        {error && <p className="team-error" role="alert">{error}</p>}
      </section>}
    </CampusDashboard>
  )
}

export function ClosedPassDialog({ title, onClose }: { title: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="settlement-dialog day-confirmation"
      aria-labelledby="closed-pass-title"
      aria-describedby="closed-pass-description"
      onCancel={(event) => { event.preventDefault(); onClose() }}
    >
      <h2 id="closed-pass-title">이 요청은 종료됐어요</h2>
      <p id="closed-pass-description">
        ‘{title}’ 작업이 이미 완료됐거나 담당자·팀원 구성이 바뀌어서
        <br />
        더 이상 응답할 수 없어요.
      </p>
      <footer className="settlement-actions"><button type="button" onClick={onClose}>확인</button></footer>
    </dialog>
  )
}
