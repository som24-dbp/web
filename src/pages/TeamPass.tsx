import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { growthTotal, readResults, shortDateFormat, weekdayFormat } from '../dailyResults'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import { PendingTeamPassError, isTeamPassActive, readTeams, requestTeamPass, respondToTeamPass, type LocalTeam, type TeamPassRequest } from '../localTeams'
import PendingPassDialog from '../components/PendingPassDialog'
import PassResult from '../components/PassResult'
import { readNickname, readProfile } from '../profile'
import '../styles/team.css'
import '../styles/team-pass.css'

const statuses = { pending: '대기', accepted: '수락', rejected: '거절', closed: '종료' }
const listPath = '/team/passes'

function formatDeadline(value: string) {
  if (!value) return '마감 없음'
  const date = new Date(`${value}T00:00:00Z`)
  return `마감 ${shortDateFormat.format(date)} (${weekdayFormat.format(date)})`
}

const closedPreview: { team: LocalTeam; pass: TeamPassRequest } = {
  team: { code: 'PREVIEW', name: '데베프', leader: '정현', members: ['정현', '나'] },
  pass: { id: 'preview', taskId: 0, title: 'ERD 검토', dueDate: '', importance: 3,
    from: '정현', to: '나', message: '이 작업을 부탁드릴게요.', status: 'closed' },
}

export default function TeamPass({ previewClosed = false }: { previewClosed?: boolean }) {
  const now = useCampusClock()
  const { passId, code, taskId } = useParams()
  const navigate = useNavigate()
  const nickname = readNickname() || '게스트'
  const location = useLocation()
  const [tab, setTab] = useState<'received' | 'sent'>(() => location.state?.sent ? 'sent' : 'received')
  const [error, setError] = useState('')
  const [duplicateRecipient, setDuplicateRecipient] = useState<string | null>(null)
  const [responded, setResponded] = useState(false)
  const [closedByResponse, setClosedByResponse] = useState(false)
  const allTeams = readTeams()
  const teams = allTeams.filter(({ members }) => members.includes(nickname))
  const entries = teams.flatMap((team) => (team.passes ?? []).map((pass) => ({ team, pass })))
  const received = entries.filter(({ pass }) => pass.to === nickname)
  const sent = entries.filter(({ pass }) => pass.from === nickname)
  const live = previewClosed ? closedPreview : received.find(({ pass }) => pass.id === passId)
  const [initialRequest] = useState(live)
  const previouslyOpened = initialRequest?.pass.id === passId && initialRequest?.pass.to === nickname ? initialRequest : undefined
  const opened = live ?? previouslyOpened
  const closed = closedByResponse || live?.pass.status === 'closed'
  const boardRequest = opened && (opened.pass.status === 'pending' || closed) ? opened : undefined
  const importance = boardRequest?.pass.importance
    ?? boardRequest?.team.tasks?.find(({ id }) => id === boardRequest.pass.taskId)?.importance
  const team = teams.find((entry) => entry.code === code)
  const task = team?.tasks?.find(({ id }) => id === Number(taskId))
  const recipients = team?.members.filter((member) => member !== nickname) ?? []
  const canRequest = team && task && task.assignee === nickname && task.status !== 'done' && recipients.length > 0

  function respond(accept: boolean) {
    if (!opened) return
    try {
      if (!allTeams.some(({ code }) => code === opened.team.code)
        || !respondToTeamPass(opened.team.code, opened.pass.id, nickname, accept)) {
        setError('')
        setClosedByResponse(true)
        return
      }
      setError('')
      setResponded(true)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '응답을 저장하지 못했습니다.')
    }
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!team || !task) return
    const data = new FormData(event.currentTarget)
    try {
      requestTeamPass(team.code, task.id, nickname, String(data.get('recipient') ?? ''), String(data.get('message') ?? ''), readProfile().character)
      navigate(listPath, { state: { sent: true }, replace: true })
    } catch (failure) {
      if (failure instanceof PendingTeamPassError) {
        setError('')
        setDuplicateRecipient(failure.recipient)
      } else {
        setError(failure instanceof Error ? failure.message : '요청을 저장하지 못했습니다.')
      }
    }
  }

  return (
    <CampusDashboard now={now} growthPoints={growthTotal(readResults())}>
      {closed && opened && (
        <ClosedPassDialog title={opened.pass.title} onClose={() => navigate(listPath, { replace: true })} />
      )}
      {duplicateRecipient !== null && task && (
        <PendingPassDialog title={task.title} recipient={duplicateRecipient} onClose={() => setDuplicateRecipient(null)} />
      )}
      {!closed && opened && (opened.pass.status === 'accepted' || opened.pass.status === 'rejected') ? (
        <PassResult key={opened.pass.id} pass={opened.pass} animate={responded} />
      ) : canRequest ? (
        <form className="help-wanted-board help-wanted-send" aria-label="패스 요청 등록" onSubmit={send}>
          <Link className="team-link help-wanted-back" to={`/team/${team.code}`}>◀ 뒤로</Link>
          <div className="help-wanted-note">
            <header>
              <h1>{task.title}</h1>
              <select name="recipient" aria-label="받는 사람" defaultValue="" required>
                <option value="" disabled>팀원 선택</option>
                {recipients.map((member) => <option key={member}>{member}</option>)}
              </select>
            </header>
            <textarea name="message" aria-label="요청 메시지" rows={3} maxLength={300} />
            <dl>
              <div><dt>마감기한</dt><dd>{task.dueDate.replaceAll('-', '.') || '마감 없음'}</dd></div>
              <div><dt>우선순위</dt><dd aria-label={`${task.importance}점`}>{'★'.repeat(task.importance)}</dd></div>
            </dl>
            {error && <p className="team-error" role="alert">{error}</p>}
          </div>
          <button type="submit" className="help-wanted-accept"><span>등록</span></button>
          <button type="button" className="help-wanted-reject" onClick={() => navigate(`/team/${team.code}`)}><span>취소</span></button>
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
          <button type="button" className="help-wanted-accept" aria-label="수락" disabled={closed} onClick={() => respond(true)} />
          <button type="button" className="help-wanted-reject" aria-label="거절" disabled={closed} onClick={() => respond(false)} />
        </section>
      ) : <section className="today-plan daily-report team-board pass-board" aria-labelledby="pass-title">
        <Link className="report-back team-link" to={taskId ? `/team/${code}` : passId ? listPath : '/team'}>◀ 뒤로</Link>
        {taskId ? (
          <>
            <h1 id="pass-title">패스 요청</h1>
            <p role="status">{task?.assignee === nickname && task.status !== 'done' && !recipients.length ? '패스를 받으려면 다른 팀원이 있어야 합니다.' : '패스를 요청할 수 없는 작업입니다.'}</p>
          </>
        ) : passId ? (
          <>
            <h1 id="pass-title">Help Wanted</h1>
            {opened ? (
              <div className="team-card pass-detail">
                <strong>{opened.pass.title}</strong>
                <small>팀 · {opened.team.name} · {opened.pass.from} → 나 · {formatDeadline(opened.pass.dueDate)}</small>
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
                <p>작업명 · 요청자 · 마감일을 확인하고 응답해요</p>
              </div>
            </header>
            <div className="pass-tabs" role="group" aria-label="요청 종류">
              <button type="button" aria-pressed={tab === 'received'} onClick={() => setTab('received')}>받은 요청 ({received.filter(({ team, pass }) => pass.status === 'pending' && isTeamPassActive(team, pass)).length})</button>
              <button type="button" aria-pressed={tab === 'sent'} onClick={() => setTab('sent')}>보낸 요청 ({sent.filter(({ team, pass }) => pass.status === 'pending' && isTeamPassActive(team, pass)).length})</button>
            </div>
            <ul className="today-tasks pass-list">
              {(tab === 'received' ? received : sent).map(({ team: entryTeam, pass }) => {
                const status = pass.status === 'pending' && !isTeamPassActive(entryTeam, pass) ? 'closed' : pass.status
                return <li className="team-card pass-row" key={pass.id}>
                  {tab === 'received' ? (
                    <div className="pass-description">
                      <div className="today-task-title"><strong>{pass.title}</strong><span className="task-team">팀 · {entryTeam.name}</span></div>
                      <small>{pass.from} → 나 · {formatDeadline(pass.dueDate)}</small>
                      <small className="pass-message">“{pass.message || '—'}”</small>
                    </div>
                  ) : <strong>받은 사람 · {pass.to}</strong>}
                  <div className="pass-actions">
                    <span className="pass-status" data-status={status}>{statuses[status]}</span>
                    {tab === 'received' && status === 'pending' && (
                      <Link className="team-link pass-open" to={`${listPath}/${pass.id}`} aria-label={`${pass.title} 요청 열기`}>열기</Link>
                    )}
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
