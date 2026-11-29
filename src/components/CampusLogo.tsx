import { Link } from 'react-router-dom'
import logo from '../assets/campus-logo.svg'

export default function CampusLogo() {
  return (
    <Link className="campus-logo" to="/" aria-label="솜투두 시작 화면">
      <img src={logo} alt="" />
    </Link>
  )
}
