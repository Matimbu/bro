import type { Timestamp } from 'firebase/firestore'

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts)
}

export function weekday(iso: string) {
  return formatDate(iso, { weekday: 'short' })
}

export function formatTime(hhmm: string) {
  if (!hhmm) return '—'
  const [h, m] = hhmm.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hr = h % 12 === 0 ? 12 : h % 12
  return `${hr}:${String(m).padStart(2, '0')} ${suffix}`
}

export const timeRange = (s: string, e: string) => `${formatTime(s)} – ${formatTime(e)}`

export function fromTs(ts?: Timestamp | null) {
  if (!ts || typeof ts.toDate !== 'function') return '—'
  return ts.toDate().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function relativeDay(iso: string, today: string) {
  if (iso === today) return 'Today'
  const a = new Date(iso + 'T00:00:00').getTime()
  const b = new Date(today + 'T00:00:00').getTime()
  const days = Math.round((a - b) / 86400000)
  if (days === 1) return 'Tomorrow'
  if (days === -1) return 'Yesterday'
  if (days > 1 && days < 7) return `In ${days} days`
  if (days < -1 && days > -7) return `${-days} days ago`
  return formatDate(iso)
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

export function errMessage(e: unknown) {
  const code = (e as { code?: string })?.code ?? ''
  const map: Record<string, string> = {
    'permission-denied': 'Permission denied by Firestore security rules.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/user-not-found': 'No account uses that email.',
    'auth/email-already-in-use': 'An account already uses that email. Try signing in.',
    'auth/weak-password': 'Password needs at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
    'auth/network-request-failed': 'Network error. Check your connection.',
    'auth/requires-recent-login': 'For security, sign in again before changing your password.',
    'failed-precondition': 'Firestore needs an index for this query. Run "npm run deploy:rules", or open the link in the browser console.',
    unavailable: 'Firestore is unreachable. Check your connection.',
  }
  const key = code.replace(/^firestore\//, '')
  return map[code] ?? map[key] ?? (e instanceof Error ? e.message : 'Something went wrong.')
}
