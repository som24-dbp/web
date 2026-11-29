const sessionKey = 'somtodo.localAccount'
const logoutKey = 'somtodo.profile.loggedOut'

export function activeLocalAccount() {
  return typeof window === 'undefined' ? null : window.sessionStorage.getItem(sessionKey)
}

export function storageForAccount(key: string, accountId: string) {
  return `somtodo.account.${accountId}.${key}`
}

export function personalStorageKey(key: string) {
  const id = activeLocalAccount()
  if (id) return storageForAccount(key, id)
  return isLocalProfileLoggedOut() ? storageForAccount(key, 'guest') : key
}

export function openLocalSession(id: string) {
  window.sessionStorage.setItem(sessionKey, id)
  window.sessionStorage.removeItem(logoutKey)
}

export function closeLocalSession() {
  window.sessionStorage.removeItem(sessionKey)
  window.sessionStorage.setItem(logoutKey, 'true')
}

export function isLocalProfileLoggedOut() {
  return typeof window !== 'undefined' && window.sessionStorage.getItem(logoutKey) === 'true'
}
