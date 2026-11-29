import { personalStorageKey } from './localSession'
const key = 'somtodo.planAvailability'

export function readPlanAvailability(): Record<string, boolean> {
  try {
    return JSON.parse(window.localStorage.getItem(personalStorageKey(key)) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

export function recordPlanAvailability(dateKey: string, hasTasks: boolean) {
  const availability = readPlanAvailability()
  if (availability[dateKey] === hasTasks) return
  try {
    window.localStorage.setItem(personalStorageKey(key), JSON.stringify({ ...availability, [dateKey]: hasTasks }))
  } catch {
    // The board can still display the current task list when browser storage is unavailable.
  }
}
