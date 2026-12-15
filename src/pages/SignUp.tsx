import { Link } from 'react-router-dom'
import CampusLogo from '../components/CampusLogo'
import GoogleSignIn from '../components/GoogleSignIn'
import close from '../assets/login-close.svg'
import '../styles/campus.css'
import '../styles/login.css'

export default function SignUp() {
  return (
    <main className="campus-screen auth-screen">
      <CampusLogo />
      <section className="signup-board" aria-labelledby="signup-title">
        <Link className="login-close" to="/" aria-label="닫기"><img src={close} alt="" /></Link>
        <h1 id="signup-title">솜투두 회원가입</h1>
        <p>Google 계정으로 가입한 뒤<br />닉네임과 캐릭터를 정해 주세요.</p>
        <GoogleSignIn signup />
        <Link to="/login">이미 계정이 있어요 · 로그인</Link>
      </section>
    </main>
  )
}
