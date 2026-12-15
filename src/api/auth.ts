import { request, restRequest } from './client'
import type { CharacterType, GoogleLoginResponse, HomeResponse, UserResponse } from './types'

// 구글 로그인: nonce를 받아 구글 버튼에 넣고, 받은 ID 토큰(credential)을 서버로 보낸다.
// 처음 로그인하면 계정이 만들어지고 setupDone이 false다.
export function getGoogleNonce() {
  return restRequest<{ nonce: string }>('user/google')
}

export function loginWithGoogle(credential: string) {
  return restRequest<GoogleLoginResponse>('user/google', { method: 'POST', body: { credential } })
}

// 테스트 데이터 계정용 이메일 로그인 (회원가입은 구글로만)
export function loginWithEmail(email: string, password: string) {
  return request<UserResponse>('auth/login', { method: 'POST', body: { email, password } })
}

export function logout() {
  return request<null>('auth/logout', { method: 'POST' })
}

export function getMe() {
  return request<UserResponse>('users/me')
}

export function setupProfile(nickname: string, characterType: CharacterType) {
  return request<UserResponse>('users/me/setup', { method: 'PUT', body: { nickname, characterType } })
}

export function getHome() {
  return request<HomeResponse>('home')
}
