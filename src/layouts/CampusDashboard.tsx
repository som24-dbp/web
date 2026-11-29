import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import CampusLogo from '../components/CampusLogo'
import CampusStatus from '../components/CampusStatus'
import { dateKeyFormat, levelProgress, planTasks, readResults } from '../dailyResults'
import { isLocalProfileLoggedOut, readNickname, readProfile } from '../profile'
import { recordPlanAvailability } from '../planAvailability'
import { getCharacter } from '../characters'
import homeIcon from '../assets/nav-home.svg'
import todosIcon from '../assets/nav-todos.png'
import teamIcon from '../assets/nav-team.png'
import growthIcon from '../assets/nav-growth.svg'
import '../styles/campus.css'
import '../styles/home.css'

const menu = [
  { path: '/home', label: '홈', icon: homeIcon },
  { path: '/todos', label: '내 투두', icon: todosIcon },
  { path: '/team', label: '팀플', icon: teamIcon },
  { path: '/growth', label: '성장 기록', icon: growthIcon },
]

export function useCampusClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

export default function CampusDashboard({ now, growthPoints, level = levelProgress(readResults()).level, children }: {
  now: Date
  growthPoints: number
  level?: number
  children: ReactNode
}) {
  const nickname = readNickname()
  const character = getCharacter(isLocalProfileLoggedOut() ? undefined : readProfile().character)
  const { pathname } = useLocation()
  const dateKey = dateKeyFormat.format(now)
  const hasTasks = planTasks(nickname || '게스트', dateKey).some(({ status }) => status !== 'done')
  useEffect(() => recordPlanAvailability(dateKey, hasTasks), [dateKey, hasTasks])
  return (
    <main className="campus-screen home-screen">
      <CampusLogo />
      <div className="campus-scene home-scene">
        <CampusStatus now={now} growthPoints={growthPoints} />
        <Link className="home-profile" to="/profile" state={{ from: pathname }} aria-label="내 프로필 열기">
          <div><img src={character.image} alt="" /></div>
          <p><span title={nickname}>Lv.{level} {nickname}</span></p>
        </Link>
        {children}
        <nav className="home-nav" aria-label="주요 메뉴">
          {menu.map(({ path, label, icon }) => (
            <NavLink key={path} to={path} aria-label={label}><img src={icon} alt="" /></NavLink>
          ))}
        </nav>
      </div>
    </main>
  )
}
