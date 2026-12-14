import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { signInLocalProfile } from '../profile'
import GoogleLogin from '../components/GoogleLogin'
import CampusLogo from '../components/CampusLogo'
import close from '../assets/login-close.svg'
import submit from '../assets/login-submit.svg'
import '../styles/campus.css'
import '../styles/login.css'

export default function Login({ previewFailure = false }: { previewFailure?: boolean }) {
  const [feedback, setFeedback] = useState<'invalid' | 'unavailable' | null>(previewFailure ? 'invalid' : null)
  const invalid = feedback === 'invalid'
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (previewFailure) {
      setFeedback('invalid')
      return
    }
    if (busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setFeedback(null)
    try {
      const signedIn = await signInLocalProfile(String(data.get('email') ?? ''), String(data.get('password') ?? ''))
      if (signedIn) navigate('/home', { replace: true })
      else setFeedback('invalid')
    } catch {
      setFeedback('unavailable')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="campus-screen">
      <CampusLogo />
      <section className="login-panel" aria-label="로그인">
        <Link className="login-close" to="/" aria-label="닫기">
          <img src={close} alt="" />
        </Link>
        <form className="login-form" data-feedback={feedback ?? undefined} onSubmit={handleSubmit} onChange={() => setFeedback(null)}>
          <label className="login-row">
            <span>이메일</span>
            <input type="email" name="email" autoComplete="username" aria-invalid={invalid || undefined} aria-describedby={invalid ? 'login-feedback' : undefined} required />
          </label>
          <label className="login-row">
            <span>비밀번호</span>
            <input type="password" name="password" autoComplete="current-password" aria-invalid={invalid || undefined} aria-describedby={invalid ? 'login-feedback' : undefined} required />
          </label>
          {feedback && (
            <p id="login-feedback" className="login-feedback" role={invalid ? 'alert' : 'status'}>
              {invalid && <span aria-hidden="true">⚠</span>}
              {invalid ? '이메일 또는 비밀번호가 맞지 않아요' : '로컬 로그인 정보를 읽을 수 없어요. 다시 시도해 주세요.'}
            </p>
          )}
          <button className="login-submit" type="submit" disabled={busy}>
            <img src={submit} alt="로그인" />
          </button>
        </form>
        {!previewFailure && !busy && <GoogleLogin />}
      </section>
    </main>
  )
}
