import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { fbAuth, fdb } from '../lib/firebase'
import type { Role, UserProfile } from '../lib/types'

interface AuthState {
  user: User | null
  profile: UserProfile | null
  /** true until both the Auth state and the profile document are known */
  loading: boolean
  role: Role | null
  isAdmin: boolean
  isOfficer: boolean
  isStudent: boolean
  isStaff: boolean
}

const AuthCtx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [profileReady, setProfileReady] = useState(false)

  useEffect(
    () =>
      onAuthStateChanged(fbAuth, (u) => {
        setUser(u)
        setAuthReady(true)
        if (!u) {
          setProfile(null)
          setProfileReady(true)
        } else {
          setProfileReady(false)
        }
      }),
    [],
  )

  // Live profile: a role change made by an administrator applies immediately.
  useEffect(() => {
    if (!user) return
    return onSnapshot(
      doc(fdb, 'users', user.uid),
      (snap) => {
        setProfile(snap.exists() ? ({ id: snap.id, ...snap.data() } as UserProfile) : null)
        setProfileReady(true)
      },
      () => {
        setProfile(null)
        setProfileReady(true)
      },
    )
  }, [user])

  const role = profile?.status === 'active' ? profile.role : null
  const value: AuthState = {
    user,
    profile,
    loading: !authReady || (Boolean(user) && !profileReady),
    role,
    isAdmin: role === 'admin',
    isOfficer: role === 'officer',
    isStudent: role === 'student',
    isStaff: role === 'admin' || role === 'officer',
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const v = useContext(AuthCtx)
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>')
  return v
}

/** Signed-in user with a profile; only use inside protected routes. */
export function useMe() {
  const a = useAuth()
  return { ...a, profile: a.profile as UserProfile, uid: a.profile?.uid ?? '' }
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrator',
  officer: 'Organization Officer',
  student: 'Student',
}
