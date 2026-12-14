import type { CharacterId } from './characters'
import { settlementTime } from './config'
import { activeLocalAccount, closeLocalSession, isLocalProfileLoggedOut, openLocalSession, personalStorageKey, storageForAccount } from './localSession'
import { initializeMockTeam, readTeams, renameTeamMember } from './localTeams'

const nicknameKey = 'somtodo.profile.nickname'
const profileKey = 'somtodo.profile'
const accountsKey = 'somtodo.localAccounts'
const mockLeader = { email: 'test@gmail.com', id: 'mock:test@gmail.com', nickname: '테스트' }
const mockMember = { email: 'test2@gmail.com', id: 'mock:test2@gmail.com', nickname: '테스트2' }
const mockAccounts = [mockLeader, mockMember]
const dataKeys = ['somtodo.personalTodos', 'somtodo.dailyResults', 'somtodo.confirmedPlans', 'somtodo.restDays', 'somtodo.planAvailability']

type Schedule = { effectiveFrom: string; time: string }
type LocalProfile = {
  email?: string
  character?: CharacterId
  schedule?: Schedule[]
}
type Account = {
  id: string
  email: string
} & ({ provider: 'google' } | {
  salt: number[]
  verifier: string
})

function readStored<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}

export function readProfile() {
  return readStored<LocalProfile>(personalStorageKey(profileKey), {})
}

export function readNickname() {
  if (isLocalProfileLoggedOut()) return ''
  return window.localStorage.getItem(personalStorageKey(nicknameKey)) ?? ''
}

const normalizeEmail = (email: string) => email.trim().toLowerCase()

function readMockNickname(account: typeof mockLeader) {
  return window.localStorage.getItem(storageForAccount(nicknameKey, account.id)) ?? account.nickname
}

async function passwordVerifier(password: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 210_000, hash: 'SHA-256' }, key, 256)
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function signInGoogleProfile(subject: string, email: string, name: string) {
  const id = `google:${subject}`
  const accounts = readStored<Account[]>(accountsKey, [])
  const normalized = normalizeEmail(email)
  if (!accounts.some(account => account.id === id)) {
    if ([...accounts, ...mockAccounts].some(account => account.email === normalized)) {
      return false
    }
    const used = new Set([
      ...mockAccounts.map(readMockNickname),
      ...accounts.map(account => window.localStorage.getItem(storageForAccount(nicknameKey, account.id))),
      ...readTeams().flatMap(team => team.members),
      window.localStorage.getItem(nicknameKey),
      '게스트',
    ])
    const base = name.trim().slice(0, 30) || '솜이'
    let nickname = base
    for (let n = 2; used.has(nickname); n++) nickname = `${base} ${n}`
    window.localStorage.setItem(storageForAccount(nicknameKey, id), nickname)
    accounts.push({ id, email: normalized, provider: 'google' })
  }
  const key = storageForAccount(profileKey, id)
  window.localStorage.setItem(key, JSON.stringify({ ...readStored<LocalProfile>(key, {}), email }))
  window.localStorage.setItem(accountsKey, JSON.stringify(accounts))
  openLocalSession(id)
  return true
}

export async function registerLocalProfile(nickname: string, email: string, password: string, character: CharacterId) {
  const normalizedEmail = normalizeEmail(email)
  const name = nickname.trim()
  if (!name || !normalizedEmail || !password) throw new Error('가입 정보를 입력해 주세요.')
  if (mockAccounts.some((account) => account.email === normalizedEmail)) return false

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const verifier = await passwordVerifier(password, salt)
  const accounts = readStored<Account[]>(accountsKey, [])
  if (accounts.some((account) => account.email === normalizedEmail)) return false

  const legacy = readStored<LocalProfile>(profileKey, {})
  const legacyName = window.localStorage.getItem(nicknameKey)
  const upgrade = !!legacy.email && normalizeEmail(legacy.email) === normalizedEmail
  const nicknameUsed = mockAccounts.some((account) => readMockNickname(account) === name)
    || accounts.some(({ id }) => window.localStorage.getItem(storageForAccount(nicknameKey, id)) === name)
    || readTeams().some(({ members }) => members.includes(name))
  if (nicknameUsed && !(upgrade && name === legacyName)) throw new Error('이미 사용 중인 닉네임이에요.')

  const account = { id: crypto.randomUUID(), email: normalizedEmail, salt: Array.from(salt), verifier }
  const profile = { email: email.trim(), character, schedule: upgrade ? legacy.schedule : undefined }
  window.localStorage.setItem(storageForAccount(profileKey, account.id), JSON.stringify(profile))
  window.localStorage.setItem(storageForAccount(nicknameKey, account.id), name)
  if (upgrade) {
    for (const key of dataKeys) {
      const value = window.localStorage.getItem(key)
      if (value !== null) window.localStorage.setItem(storageForAccount(key, account.id), value)
    }
    if (legacyName && legacyName !== name) renameTeamMember(legacyName, name)
  }
  window.localStorage.setItem(accountsKey, JSON.stringify([...accounts, account]))
  openLocalSession(account.id)
  return true
}

export async function signInLocalProfile(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email)
  const mockAccount = mockAccounts.find((account) => account.email === normalizedEmail)
  if (mockAccount && password === '1234') {
    const accountProfileKey = storageForAccount(profileKey, mockAccount.id)
    const accountNicknameKey = storageForAccount(nicknameKey, mockAccount.id)
    if (window.localStorage.getItem(accountProfileKey) === null) {
      window.localStorage.setItem(accountProfileKey, JSON.stringify({ email: mockAccount.email }))
    }
    window.localStorage.setItem(accountNicknameKey, readMockNickname(mockAccount))
    initializeMockTeam(readMockNickname(mockLeader), mockLeader.id, readMockNickname(mockMember))
    openLocalSession(mockAccount.id)
    return true
  }

  const account = readStored<Account[]>(accountsKey, []).find((entry) => entry.email === normalizedEmail)
  if (!account || !('salt' in account)) return false
  const verifier = await passwordVerifier(password, new Uint8Array(account.salt))
  if (verifier !== account.verifier) return false
  openLocalSession(account.id)
  return true
}

export function readSettlementTime(dateKey: string, profile = readProfile()) {
  return (profile.schedule ?? []).filter(({ effectiveFrom }) => effectiveFrom <= dateKey).at(-1)?.time ?? settlementTime
}

export function saveProfileSettings(nickname: string, character: CharacterId, time: string, today: string) {
  const profile = readProfile()
  const previousNickname = readNickname() || '게스트'
  const nextNickname = nickname.trim()
  if (!nextNickname) throw new Error('닉네임을 입력해 주세요.')
  if (previousNickname !== nextNickname) {
    const currentAccount = activeLocalAccount()
    if (mockAccounts.some((account) => account.id !== currentAccount && readMockNickname(account) === nextNickname)
      || readStored<Account[]>(accountsKey, []).some(({ id }) =>
      id !== currentAccount && window.localStorage.getItem(storageForAccount(nicknameKey, id)) === nextNickname,
    )) throw new Error('이미 사용 중인 닉네임이에요.')
    renameTeamMember(previousNickname, nextNickname)
  }

  const nextDate = new Date(`${today}T00:00:00Z`)
  nextDate.setUTCDate(nextDate.getUTCDate() + 1)
  const tomorrow = nextDate.toISOString().slice(0, 10)
  const schedule = (profile.schedule ?? []).filter(({ effectiveFrom }) => effectiveFrom < tomorrow)
  if (time !== readSettlementTime(today, profile)) schedule.push({ effectiveFrom: tomorrow, time })
  window.localStorage.setItem(personalStorageKey(profileKey), JSON.stringify({ ...profile, character, schedule }))
  window.localStorage.setItem(personalStorageKey(nicknameKey), nextNickname)
}

export { closeLocalSession as logOutLocalProfile, isLocalProfileLoggedOut }
