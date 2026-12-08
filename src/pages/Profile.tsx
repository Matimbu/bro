import { useState, type FormEvent } from 'react'
import { KeyRound, LogOut, Save } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useMe, ROLE_LABEL } from '../auth/AuthProvider'
import { changePassword, signOut, updateMyProfile } from '../services/users'
import { Avatar, Badge, Button, Card, PageHeader, StatusBadge, TextField } from '../components/ui'
import { errMessage, fromTs } from '../lib/format'
import { ProgramField, YearLevelField, fitYear } from '../components/CampusFields'

export default function Profile() {
  const { profile } = useMe()
  const navigate = useNavigate()
  const [v, setV] = useState({
    displayName: profile.displayName,
    studentId: profile.studentId ?? '',
    department: profile.department ?? '',
    yearLevel: profile.yearLevel ?? '',
    phone: profile.phone ?? '',
  })
  const [err, setErr] = useState<Record<string, string | undefined>>({})
  const [busy, setBusy] = useState(false)
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwErr, setPwErr] = useState<Record<string, string | undefined>>({})
  const [pwBusy, setPwBusy] = useState(false)
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }))

  async function save(e: FormEvent) {
    e.preventDefault()
    const errs = {
      displayName: v.displayName.trim().length < 2 ? 'Enter your full name.' : undefined,
      phone: v.phone && !/^[+\d][\d\s-]{6,}$/.test(v.phone) ? 'Enter a valid phone number.' : undefined,
    }
    setErr(errs)
    if (Object.values(errs).some(Boolean)) return
    setBusy(true)
    try {
      await updateMyProfile(profile.uid, { ...v, displayName: v.displayName.trim() })
      toast.success('Profile updated')
    } catch (e) {
      toast.error(errMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function savePw(e: FormEvent) {
    e.preventDefault()
    const errs = {
      current: !pw.current ? 'Enter your current password.' : undefined,
      next: pw.next.length < 8 ? 'Use at least 8 characters.' : undefined,
      confirm: pw.confirm !== pw.next ? 'Passwords do not match.' : undefined,
    }
    setPwErr(errs)
    if (Object.values(errs).some(Boolean)) return
    setPwBusy(true)
    try {
      await changePassword(pw.current, pw.next)
      setPw({ current: '', next: '', confirm: '' })
      toast.success('Password changed')
    } catch (e) {
      toast.error(errMessage(e))
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="My profile" />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit p-6 text-center">
          <div className="flex justify-center"><Avatar name={profile.displayName} size={72} /></div>
          <h2 className="mt-3 text-[19px] font-semibold">{profile.displayName}</h2>
          <p className="text-[14px] text-muted">{profile.email}</p>
          <div className="mt-3 flex justify-center gap-2">
            <Badge tone="brand">{ROLE_LABEL[profile.role]}</Badge>
            <StatusBadge status={profile.status} short />
          </div>
          <p className="mt-4 text-[13px] text-muted">Member since {fromTs(profile.createdAt)}</p>
          <p className="mt-1 text-[13px] text-muted">Only an administrator can change your role.</p>
          <Button
            variant="secondary"
            icon={LogOut}
            className="mt-5 w-full"
            onClick={async () => {
              await signOut()
              navigate('/login')
            }}
          >
            Sign out
          </Button>
        </Card>
        <div className="space-y-6">
          <Card>
            <form onSubmit={save} noValidate>
              <div className="border-b border-line px-6 py-4"><h2 className="text-[16px] font-semibold">Personal details</h2></div>
              <div className="grid gap-4 p-6 sm:grid-cols-2">
                <TextField label="Full name" value={v.displayName} onChange={set('displayName')} error={err.displayName} required className="sm:col-span-2" />
                <TextField label="Student / employee ID" value={v.studentId} onChange={set('studentId')} />
                <ProgramField className="sm:col-span-2" value={v.department} onChange={(d) => setV((s) => ({ ...s, department: d, yearLevel: fitYear(d, s.yearLevel) }))} />
                <YearLevelField className="sm:col-span-2" value={v.yearLevel} program={v.department} onChange={(y) => setV((s) => ({ ...s, yearLevel: y }))} />
                <TextField label="Phone" type="tel" value={v.phone} onChange={set('phone')} error={err.phone} placeholder="0917 123 4567" />
              </div>
              <div className="flex justify-end border-t border-line bg-slate-50/60 px-6 py-3.5">
                <Button type="submit" icon={Save} loading={busy}>Save profile</Button>
              </div>
            </form>
          </Card>
          <Card>
            <form onSubmit={savePw} noValidate>
              <div className="border-b border-line px-6 py-4"><h2 className="text-[16px] font-semibold">Change password</h2></div>
              <div className="grid gap-4 p-6 sm:grid-cols-3">
                <TextField label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw((s) => ({ ...s, current: e.target.value }))} error={pwErr.current} />
                <TextField label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw((s) => ({ ...s, next: e.target.value }))} error={pwErr.next} />
                <TextField label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw((s) => ({ ...s, confirm: e.target.value }))} error={pwErr.confirm} />
              </div>
              <div className="flex justify-end border-t border-line bg-slate-50/60 px-6 py-3.5">
                <Button type="submit" variant="secondary" icon={KeyRound} loading={pwBusy}>Update password</Button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </>
  )
}
