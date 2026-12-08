import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { Toaster, toast } from 'sonner'
import { Loader2, ShieldAlert, Flame } from 'lucide-react'
import { isConfigured } from './lib/firebase'
import { AuthProvider, ROLE_LABEL, useAuth } from './auth/AuthProvider'
import { ConfirmProvider } from './components/confirm'
import { AppShell, Centered } from './components/AppShell'
import { Button, Card } from './components/ui'
import { createProfile, signOut } from './services/users'
import { errMessage } from './lib/format'
import type { Role } from './lib/types'

const AuthPage = lazy(() => import('./pages/AuthPage'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const UsersPage = lazy(() => import('./pages/Users'))
const Organizations = lazy(() => import('./pages/Organizations'))
const Rooms = lazy(() => import('./pages/Rooms'))
const Events = lazy(() => import('./pages/Events'))
const Reservations = lazy(() => import('./pages/Reservations'))
const Registration = lazy(() => import('./pages/Registration'))
const Attendance = lazy(() => import('./pages/Attendance'))
const Profile = lazy(() => import('./pages/Profile'))
const QueryLab = lazy(() => import('./pages/QueryLab'))

function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-24 text-muted" role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden />
      <span className="text-[14.5px]">{label}…</span>
    </div>
  )
}

/** Signed-in, active, has a profile. Otherwise redirect or explain. */
function Protected({ children }: { children: ReactNode }) {
  const { user, profile, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Centered><Spinner label="Checking your session" /></Centered>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!profile) return <FinishSetup />
  if (profile.status !== 'active') return <Inactive />
  return <>{children}</>
}

/** Route-level role restriction (Firestore rules enforce the same thing server-side). */
function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { role } = useAuth()
  if (role && roles.includes(role)) return <>{children}</>
  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-red-50 text-red-700 ring-1 ring-red-100">
        <ShieldAlert className="size-6" aria-hidden />
      </div>
      <h1 className="text-[20px] font-semibold">Access restricted</h1>
      <p className="mt-2 text-muted">
        This page is for {roles.map((r) => ROLE_LABEL[r]).join(' or ')} accounts. You are signed in as{' '}
        <strong className="text-ink">{role ? ROLE_LABEL[role] : 'an unknown role'}</strong>.
      </p>
      <p className="mt-1 text-[14px] text-muted">The database security rules block the same data even if this page is bypassed.</p>
    </Card>
  )
}

function FinishSetup() {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  // Registration writes the profile right after the Auth account; give it a moment.
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 2500)
    return () => clearTimeout(t)
  }, [])
  if (!show) return <Centered><Spinner label="Setting up your account" /></Centered>
  return (
    <Centered>
      <Card className="max-w-md p-8">
        <h1 className="text-[20px] font-semibold">Finish setting up your account</h1>
        <p className="mt-2 text-muted">Your sign-in exists but there is no profile record in Firestore yet.</p>
        <div className="mt-6 flex gap-2">
          <Button
            loading={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await createProfile(user!.uid, { displayName: user!.displayName || user!.email!.split('@')[0], email: user!.email! })
              } catch (e) {
                toast.error(errMessage(e))
              } finally {
                setBusy(false)
              }
            }}
          >
            Create my profile
          </Button>
          <Button variant="secondary" onClick={() => signOut()}>
            Sign out
          </Button>
        </div>
      </Card>
    </Centered>
  )
}

function Inactive() {
  return (
    <Centered>
      <Card className="max-w-md p-8 text-center">
        <h1 className="text-[20px] font-semibold">Account deactivated</h1>
        <p className="mt-2 text-muted">An administrator has deactivated this account. Contact the Office of Student Affairs to restore access.</p>
        <Button variant="secondary" className="mt-6" onClick={() => signOut()}>
          Sign out
        </Button>
      </Card>
    </Centered>
  )
}

function NotConfigured() {
  return (
    <Centered>
      <Card className="max-w-xl p-8">
        <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-gold-50 text-gold-700 ring-1 ring-gold-100">
          <Flame className="size-6" aria-hidden />
        </div>
        <h1 className="text-[22px] font-semibold">Connect a Firebase project</h1>
        <p className="mt-2 text-muted">CEFMS stores everything in Cloud Firestore and signs users in with Firebase Authentication. Add your project's web config to start.</p>
        <ol className="mt-5 list-decimal space-y-2 pl-5 text-[15px] text-ink-2">
          <li>Create a project in the Firebase Console and add a <strong>Web app</strong>.</li>
          <li>Enable <strong>Authentication → Email/Password</strong> and create a <strong>Cloud Firestore</strong> database.</li>
          <li>Copy <code className="rounded bg-slate-100 px-1.5 font-mono text-[13px]">.env.example</code> to <code className="rounded bg-slate-100 px-1.5 font-mono text-[13px]">.env.local</code> and paste the config values.</li>
          <li>Run <code className="rounded bg-slate-100 px-1.5 font-mono text-[13px]">npm run deploy:rules</code>, then restart <code className="rounded bg-slate-100 px-1.5 font-mono text-[13px]">npm run dev</code>.</li>
        </ol>
        <p className="mt-5 text-[14px] text-muted">The first account you register becomes the Administrator.</p>
      </Card>
    </Centered>
  )
}

const STAFF: Role[] = ['admin', 'officer']

export default function App() {
  if (!isConfigured) return <NotConfigured />
  return (
    <BrowserRouter>
      <AuthProvider>
        <ConfirmProvider>
          <Toaster
            position="top-center"
            richColors
            closeButton
            toastOptions={{ className: 'glass-thick', style: { fontFamily: 'var(--font-sans)', borderRadius: 18, border: 'none' } }}
          />
          <Suspense fallback={<Spinner />}>
            <Routes>
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="register" />} />
              <Route
                element={
                  <Protected>
                    <AppShell />
                  </Protected>
                }
              >
                <Route index element={<Dashboard />} />
                <Route path="users" element={<RequireRole roles={['admin']}><UsersPage /></RequireRole>} />
                <Route path="organizations" element={<Organizations />} />
                <Route path="rooms" element={<Rooms />} />
                <Route path="events" element={<RequireRole roles={STAFF}><Events /></RequireRole>} />
                <Route path="reservations" element={<RequireRole roles={STAFF}><Reservations /></RequireRole>} />
                <Route path="registration" element={<Registration />} />
                <Route path="attendance" element={<RequireRole roles={STAFF}><Attendance /></RequireRole>} />
                <Route path="queries" element={<QueryLab />} />
                <Route path="profile" element={<Profile />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </ConfirmProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
