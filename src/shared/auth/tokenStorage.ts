import type { AuthResponse, UserData } from '../api/auth'

const ACCESS_TOKEN_KEY = 'accessToken'
const REFRESH_TOKEN_KEY = 'refreshToken'
const USER_KEY = 'user'
export const AUTH_SESSION_EVENT = 'coala:auth-session-changed'
let sessionVersion = 0

export function getAuthSessionVersion() {
  return sessionVersion
}

function notifySessionChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_SESSION_EVENT))
}

export function handleAuthStorageEvent(event: StorageEvent) {
  if (event.key !== null && ![ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY].includes(event.key)) return
  if (!isConsentConfirmation(event)) sessionVersion += 1
  notifySessionChanged()
}

function isConsentConfirmation(event: StorageEvent) {
  if (event.key !== USER_KEY || !event.oldValue || !event.newValue) return false
  try {
    const previous = JSON.parse(event.oldValue) as UserData
    const current = JSON.parse(event.newValue) as UserData
    // A sibling tab confirming consent leaves the current refresh token in use.
    return previous?.id === current?.id && previous?.consentRequired === true && current?.consentRequired === false
  } catch {
    return false
  }
}

function getStorage() {
  if (typeof window === 'undefined') return null
  return window.localStorage
}

export function getAccessToken() {
  return getStorage()?.getItem(ACCESS_TOKEN_KEY) ?? null
}

export function getRefreshToken() {
  return getStorage()?.getItem(REFRESH_TOKEN_KEY) ?? null
}

export function getStoredUser(): UserData | null {
  const raw = getStorage()?.getItem(USER_KEY)
  if (!raw) return null

  try {
    return JSON.parse(raw) as UserData
  } catch {
    clearAuthSession()
    return null
  }
}

function storeAuthSession(data: AuthResponse) {
  const storage = getStorage()
  if (!storage) return

  storage.setItem(ACCESS_TOKEN_KEY, data.accessToken)
  storage.setItem(REFRESH_TOKEN_KEY, data.refreshToken)
  storage.setItem(USER_KEY, JSON.stringify(data.consentRequired === undefined ? data.user : { ...data.user, consentRequired: data.consentRequired }))
  notifySessionChanged()
}

export function setAuthSession(data: AuthResponse) {
  sessionVersion += 1
  storeAuthSession(data)
}

export function replaceRefreshedSession(data: AuthResponse, refreshToken: string, version: number, startedWithConsentRequired: boolean) {
  if (version !== sessionVersion || getRefreshToken() !== refreshToken) return false
  const user = getStoredUser()
  // A refresh started before consent was confirmed can still rotate the tokens.
  const confirmedDuringRefresh = startedWithConsentRequired && user?.id === data.user.id && user.consentRequired === false
  storeAuthSession(confirmedDuringRefresh ? { ...data, consentRequired: false } : data)
  return true
}

export function setStoredUser(user: UserData) {
  const storage = getStorage()
  if (!storage) return

  storage.setItem(USER_KEY, JSON.stringify(user))
}

export function confirmConsent(userId: UserData['id']) {
  const user = getStoredUser()
  if (!getRefreshToken() || user?.id !== userId || !user.consentRequired) return
  setStoredUser({ ...user, consentRequired: false })
  notifySessionChanged()
}

export function clearAuthSession() {
  sessionVersion += 1
  const storage = getStorage()
  if (!storage) return

  storage.removeItem(ACCESS_TOKEN_KEY)
  storage.removeItem(REFRESH_TOKEN_KEY)
  storage.removeItem(USER_KEY)
  notifySessionChanged()
}

// Only the session and token that received the restriction may change the gate.
export function requireConsent(version: number, accessToken: string | null | undefined) {
  if (version !== getAuthSessionVersion() || !accessToken || accessToken !== getAccessToken()) return
  const user = getStoredUser()
  if (!user || user.consentRequired) return
  setStoredUser({ ...user, consentRequired: true })
  notifySessionChanged()
}
