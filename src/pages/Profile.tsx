import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { characters, getCharacter, type CharacterId } from '../characters'
import { settlementTime } from '../config'
import { dateKeyFormat, levelProgress, growthTotal, previousDate, readRestDays, readResults, weeklyRestCount, weeklyRestLimit } from '../dailyResults'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import { isLocalProfileLoggedOut, logOutLocalProfile, readNickname, readProfile, readSettlementTime, saveProfileSettings } from '../profile'
import '../styles/join.css'
import '../styles/profile.css'

const timeOptions = [settlementTime, '21:00', '21:30', '22:00', '22:30', '23:00', '23:30', '24:00']

export default function Profile() {
  const now = useCampusClock()
  const navigate = useNavigate()
  const location = useLocation()
  const from = typeof location.state?.from === 'string' && /^\/(home|todos|team|growth)(\/|$)/.test(location.state.from)
    ? location.state.from : '/home'
  const loggedOut = isLocalProfileLoggedOut()
  const [profile] = useState(() => loggedOut ? {} : readProfile())
  const [nickname] = useState(readNickname)
  const [character, setCharacter] = useState<CharacterId>(() => getCharacter(profile.character).id)
  const [results] = useState(readResults)
  const [restDays] = useState(readRestDays)
  const [error, setError] = useState('')
  const dateKey = dateKeyFormat.format(now)
  const activeTime = readSettlementTime(dateKey, profile)
  const pending = profile.schedule?.find(({ effectiveFrom }) => effectiveFrom > dateKey)
  const points = growthTotal(results)
  const { level, streak } = levelProgress(results, results[dateKey] ? dateKey : previousDate(dateKey))
  const restCount = weeklyRestCount(dateKey, restDays)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loggedOut) return
    const data = new FormData(event.currentTarget)
    try {
      saveProfileSettings(String(data.get('nickname') ?? ''), character, String(data.get('settlement') ?? activeTime), dateKey)
      navigate(from, { replace: true })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '프로필을 저장하지 못했습니다.')
    }
  }

  return (
    <CampusDashboard now={now} growthPoints={points}>
      <section className="today-plan daily-report profile-board" aria-labelledby="profile-title">
        <Link className="report-back profile-link" to={from}>◀ 뒤로</Link>
        <header className="today-plan-header">
          <div>
            <h1 id="profile-title">내 프로필</h1>
            {profile.email && <p>{profile.email}</p>}
          </div>
          {!loggedOut && <button type="button" onClick={() => {
            logOutLocalProfile()
            navigate('/', { replace: true })
          }}>로그아웃</button>}
        </header>
        {loggedOut ? <p><Link to="/login">로그인</Link></p> : (
          <>
            <div className="profile-summary">
              <img src={getCharacter(character).image} alt="" />
              <div>
                <strong>Lv.{level} {nickname}</strong>
                <progress max={100} value={Math.min(points, 100)} aria-label="성장 포인트" />
                <small>성장 포인트 {points} / 100</small>
                <small>연속 전부 완료 {streak}일 · 이번 주 휴식일 {restCount} / {weeklyRestLimit}</small>
              </div>
            </div>
            <form className="profile-form" onSubmit={submit}>
              <label className="profile-field"><span>닉네임</span><input name="nickname" defaultValue={nickname} maxLength={40} required /></label>
              <div className="profile-field">
                <span id="profile-character">캐릭터</span>
                <div>
                  <div className="profile-characters" role="radiogroup" aria-labelledby="profile-character">
                    {characters.map((option) => (
                      <label className="join-option" key={option.id}>
                        <input type="radio" name="character" value={option.id} aria-label={option.name} checked={character === option.id} onChange={() => setCharacter(option.id)} />
                        <img src={option.image} alt="" />
                      </label>
                    ))}
                  </div>
                  <small>캐릭터를 바꿔도 레벨과 포인트는 유지돼요.</small>
                </div>
              </div>
              <label className="profile-field">
                <span>결산 시간</span>
                <span>
                  <select key={dateKey} name="settlement" defaultValue={pending?.time ?? activeTime}>
                    {timeOptions.map((time) => <option key={time}>{time}</option>)}
                  </select>
                  <small>{pending ? `현재 ${activeTime} · ${pending.effectiveFrom}부터 ${pending.time} 적용` : '변경한 시간은 다음 날부터 적용돼요.'}</small>
                </span>
              </label>
              {error && <p role="alert" className="profile-error">{error}</p>}
              <footer className="today-plan-footer">
                <Link to={from} className="profile-link">취소</Link>
                <button type="submit">저장</button>
              </footer>
            </form>
          </>
        )}
      </section>
    </CampusDashboard>
  )
}
