import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { signInGoogleProfile } from '../profile'

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim()
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))

type GoogleId = {
  initialize(options: {
    client_id: string
    nonce: string
    callback(response: { credential: string }): void
  }): void
  renderButton(element: HTMLElement, options: Record<string, string>): void
}

let loading: Promise<GoogleId> | undefined

function loadGoogle() {
  return loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => {
      const sdk = (window as Window & { google?: { accounts: { id: GoogleId } } }).google?.accounts.id
      if (sdk) resolve(sdk)
      else reject()
    }
    script.onerror = () => reject()
    document.head.append(script)
  }).catch(error => {
    loading = undefined
    throw error
  })
}

export default function GoogleLogin() {
  const button = useRef<HTMLDivElement>(null)
  const [message, setMessage] = useState('Google 로그인 준비 중…')
  const navigate = useNavigate()

  useEffect(() => {
    const container = button.current
    if (!clientId || !container) return
    let active = true
    loadGoogle().then(sdk => {
      if (!active) return
      const nonce = crypto.randomUUID()
      sdk.initialize({
        client_id: clientId,
        nonce,
        async callback({ credential }) {
          if (!active) return
          setMessage('Google 계정 확인 중…')
          try {
            const { payload } = await jwtVerify(credential, keys, {
              issuer: ['https://accounts.google.com', 'accounts.google.com'],
              audience: clientId,
              algorithms: ['RS256'],
              requiredClaims: ['exp', 'sub'],
            })
            if (!active) return
            if (payload.nonce !== nonce || !payload.sub || typeof payload.email !== 'string'
              || !payload.email || payload.email_verified !== true) throw new Error()
            const signedIn = signInGoogleProfile(payload.sub, payload.email, typeof payload.name === 'string' ? payload.name : '')
            if (!signedIn) return setMessage('이미 가입한 이메일이에요. 기존 방식으로 로그인해 주세요.')
            navigate('/home', { replace: true })
          } catch {
            if (active) setMessage('Google 로그인에 실패했어요. 다시 시도해 주세요.')
          }
        },
      })
      sdk.renderButton(container, { type: 'standard', size: 'large', locale: 'ko', theme: 'outline' })
      setMessage('')
    }).catch(() => {
      if (active) setMessage('Google 로그인을 불러오지 못했어요. 새로고침해 주세요.')
    })
    return () => {
      active = false
      container.replaceChildren()
    }
  }, [navigate])

  if (!clientId) return null
  return (
    <div className="google-login">
      <div ref={button} />
      {message && <span role="status">{message}</span>}
    </div>
  )
}
