import { Link } from 'react-router-dom'
import '../styles/campus.css'

export default function Start() {
  return (
    <main className="campus-screen">
      <div className="campus-scene">
        <h1 className="start-sign start-title" aria-label="솜투두" />
        <Link className="start-sign start-action start-login" to="/login" aria-label="LOGIN — 로그인" />
        <Link className="start-sign start-action start-join" to="/login" aria-label="JOIN — 구글로 회원가입" />
      </div>
    </main>
  )
}
