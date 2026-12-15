// 로그인한 회원 정보. 서버 세션이 기준이고, 화면에서 바로 읽을 수 있도록 마지막으로 받은 회원 정보를
// sessionStorage에 보관한다. 회원가입은 구글 로그인으로만 하고, 이메일 로그인은 테스트 계정용이다.
import { getMe, loginWithEmail, loginWithGoogle, logout, setupProfile } from './api/auth'
import { isApiError } from './api/client'
import type { User } from './api/types'
import { characterFromServer, characterToServer, type CharacterId } from './characters'
import { settlementTime } from './config'
import { clearHome } from './homeStore'
import { closeLocalSession, isLocalProfileLoggedOut, openLocalSession } from './localSession'

const userKey = 'somtodo.currentUser'

type CachedUser = Pick<User, 'id' | 'email' | 'nickname' | 'characterType' | 'setupDone'>
  & Partial<Pick<User, 'level' | 'growthPoint' | 'streakDays' | 'lastSettledDate'>>

export function currentUser(): CachedUser | null {
  if (typeof window === 'undefined') return null
  try {
    return JSON.parse(window.sessionStorage.getItem(userKey) ?? 'null')
  } catch {
    return null
  }
}

function saveUser(user: CachedUser) {
  // 다른 회원으로 바뀌면 이전 회원의 홈 요약을 지운다
  if (currentUser()?.id !== user.id) clearHome()
  window.sessionStorage.setItem(userKey, JSON.stringify(user))
  // 아직 서버로 옮기지 않은 화면의 로컬 데이터는 회원 ID별로 나눠 둔다
  openLocalSession('user:' + user.id)
  return user
}

function clearUser() {
  window.sessionStorage.removeItem(userKey)
  clearHome()
  closeLocalSession()
}

// 로그인 후 이동할 화면: 첫 설정 전이면 첫 설정, 아니면 홈
export function pathAfterLogin(user: CachedUser) {
  return user.setupDone ? '/home' : '/setup'
}

// 테스트 계정 이메일 로그인. 이메일·비밀번호가 틀리면 null
export async function signIn(email: string, password: string) {
  try {
    const { user } = await loginWithEmail(email.trim(), password)
    return saveUser(user)
  } catch (error) {
    if (isApiError(error, 'INVALID_CREDENTIALS') || isApiError(error, 'VALIDATION_ERROR')) return null
    throw error
  }
}

// 구글 로그인 (처음이면 계정이 만들어지고 setupDone이 false)
export async function signInWithGoogle(credential: string) {
  const { user } = await loginWithGoogle(credential)
  return saveUser(user)
}

// 새로고침 후 서버 세션으로 회원 정보 다시 받기. 로그인되어 있지 않으면 null
export async function refreshCurrentUser() {
  try {
    const { user } = await getMe()
    return saveUser(user)
  } catch (error) {
    if (isApiError(error, 'UNAUTHENTICATED') || isApiError(error, 'USER_NOT_FOUND')) {
      clearUser()
      return null
    }
    throw error
  }
}

export async function completeSetup(nickname: string, character: CharacterId) {
  const { user } = await setupProfile(nickname.trim(), characterToServer(character))
  return saveUser(user)
}

export async function logOut() {
  try {
    await logout()
  } finally {
    clearUser()
  }
}

export function readProfile(): { email?: string; character?: CharacterId } {
  const user = currentUser()
  return user ? { email: user.email, character: characterFromServer(user.characterType) } : {}
}

export function readNickname() {
  return currentUser()?.nickname ?? ''
}

// 결산 시각은 모든 회원 오전 4시 고정
export function readSettlementTime(_dateKey?: string) {
  return settlementTime
}

export { isLocalProfileLoggedOut }
