import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import CampusLogo from '../components/CampusLogo'
import CampusStatus from '../components/CampusStatus'
import { dateKeyFormat, levelProgress, planTasks, readResults } from '../dailyResults'
import { currentUser, isLocalProfileLoggedOut, readNickname, readProfile } from '../profile'
import { recordPlanAvailability } from '../planAvailability'
import { characterFromServer, getCharacter } from '../characters'
import { useHome } from '../homeStore'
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

// 캐릭터·레벨·성장 포인트·받은 패스 수는 서버 홈 요약(GET /api/home)을 쓴다.
// 서버 응답이 오기 전에는 화면이 넘겨준 값(로그인 때 받은 회원 정보 등)을 잠깐 보여준다.
export default function CampusDashboard({ now, growthPoints, level = levelProgress(readResults()).level, children }: {
  now: Date
  growthPoints: number
  level?: number
  children: ReactNode
}) {
  const home = useHome()
  const cached = currentUser()
  const nickname = home?.character.nickname ?? readNickname()
  const character = getCharacter(home
    ? characterFromServer(home.character.characterType)
    : isLocalProfileLoggedOut() ? undefined : readProfile().character)
  const shownLevel = home?.character.level ?? cached?.level ?? level
  const shownPoints = home?.character.growthPoint ?? cached?.growthPoint ?? growthPoints
  const pendingPasses = home?.pendingPassCount ?? 0
  const { pathname } = useLocation()
  const dateKey = dateKeyFormat.format(now)
  const hasTasks = planTasks(nickname || '게스트', dateKey).some(({ status }) => status !== 'done')
  useEffect(() => recordPlanAvailability(dateKey, hasTasks), [dateKey, hasTasks])
  return (
    <main className="campus-screen home-screen">
      <CampusLogo />
      <div className="campus-scene home-scene">
        <CampusStatus now={now} growthPoints={shownPoints} />
        <Link className="home-profile" to="/profile" state={{ from: pathname }} aria-label="내 프로필 열기">
          <div><img src={character.image} alt="" /></div>
          <p><span title={nickname}>Lv.{shownLevel} {nickname}</span></p>
        </Link>
        {children}
        <nav className="home-nav" aria-label="주요 메뉴">
          {menu.map(({ path, label, icon }) => {
            const badge = path === '/team' && pendingPasses > 0
            return (
              <NavLink key={path} to={path} aria-label={badge ? `${label} (받은 패스 ${pendingPasses}건)` : label}>
                <img src={icon} alt="" />
                {badge && <span className="home-nav-badge" aria-hidden="true">{pendingPasses}</span>}
              </NavLink>
            )
          })}
        </nav>
      </div>
    </main>
  )
}
