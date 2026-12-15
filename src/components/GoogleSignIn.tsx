import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getGoogleNonce } from '../api/auth'
import { pathAfterLogin, signInWithGoogle } from '../profile'

// 구글 로그인 버튼 (Google Identity Services). 회원가입도 이 버튼으로 한다.
// 서버와 같은 OAuth 클라이언트 ID를 .env.local의 VITE_GOOGLE_CLIENT_ID에 넣는다.
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim()
const scriptUrl = 'https://accounts.google.com/gsi/client'

type CredentialResponse = { credential?: string }
type GoogleIdentity = {
  accounts: {
    id: {
      initialize(options: { client_id: string; nonce: string; callback: (response: CredentialResponse) => void }): void
      renderButton(parent: HTMLElement, options: Record<string, unknown>): void
    }
  }
}

declare global {
  interface Window {
    google?: GoogleIdentity
  }
}

let scriptPromise: Promise<GoogleIdentity> | null = null

function loadGoogleScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    if (window.google) {
      resolve(window.google)
      return
    }
    const script = document.createElement('script')
    script.src = scriptUrl
    script.async = true
    script.onload = () => (window.google ? resolve(window.google) : reject(new Error('google')))
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('google'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

export default function GoogleSignIn({ signup = false }: { signup?: boolean } = {}) {
  const buttonRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!clientId) return
    let cancelled = false

    async function setUp() {
      try {
        // 서버가 발급한 nonce를 넣어야 서버가 토큰을 받아 준다
        const [google, { nonce }] = await Promise.all([loadGoogleScript(), getGoogleNonce()])
        if (cancelled || !buttonRef.current || !clientId) return

        google.accounts.id.initialize({
          client_id: clientId,
          nonce,
          callback: async ({ credential }) => {
            if (cancelled) return
            if (!credential) {
              setError('구글 로그인을 완료하지 못했어요.')
              return
            }
            try {
              const user = await signInWithGoogle(credential)
              if (!cancelled) navigate(pathAfterLogin(user), { replace: true })
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : '구글 로그인에 실패했어요.')
            }
          },
        })
        google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline', size: 'large', text: signup ? 'signup_with' : 'signin_with', shape: 'pill', locale: 'ko',
        })
        setReady(true)
      } catch {
        if (!cancelled) setError('아래 버튼으로 구글 로그인을 진행해 주세요.')
      }
    }

    queueMicrotask(() => { if (!cancelled) void setUp() })
    return () => {
      cancelled = true
    }
  }, [navigate, signup])

  return (
    <div className="login-google">
      <div ref={buttonRef} />
      {error && <p className="login-google-error" role="alert">{error}</p>}
      {(!ready || error) && (
        <a className="google-redirect" href="/somtodo/rest/user/google/start">
          {signup ? 'Google로 가입하기' : 'Google로 로그인'}
        </a>
      )}
    </div>
  )
}
