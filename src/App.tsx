import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { onUnauthenticated } from './api/client'
import { currentUser, refreshCurrentUser } from './profile'
import AppLayout from './layouts/AppLayout'
import { FinishDayPreview } from './components/FinishDayConfirmation'
import { LevelChangePreview } from './components/LevelChange'
import { PassResultPreview } from './components/PassResult'
import Growth from './pages/Growth'
import Home from './pages/Home'
import Join from './pages/Join'
import Login from './pages/Login'
import MyTodo from './pages/MyTodo'
import Profile from './pages/Profile'
import Start from './pages/Start'
import Team from './pages/Team'
import TeamPass from './pages/TeamPass'
import { pages } from './pages/pages'

// 로그인 없이 볼 수 있는 화면
const publicPaths = ['#/', '#/login', '']

export default function App() {
  useEffect(() => {
    // 서버 세션이 끊기면(401) 로그인 화면으로 보낸다
    onUnauthenticated(() => {
      if (!publicPaths.includes(window.location.hash.split('?')[0])) {
        window.location.hash = '#/login'
      }
    })
    // 새로고침 시 서버 세션이 아직 살아 있는지 확인
    if (currentUser()) {
      refreshCurrentUser().catch(() => undefined)
    }
    return () => onUnauthenticated(null)
  }, [])

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Start />} />
        <Route path="/login" element={<Login />} />
        {import.meta.env.DEV && <Route path="/login/failure-preview" element={<Login previewFailure />} />}
        {/* 회원가입은 구글 로그인으로 하고, 처음 로그인하면 첫 설정으로 간다 */}
        <Route path="/join" element={<Navigate to="/login" replace />} />
        <Route path="/setup" element={<Join />} />
        <Route path="/home" element={<Home />} />
        {import.meta.env.DEV && <Route path="/home/finish-preview" element={<FinishDayPreview />} />}
        {import.meta.env.DEV && <Route path="/home/level-preview" element={<LevelChangePreview />} />}
        <Route path="/profile" element={<Profile />} />
        <Route path="/growth" element={<Growth />} />
        <Route path="/team" element={<Team key="team-list" />} />
        <Route path="/team/add" element={<Team add />} />
        <Route path="/team/passes" element={<TeamPass key="passes" />} />
        {import.meta.env.DEV && <Route path="/team/passes/preview" element={<PassResultPreview />} />}
        {import.meta.env.DEV && <Route path="/team/passes/closed-preview" element={<TeamPass previewClosed />} />}
        <Route path="/team/passes/:passId" element={<TeamPass key="pass-detail" />} />
        <Route path="/team/:code/tasks/:taskId/pass" element={<TeamPass key="pass-request" />} />
        <Route path="/team/:code" element={<Team key="team-detail" />} />
        <Route path="/team/:code/tasks/new" element={<Team taskMode="new" />} />
        <Route path="/team/:code/tasks/:taskId/edit" element={<Team taskMode="edit" />} />
        <Route path="/todos" element={<MyTodo key="todo-list" />} />
        <Route path="/todos/new" element={<MyTodo key="todo-new" mode="new" />} />
        <Route path="/todos/:id/edit" element={<MyTodo key="todo-edit" mode="edit" />} />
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
