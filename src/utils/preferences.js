import { ms } from 'enhanced-ms'

export function getCookie (name) {
  if (typeof window !== 'undefined' && window.localStorage) {
    const localVal = window.localStorage.getItem(`pref_${name}`)
    if (localVal !== null) {
      return localVal
    }
  }
  if (typeof document === 'undefined') {
    return undefined
  }
  const value = `; ${document.cookie}`
  const parts = value.split(`; ${name}=`)
  if (parts.length === 2) {
    return parts.pop().split(';').shift()
  }
}

export function setCookie (name, value, days = 30) {
  if (typeof cookieStore !== 'undefined') {
    cookieStore.set({
      name,
      value: String(value),
      expires: Date.now() + ms(days + 'd'),
      path: '/',
    }).catch(() => null)
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(`pref_${name}`, String(value))
  }
}
