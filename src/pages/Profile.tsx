import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { characterFromServer, getCharacter } from '../characters'
import { settlementTime } from '../config'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import { currentUser, logOut, refreshCurrentUser } from '../profile'
import '../styles/join.css'
import '../styles/profile.css'

// 내 프로필: 서버 회원 정보 조회와 로그아웃. 닉네임·캐릭터 수정 API는 없다.
export default function Profile() {
  const now = useCampusClock()
  const navigate = useNavigate()
  const location = useLocation()
  const from = typeof location.state?.from === 'string' && /^\/(home|todos|team|growth)(\/|$)/.test(location.state.from)
    ? location.state.from : '/home'
  const [user, setUser] = useState(currentUser)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    // 레벨·포인트는 결산 후 바뀌므로 들어올 때마다 서버에서 다시 받는다
    refreshCurrentUser()
      .then((fresh) => setUser(fresh))
      .catch(() => setError('최신 정보를 불러오지 못했어요.'))
  }, [])

  if (!user) return <Navigate to="/login" replace />

  const character = getCharacter(characterFromServer(user.characterType))
  const points = user.growthPoint ?? 0

  async function handleLogout() {
    if (busy) return
    setBusy(true)
    try {
      await logOut()
    } finally {
      navigate('/', { replace: true })
    }
  }

  return (
    <CampusDashboard now={now} growthPoints={points}>
      <section className="today-plan daily-report profile-board" aria-labelledby="profile-title">
        <Link className="report-back profile-link" to={from}>◀ 뒤로</Link>
        <header className="today-plan-header">
          <div>
            <h1 id="profile-title">내 프로필</h1>
            <p>{user.email}</p>
          </div>
          <button type="button" onClick={handleLogout} disabled={busy}>로그아웃</button>
        </header>
        <div className="profile-summary">
          <img src={character.image} alt="" />
          <div>
            <strong>Lv.{user.level ?? 1} {user.nickname}</strong>
            <progress max={100} value={Math.min(points, 100)} aria-label="성장 포인트" />
            <small>성장 포인트 {points} / 100</small>
            <small>연속 전부 완료 {user.streakDays ?? 0}일 · 결산 시각 {settlementTime}</small>
            {user.lastSettledDate && <small>마지막 결산 {user.lastSettledDate}</small>}
          </div>
        </div>
        <p className="profile-note">캐릭터 {character.name} · 닉네임과 캐릭터는 첫 설정 이후 바꿀 수 없어요.</p>
        {error && <p role="alert" className="profile-error">{error}</p>}
      </section>
    </CampusDashboard>
  )
}
