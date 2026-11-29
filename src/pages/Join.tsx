import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { settlementTime } from '../config'
import { registerLocalProfile } from '../profile'
import { characters } from '../characters'
import CampusLogo from '../components/CampusLogo'
import close from '../assets/join-close.svg'
import submit from '../assets/join-submit.svg'
import '../styles/campus.css'
import '../styles/join.css'

export default function Join() {
  const [character, setCharacter] = useState<(typeof characters)[number]>(characters[0])
  const navigate = useNavigate()
  const [emailTaken, setEmailTaken] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const nickname = data.get('nickname')
    if (typeof nickname === 'string' && nickname.trim()) {
      setSaveError('')
      setBusy(true)
      try {
        const registered = await registerLocalProfile(nickname, String(data.get('email') ?? ''), String(data.get('password') ?? ''), character.id)
        setEmailTaken(!registered)
        if (registered) navigate('/home', { replace: true })
      } catch (failure) {
        setEmailTaken(false)
        setSaveError(failure instanceof Error ? failure.message : '가입 정보를 저장하지 못했습니다.')
      } finally {
        setBusy(false)
      }
    }
  }

  return (
    <main className="campus-screen">
      <CampusLogo />
      <form className="join-board" aria-label="회원가입" onSubmit={handleSubmit}>
        <div className="join-preview">
          <img src={character.image} alt={`선택한 캐릭터: ${character.name}`} />
        </div>
        <div className="join-account" data-email-taken={emailTaken || undefined}>
          <label>
            이메일
            <input
              type="email"
              name="email"
              autoComplete="username"
              aria-invalid={emailTaken || undefined}
              aria-describedby={emailTaken ? 'join-email-error' : undefined}
              onChange={() => { setEmailTaken(false); setSaveError('') }}
              required
            />
          </label>
          {emailTaken && (
            <p className="join-email-error" id="join-email-error" role="alert">
              <span aria-hidden="true">⚠</span>
              <span>이미 가입된 이메일이에요 · <Link to="/login">로그인해 주세요</Link></span>
            </p>
          )}
          <label>비밀번호<input type="password" name="password" autoComplete="new-password" required /></label>
          <label>닉네임<input name="nickname" autoComplete="nickname" pattern=".*\S.*" required /></label>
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
          <input type="hidden" name="settlementTime" value={settlementTime} />
        </div>
        <div className="join-actions">
          <button type="submit" disabled={busy}><img src={submit} alt="가입하기" /></button>
          <Link to="/" aria-label="닫기"><img src={close} alt="" /></Link>
        </div>
        {saveError && <p className="join-status" role="alert">{saveError}</p>}
      </form>
    </main>
  )
}
