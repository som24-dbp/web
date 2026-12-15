import { useResource } from './api/useResource'
import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes, Outlet, useLocation } from 'react-router-dom'
import { onUnauthenticated } from './api/client'
import { refreshCurrentUser } from './profile'
import AppLayout from './layouts/AppLayout'
import { FinishDayPreview } from './components/FinishDayConfirmation'
import { LevelChangePreview } from './components/LevelChange'
import { PassResultPreview } from './components/PassResult'
import Growth from './pages/Growth'
import Home from './pages/Home'
import SignUp from './pages/SignUp'
import Join from './pages/Join'
import Login from './pages/Login'
import MyTodo from './pages/MyTodo'
import Profile from './pages/Profile'
import Start from './pages/Start'
import Team from './pages/Team'
import TeamPass from './pages/TeamPass'
import { pages } from './pages/pages'

// 로그인 없이 볼 수 있는 화면
const publicPaths = ['#/', '#/login', '#/join', '']

function Session() {
  const { pathname } = useLocation()
  const { data, fallback } = useResource('session', refreshCurrentUser)
  if (data === undefined) return <main className="campus-screen">{fallback}</main>
  if (!data) return <Navigate to="/login" replace />
  if (pathname === '/setup') return data.setupDone ? <Navigate to="/home" replace /> : <Join />
  return data.setupDone ? <Outlet /> : <Navigate to="/setup" replace />
}

export default function App() {
  useEffect(() => {
    // 서버 세션이 끊기면(401) 로그인 화면으로 보낸다
    onUnauthenticated(() => {
      if (!publicPaths.includes(window.location.hash.split('?')[0])) {
        window.location.hash = '#/login'
      }
    })
    return () => onUnauthenticated(null)
  }, [])

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Start />} />
        <Route path="/login" element={<Login />} />
        {import.meta.env.DEV && <Route path="/login/failure-preview" element={<Login previewFailure />} />}
        {/* 회원가입은 구글 로그인으로 하고, 처음 로그인하면 첫 설정으로 간다 */}
        <Route path="/join" element={<SignUp />} />
        <Route path="/setup" element={<Session key="setup" />} />
        {import.meta.env.DEV && <Route path="/home/finish-preview" element={<FinishDayPreview />} />}
        {import.meta.env.DEV && <Route path="/home/level-preview" element={<LevelChangePreview />} />}
        {import.meta.env.DEV && <Route path="/team/passes/preview" element={<PassResultPreview />} />}
        {import.meta.env.DEV && <Route path="/team/passes/closed-preview" element={<TeamPass previewClosed />} />}
        <Route element={<Session />}>
          <Route path="/home" element={<Home />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/growth" element={<Growth />} />
          <Route path="/team" element={<Team key="team-list" />} />
          <Route path="/team/add" element={<Team add />} />
          <Route path="/team/passes" element={<TeamPass key="passes" />} />
          <Route path="/team/passes/:passId" element={<TeamPass key="pass-detail" />} />
          <Route path="/team/:code/tasks/:taskId/pass" element={<TeamPass key="pass-request" />} />
          <Route path="/team/:code" element={<Team key="team-detail" />} />
          <Route path="/team/:code/tasks/new" element={<Team taskMode="new" />} />
          <Route path="/team/:code/tasks/:taskId/edit" element={<Team taskMode="edit" />} />
          <Route path="/todos" element={<MyTodo key="todo-list" />} />
          <Route path="/todos/new" element={<MyTodo key="todo-new" mode="new" />} />
          <Route path="/todos/:id/edit" element={<MyTodo key="todo-edit" mode="edit" />} />
        </Route>
        <Route element={<AppLayout />}>
          {pages.filter(({ path }) => !['/home', '/growth', '/todos', '/team', '/profile'].includes(path)).map(({ path, title }) => (
            <Route key={path} path={path} element={<h2>{title}</h2>} />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
