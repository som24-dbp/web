import { NavLink, Outlet } from 'react-router-dom'
import { pages } from '../pages/pages'

export default function AppLayout() {
  return (
    <div className="app">
      <header>
        <h1>솜투두: 대학생 키우기</h1>
        <nav aria-label="주요 메뉴">
          {pages.filter(({ inMenu }) => inMenu).map(({ path, title }) => (
            <NavLink key={path} to={path} end>{title}</NavLink>
          ))}
        </nav>
      </header>
      <main className="board">
        <Outlet />
      </main>
    </div>
  )
}
