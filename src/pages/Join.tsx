import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { settlementTime } from '../config'
import { completeSetup, currentUser } from '../profile'
import { characters, getCharacter, characterFromServer } from '../characters'
import CampusLogo from '../components/CampusLogo'
import close from '../assets/join-close.svg'
import submit from '../assets/join-submit.svg'
import '../styles/campus.css'
import '../styles/join.css'

// 첫 설정: 구글로 처음 로그인한 회원이 닉네임과 캐릭터를 정한다 (PUT /api/users/me/setup)
export default function Join() {
  const user = currentUser()
  const [character, setCharacter] = useState<(typeof characters)[number]>(() =>
    getCharacter(characterFromServer(user?.characterType)))
  const navigate = useNavigate()
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!user) return <Navigate to="/login" replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const nickname = String(data.get('nickname') ?? '').trim()
    if (!nickname) return

    setSaveError('')
    setBusy(true)
    try {
      await completeSetup(nickname, character.id)
      navigate('/home', { replace: true })
    } catch (failure) {
      setSaveError(failure instanceof Error ? failure.message : '설정을 저장하지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="campus-screen">
      <CampusLogo />
      <form className="join-board" aria-label="첫 설정" onSubmit={handleSubmit}>
        <div className="join-preview">
          <img src={character.image} alt={`선택한 캐릭터: ${character.name}`} />
        </div>
        <div className="join-account">
          <label>
            이메일
            <input type="email" value={user.email} readOnly aria-readonly="true" />
          </label>
          <label>
            닉네임
            <input
              name="nickname"
              autoComplete="nickname"
              defaultValue={user.nickname ?? ''}
              pattern=".*\S.*"
              maxLength={20}
              onChange={() => setSaveError('')}
              required
            />
          </label>
        </div>
        <div className="join-characters" role="group" aria-labelledby="join-characters-label">
          <span id="join-characters-label">캐릭터 설정</span>
          <div className="join-options">
            {characters.map((option) => (
              <label className="join-option" key={option.id}>
                <input
                  type="radio"
                  name="character"
                  value={option.id}
                  aria-label={option.name}
                  checked={character.id === option.id}
                  onChange={() => setCharacter(option)}
                />
                <img src={option.image} alt="" />
              </label>
            ))}
          </div>
        </div>
        <div className="join-preferences">
          <span>결산 시각</span>
          <span className="settlement-time-value">{settlementTime}</span>
        </div>
        <div className="join-actions">
          <button type="submit" disabled={busy}><img src={submit} alt="시작하기" /></button>
          <Link to="/" aria-label="닫기"><img src={close} alt="" /></Link>
        </div>
        {saveError && <p className="join-status" role="alert">{saveError}</p>}
      </form>
    </main>
  )
}
