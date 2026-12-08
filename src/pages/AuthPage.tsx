import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Eye, EyeOff, CalendarCheck2, DoorOpen, ShieldCheck, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth, ROLE_LABEL } from '../auth/AuthProvider'
import { registerAccount, resetPassword, signIn } from '../services/users'
import { Button, ErrorNote, Field, Input, TextField, cx } from '../components/ui'
import { BrandMark } from '../components/AppShell'
import { errMessage } from '../lib/format'
import { isEmail } from '../lib/validation'
import { isUsername } from '../services/users'
import { ProgramField, YearLevelField, fitYear } from '../components/CampusFields'

type Mode = 'login' | 'register'

export default function AuthPage({ mode }: { mode: Mode }) {
  const { user, profile, loading } = useAuth()
  const location = useLocation()
  if (!loading && user && profile) {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from && from !== '/login' ? from : '/'} replace />
  }
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <BrandPanel />
      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[380px]">{mode === 'login' ? <LoginForm /> : <RegisterForm />}</div>
      </div>
    </div>
  )
}

function BrandPanel() {
  const points = [
    { icon: UsersRound, t: 'Organizations, advisers and officers in one place' },
    { icon: DoorOpen, t: 'Room bookings that can never overlap' },
    { icon: CalendarCheck2, t: 'Events from proposal to attendance' },
    { icon: ShieldCheck, t: 'Role-based access enforced by Firestore rules' },
  ]
  const rows = [
    { room: 'Main Auditorium', bars: [{ l: 6, w: 34, t: 'Intramurals', c: 'bg-blue-600' }] },
    { room: 'AVR 1', bars: [{ l: 4, w: 46, t: 'Campus Hackathon', c: 'bg-orange-600' }, { l: 62, w: 22, t: 'Pending', c: '' }] },
    { room: 'Room 301', bars: [{ l: 40, w: 26, t: 'JPCS GA', c: 'bg-rose-600' }] },
    { room: 'Covered Court', bars: [{ l: 56, w: 38, t: 'Varsity Finals', c: 'bg-emerald-600' }] },
  ]
  return (
    <aside className="relative m-3 hidden flex-col overflow-hidden rounded-3xl bg-brand-800 px-12 py-10 text-white lg:flex">
      <div className="flex items-center gap-2.5">
        <span className="rounded-[11px] bg-white/15 p-0.5">
          <BrandMark size={30} />
        </span>
        <span className="text-[17px] font-bold tracking-tight">CEFMS</span>
      </div>
      <div className="my-auto max-w-[480px] py-10">
        <h1 className="text-[36px] leading-[1.12] font-bold tracking-tight text-white">
          Campus events and rooms, managed in one place.
        </h1>
        <ul className="mt-6 space-y-2.5">
          {points.map((p) => (
            <li key={p.t} className="flex items-center gap-3 text-[14.5px] text-white/90">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/10">
                <p.icon className="size-4 text-brand-200" aria-hidden />
              </span>
              {p.t}
            </li>
          ))}
        </ul>

        {/* Decorative product preview */}
        <div className="mt-10 rotate-[-1.5deg] rounded-2xl bg-white p-4 text-ink shadow-[0_24px_48px_-16px_rgb(30_20_80/0.55)]" aria-hidden>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[13px] font-bold">Room schedule</p>
            <p className="text-[11.5px] text-muted">Tue, Dec 15</p>
          </div>
          <div className="space-y-1.5">
            {rows.map((r) => (
              <div key={r.room} className="flex items-center gap-3">
                <span className="w-[104px] shrink-0 truncate text-[11.5px] font-semibold text-ink-2">{r.room}</span>
                <span className="relative h-6 flex-1 rounded bg-zinc-50">
                  {r.bars.map((b) => (
                    <span
                      key={b.t}
                      className={cx(
                        'absolute top-0.5 bottom-0.5 truncate rounded px-1.5 text-[10.5px] leading-5 font-semibold',
                        b.c ? cx('text-white', b.c) : 'border border-dashed border-amber-500 bg-amber-50 text-amber-900',
                      )}
                      style={{ left: `${b.l}%`, width: `${b.w}%` }}
                    >
                      {b.t}
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="text-[12.5px] text-white/75">Advanced Database Systems · Firebase Authentication &amp; Cloud Firestore</p>
    </aside>
  )
}

function PasswordField({
  label,
  value,
  onChange,
  error,
  autoComplete,
  hint,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  error?: string
  autoComplete: string
  hint?: string
}) {
  const [show, setShow] = useState(false)
  const id = `pw-${label.replace(/\s/g, '')}`
  return (
    <Field label={label} error={error} hint={hint} htmlFor={id} required>
      <div className="relative">
        <Input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          invalid={Boolean(error)}
          className="pr-11"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-ink"
        >
          {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
    </Field>
  )
}

function FormHeader({ title, sub }: { title: string; sub: React.ReactNode }) {
  return (
    <div className="mb-6">
      <div className="mb-8 flex items-center gap-2.5 lg:hidden">
        <BrandMark size={30} />
        <span className="text-[16px] font-bold tracking-tight">CEFMS</span>
      </div>
      <h2 className="text-[24px] font-bold">{title}</h2>
      <p className="mt-1 text-[14px] text-muted">{sub}</p>
    </div>
  )
}

function LoginForm() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errs = {
      email: !isEmail(email) && !isUsername(email) ? 'Enter your email or username.' : undefined,
      password: !password ? 'Enter your password.' : undefined,
    }
    setErrors(errs)
    setFormError('')
    if (errs.email || errs.password) return
    setBusy(true)
    try {
      await signIn(email, password)
      toast.success('Welcome back')
      navigate('/')
    } catch (err) {
      setFormError(errMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <FormHeader
        title="Sign in"
        sub={
          <>
            New here?{' '}
            <Link to="/register" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
              Create an account
            </Link>
          </>
        }
      />
      <div className="space-y-4">
        {formError && <ErrorNote>{formError}</ErrorNote>}
        <TextField label="Email or username" type="text" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} required />
        <PasswordField label="Password" value={password} onChange={setPassword} error={errors.password} autoComplete="current-password" />
        <div className="flex justify-end">
          <button
            type="button"
            className="cursor-pointer text-[14px] font-semibold text-brand-700 underline-offset-2 hover:underline"
            onClick={async () => {
              if (!isEmail(email)) {
                setErrors({ email: 'Enter your email first, then choose "Forgot password".' })
                return
              }
              try {
                await resetPassword(email)
                toast.success('Password reset email sent', { description: email })
              } catch (err) {
                toast.error(errMessage(err))
              }
            }}
          >
            Forgot password?
          </button>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Sign in
        </Button>
      </div>
    </form>
  )
}

function RegisterForm() {
  const navigate = useNavigate()
  const [v, setV] = useState({ displayName: '', email: '', studentId: '', department: '', yearLevel: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errs = {
      displayName: v.displayName.trim().length < 2 ? 'Enter your full name.' : undefined,
      email: !isEmail(v.email) && !isUsername(v.email) ? 'Enter an email, or a username of 3+ letters or numbers.' : undefined,
      password: v.password.length < 8 ? 'Use at least 8 characters.' : undefined,
      confirm: v.confirm !== v.password ? 'Passwords do not match.' : undefined,
    }
    setErrors(errs)
    setFormError('')
    if (Object.values(errs).some(Boolean)) return
    setBusy(true)
    try {
      const role = await registerAccount(v)
      toast.success('Account created', { description: `You are signed in as ${ROLE_LABEL[role]}.` })
      navigate('/')
    } catch (err) {
      setFormError(errMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <FormHeader
        title="Create your account"
        sub={
          <>
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
              Sign in
            </Link>
          </>
        }
      />
      <div className="space-y-4">
        {formError && <ErrorNote>{formError}</ErrorNote>}
        <TextField label="Full name" autoComplete="name" value={v.displayName} onChange={set('displayName')} error={errors.displayName} required />
        <TextField label="Email or username" type="text" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="username" hint="Use your school email, or a short username like admin." value={v.email} onChange={set('email')} error={errors.email} required />
        <ProgramField value={v.department} onChange={(d) => setV((s) => ({ ...s, department: d, yearLevel: fitYear(d, s.yearLevel) }))} />
        <YearLevelField value={v.yearLevel} program={v.department} onChange={(y) => setV((s) => ({ ...s, yearLevel: y }))} />
        <TextField label="Student / employee ID" value={v.studentId} onChange={set('studentId')} placeholder="2023-00123" inputMode="numeric" />
        <PasswordField label="Password" value={v.password} onChange={(x) => setV((s) => ({ ...s, password: x }))} error={errors.password} autoComplete="new-password" hint="At least 8 characters." />
        <PasswordField label="Confirm password" value={v.confirm} onChange={(x) => setV((s) => ({ ...s, confirm: x }))} error={errors.confirm} autoComplete="new-password" />
        <p className="text-[13.5px] text-muted">New accounts start as <strong className="text-ink-2">Student</strong>. An administrator assigns Officer roles.</p>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Create account
        </Button>
      </div>
    </form>
  )
}
