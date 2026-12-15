import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useResource, messageOf } from '../api/useResource'
import { createTeam, getTeam, joinTeam, listTeams } from '../api/team'
import emptyCat from '../assets/home-empty-cat.svg'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import { currentUser } from '../profile'
import TeamTaskForm from './TeamTaskForm'
import TeamTasks from './TeamTasks'
import '../styles/team.css'

export default function Team({ add = false, taskMode }: { add?: boolean; taskMode?: 'new' | 'edit' }) {
  const now = useCampusClock()
  const navigate = useNavigate()
  const { code: teamCode, taskId } = useParams()
  const actor = currentUser()?.id ?? ''
  const [createdId, setCreatedId] = useState('')
  const [busy, setBusy] = useState(false)
  const [createdCode, setCreatedCode] = useState('')
  const [createMessage, setCreateMessage] = useState('')
  const [joinError, setJoinError] = useState('')
  const { data, refresh, fallback } = useResource(teamCode ?? '', async () => {
    const [teams, activeTeam] = await Promise.all([listTeams(), teamCode ? getTeam(teamCode) : undefined])
    return { teams, activeTeam }
  })
  const { teams = [], activeTeam } = data ?? {}
  const isLeader = activeTeam?.myRole === 'LEADER'
  const task = activeTeam?.tasks.find(({ id }) => id === taskId)
  const showTaskForm = taskMode && activeTeam && isLeader && (taskMode === 'new' || task)
  const showForm = add || !!createdCode

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('teamName') ?? '').trim()
    if (!name) {
      setCreateMessage('팀 이름을 입력해 주세요.')
      return
    }
    if (busy) return
    const form = event.currentTarget
    setBusy(true)
    try {
      const team = await createTeam(name)
      setCreatedId(team.id)
      setCreatedCode(team.inviteCode)
      setCreateMessage('')
      form.reset()
    } catch (error) {
      setCreateMessage(messageOf(error))
    } finally {
      setBusy(false)
    }
  }

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const code = String(new FormData(event.currentTarget).get('inviteCode') ?? '').trim()
    setBusy(true)
    try {
      const team = await joinTeam(code)
      navigate(`/team/${team.id}`, { replace: true })
    } catch (error) {
      setJoinError(messageOf(error))
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(createdCode)
      setCreateMessage('초대 코드를 복사했습니다.')
    } catch {
      setCreateMessage('복사할 수 없습니다. 표시된 코드를 선택해 복사해 주세요.')
    }
  }

  return (
    <CampusDashboard now={now}>
      {!data ? fallback : showTaskForm ? (
        <TeamTaskForm key={task?.id ?? 'new'} team={activeTeam} task={task} />
      ) : teamCode ? (
        <TeamTasks
          key={teamCode}
          team={activeTeam}
          teams={teams}
          actor={actor}
          now={now}
          taskMode={taskMode}
          refresh={refresh}
        />
      ) : showForm ? (
        <section className="today-plan daily-report team-board" aria-labelledby="team-add-title">
          <Link
            className="report-back team-link"
            to="/team"
            onClick={() => { setCreatedCode(''); setCreateMessage(''); setJoinError('') }}
          >◀ 뒤로</Link>
          <header className="today-plan-header">
            <div>
              <h1 id="team-add-title">팀 추가</h1>
              <p>새 팀을 만들거나, 받은 초대 코드로 참여해요</p>
            </div>
          </header>
          <form className="team-card team-create" onSubmit={create}>
            <h2>팀 만들기</h2>
            <input name="teamName" aria-label="팀 이름" placeholder="팀 이름 (예: 데베프)" maxLength={100} required />
            <button type="submit" disabled={busy} className="team-primary">팀 만들기</button>
            {createdCode && (
              <div className="team-invite">
                <div><small>만들면 보이는 초대 코드</small><strong>{createdCode}</strong></div>
                <button type="button" onClick={copy}>복사</button>
              </div>
            )}
            {createdCode && <Link className="team-link team-enter" to={`/team/${createdId}`}>팀으로 이동</Link>}
            {createMessage && <p className="team-feedback" role="status">{createMessage}</p>}
          </form>
          <form className="team-card" onSubmit={join}>
            <h2>초대 코드로 참여</h2>
            <div className="team-join-row">
              <input
                name="inviteCode"
                aria-label="초대 코드"
                aria-invalid={!!joinError}
                aria-describedby={joinError ? 'team-join-error' : undefined}
                placeholder="초대 코드 6자리"
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={6}
                required
                onChange={() => setJoinError('')}
              />
              <button type="submit" disabled={busy} className="team-primary">참여하기</button>
            </div>
            {joinError && <p id="team-join-error" className="team-error" role="alert">{joinError}</p>}
          </form>
        </section>
      ) : !teams.length ? (
        <section className="today-plan daily-report team-board" aria-labelledby="team-empty-title">
          <Link className="report-back team-link" to="/home">◀ 뒤로</Link>
          <header className="today-plan-header">
            <div>
              <h1 id="team-empty-title">팀플</h1>
              <p>아직 속한 팀이 없어요</p>
            </div>
          </header>
          <div className="today-empty">
            <img src={emptyCat} alt="" />
            <h2>팀을 만들거나 참여해 보세요</h2>
            <p>팀을 만들면 팀장이 되고 초대 코드가 생겨요.<br />받은 초대 코드가 있다면 바로 참여할 수 있어요.</p>
            <Link to="/team/add">팀 추가</Link>
          </div>
        </section>
      ) : (
        <section className="today-plan team-board team-list-board" aria-labelledby="team-list-title">
          <header className="today-plan-header">
            <h1 id="team-list-title">팀플</h1>
            <div className="team-page-links">
              <Link to="/team/passes" className="team-link">할 일 패스</Link>
              <Link to="/team/add" className="team-link">+ 팀</Link>
            </div>
          </header>
          <ul className="today-tasks team-list" tabIndex={0} aria-label="내 팀 목록">
            {teams.map((team) => (
              <li className="team-card" key={team.id}>
                <Link className="team-list-name" to={`/team/${team.id}`}>{team.name}</Link>
                <small>{team.myRole === 'LEADER' ? `팀장 · 초대 코드 ${team.inviteCode}` : '팀원'}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </CampusDashboard>
  )
}
