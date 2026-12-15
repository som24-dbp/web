import { useEffect, useEffectEvent, useState } from 'react'
import { Link } from 'react-router-dom'

export function messageOf(error: unknown) {
  return error instanceof Error ? error.message : '요청을 처리하지 못했어요.'
}

// Only show the result for the current route. Ignore late responses after navigation.
export function useResource<T>(key: string, load: () => Promise<T>) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>()
  const [revision, setRevision] = useState(0)
  const fetchData = useEffectEvent(load)
  function refresh() { setRevision(n => n + 1) }
  useEffect(() => {
    let active = true
    async function run() {
      try {
        const data = await fetchData()
        if (active) setResult({ key, data })
      } catch (error) {
        if (active) setResult({ key, error: messageOf(error) })
      }
    }
    queueMicrotask(() => { if (active) void run() })
    return () => { active = false }
  }, [key, revision])
  const current = result?.key === key ? result : undefined
  const fallback = <section className="today-plan daily-report">
    <p role="status">{current?.error || '불러오는 중…'}</p>
    {current?.error && <footer className="today-plan-footer">
      <Link to="/">시작 화면</Link><button onClick={refresh}>다시 시도</button>
    </footer>}
  </section>
  return { data: current?.data, refresh, fallback }
}
