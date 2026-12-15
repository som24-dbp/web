// 홈 요약(GET /api/home)을 한 곳에서 받아 여러 화면이 같이 쓴다.
// 투두 완료·하루 마치기처럼 포인트나 오늘 계획이 바뀌는 동작 뒤에는 refreshHome()을 부른다.
import { useEffect, useSyncExternalStore } from 'react'
import { getHome } from './api/auth'
import type { HomeResponse } from './api/types'

let home: HomeResponse | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function refreshHome() {
  if (loading) return loading
  const pending = getHome()
    .then((data) => {
      if (loading !== pending) return
      home = data
      emit()
    })
    .catch(() => undefined) // 로그인 풀림(401)은 API 클라이언트가 로그인 화면으로 보낸다
    .finally(() => {
      if (loading === pending) loading = null
    })
  loading = pending
  return pending
}

export function clearHome() {
  loading = null
  home = null
  emit()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// 화면이 열릴 때 한 번 새로 받고, 창으로 돌아왔을 때도 다시 받는다
export function useHome() {
  const data = useSyncExternalStore(subscribe, () => home)
  useEffect(() => {
    void refreshHome()
    const onFocus = () => void refreshHome()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])
  return data
}
