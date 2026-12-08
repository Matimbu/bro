import { useMemo, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { CalendarDays, CheckCheck, Download, ScanLine, Undo2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { useMe } from '../auth/AuthProvider'
import { useEventAttendance, useEventRegistrations, useEvents, useOrganizations } from '../lib/queries'
import { clearAttendance, markAttendance, markMany } from '../services/attendance'
import { useConfirm } from '../components/confirm'
import { Avatar, Button, Card, EmptyState, ErrorNote, IconButton, Input, PageHeader, SearchInput, Segmented, Select, SkeletonRows, StatusBadge, cx } from '../components/ui'
import { errMessage, formatDate, fromTs, timeRange } from '../lib/format'
import type { AttendanceStatus, Registration } from '../lib/types'

type View = 'all' | 'unrecorded' | AttendanceStatus

export default function Attendance() {
  const { isAdmin, uid, profile } = useMe()
  const confirm = useConfirm()
  const events = useEvents(true)
  const orgs = useOrganizations()
  const myOrgIds = new Set(orgs.data.filter((o) => o.officerIds?.includes(uid)).map((o) => o.id))
  const eligible = events.data
    .filter((e) => (e.status === 'approved' || e.status === 'completed') && (isAdmin || myOrgIds.has(e.organizationId)))
    .sort((a, b) => b.date.localeCompare(a.date))
  const [params, setParams] = useSearchParams()
  const eventId = params.get('event') || eligible[0]?.id || ''
  const event = eligible.find((e) => e.id === eventId)
  const regs = useEventRegistrations(eventId)
  const att = useEventAttendance(eventId)
  const [view, setView] = useState<View>('all')
  const [q, setQ] = useState('')
  const [checkIn, setCheckIn] = useState('')
  const checkRef = useRef<HTMLInputElement>(null)
  const by = { uid, name: profile.displayName }

  const active = regs.data.filter((r) => r.status === 'registered')
  const attMap = useMemo(() => new Map(att.data.map((a) => [a.id, a])), [att.data])
  const counts = {
    present: att.data.filter((a) => a.status === 'present').length,
    late: att.data.filter((a) => a.status === 'late').length,
    absent: att.data.filter((a) => a.status === 'absent').length,
  }
  const unrecorded = active.filter((r) => !attMap.has(r.id))
  const rate = active.length ? Math.round(((counts.present + counts.late) / active.length) * 100) : 0

  const rows = active.filter((r) => {
    const a = attMap.get(r.id)
    const okView = view === 'all' || (view === 'unrecorded' ? !a : a?.status === view)
    const t = q.trim().toLowerCase()
    return okView && (!t || r.userName.toLowerCase().includes(t) || (r.studentId ?? '').toLowerCase().includes(t))
  })

  async function mark(r: Registration, status: AttendanceStatus) {
    if (!event) return
    try {
      await markAttendance(event, r, status, by)
    } catch (e) {
      toast.error(errMessage(e))
    }
  }

  async function quickCheckIn(e: FormEvent) {
    e.preventDefault()
    const t = checkIn.trim().toLowerCase()
    if (!t || !event) return
    const match = active.filter((r) => (r.studentId ?? '').toLowerCase() === t || r.userEmail.toLowerCase() === t)
    const fuzzy = match.length ? match : active.filter((r) => r.userName.toLowerCase().includes(t))
    if (fuzzy.length !== 1) {
      toast.error(fuzzy.length ? `${fuzzy.length} participants match — be more specific.` : 'No registered participant matches that ID, email or name.')
      return
    }
    await mark(fuzzy[0], 'present')
    toast.success(`${fuzzy[0].userName} checked in`)
    setCheckIn('')
    checkRef.current?.focus()
  }

  function exportCsv() {
    if (!event) return
    const head = ['Name', 'Student ID', 'Email', 'Attendance', 'Recorded at', 'Recorded by']
    const lines = active.map((r) => {
      const a = attMap.get(r.id)
      return [r.userName, r.studentId ?? '', r.userEmail, a?.status ?? 'not recorded', fromTs(a?.checkedInAt), a?.recordedByName ?? ''].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')
    })
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `${event.title.replace(/[^\w]+/g, '-')}-attendance.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Check in registered participants and keep a per-event attendance list."
        actions={event && <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!active.length}>Export CSV</Button>}
      />
      {eligible.length === 0 ? (
        <Card><EmptyState icon={CalendarDays} title="No approved events" body="Attendance opens for approved or completed events of your organizations." /></Card>
      ) : (
        <>
          <Card className="mb-5 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <Select aria-label="Event" value={eventId} onChange={(e) => setParams({ event: e.target.value })} className="lg:max-w-md">
                {eligible.map((e) => <option key={e.id} value={e.id}>{formatDate(e.date)} — {e.title}</option>)}
              </Select>
              {event && <p className="text-[14px] text-muted">{event.roomName} · {timeRange(event.startTime, event.endTime)} · <StatusBadge status={event.status} short /></p>}
            </div>
          </Card>

          <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_1.1fr]">
            <Card className="p-5">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[13.5px] font-semibold text-muted">Attendance rate</p>
                  <p className="tnum mt-1 text-[30px] leading-none font-bold">{rate}%</p>
                </div>
                <p className="tnum text-[14px] text-muted">{counts.present + counts.late} of {active.length} registered</p>
              </div>
              <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <span className="bg-emerald-600" style={{ width: `${active.length ? (counts.present / active.length) * 100 : 0}%` }} />
                <span className="bg-amber-500" style={{ width: `${active.length ? (counts.late / active.length) * 100 : 0}%` }} />
                <span className="bg-red-500" style={{ width: `${active.length ? (counts.absent / active.length) * 100 : 0}%` }} />
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px]">
                <li><span className="mr-1.5 inline-block size-2.5 rounded-sm bg-emerald-600" aria-hidden />Present <strong className="tnum">{counts.present}</strong></li>
                <li><span className="mr-1.5 inline-block size-2.5 rounded-sm bg-amber-500" aria-hidden />Late <strong className="tnum">{counts.late}</strong></li>
                <li><span className="mr-1.5 inline-block size-2.5 rounded-sm bg-red-500" aria-hidden />Absent <strong className="tnum">{counts.absent}</strong></li>
                <li><span className="mr-1.5 inline-block size-2.5 rounded-sm bg-slate-300" aria-hidden />Not recorded <strong className="tnum">{unrecorded.length}</strong></li>
              </ul>
            </Card>
            <Card className="p-5">
              <form onSubmit={quickCheckIn}>
                <label htmlFor="checkin" className="flex items-center gap-2 text-[15px] font-semibold">
                  <ScanLine className="size-[18px] text-brand-700" aria-hidden /> Quick check-in
                </label>
                <p className="mt-0.5 text-[13.5px] text-muted">Type a student ID, email or name and press Enter to mark them present.</p>
                <div className="mt-3 flex gap-2">
                  <Input id="checkin" ref={checkRef} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} placeholder="2023-00123" autoComplete="off" />
                  <Button type="submit">Check in</Button>
                </div>
              </form>
            </Card>
          </div>

          <Card>
            <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-center xl:justify-between">
              <Segmented<View>
                label="Filter"
                value={view}
                onChange={setView}
                options={[
                  { value: 'all', label: 'All', count: active.length },
                  { value: 'unrecorded', label: 'Not recorded', count: unrecorded.length },
                  { value: 'present', label: 'Present', count: counts.present },
                  { value: 'late', label: 'Late', count: counts.late },
                  { value: 'absent', label: 'Absent', count: counts.absent },
                ]}
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <SearchInput value={q} onChange={setQ} placeholder="Search name or ID" className="w-full sm:w-56" label="Search participants" />
                {unrecorded.length > 0 && (
                  <Button
                    variant="secondary"
                    icon={CheckCheck}
                    onClick={async () => {
                      const ok = await confirm({ title: `Mark ${unrecorded.length} unrecorded participant${unrecorded.length > 1 ? 's' : ''} absent?`, body: 'Use this after the event closes. You can still change individual records.', confirmLabel: 'Mark absent' })
                      if (ok === null || !event) return
                      try {
                        await markMany(event, unrecorded, 'absent', by)
                        toast.success('Remaining participants marked absent')
                      } catch (e) {
                        toast.error(errMessage(e))
                      }
                    }}
                  >
                    Close out
                  </Button>
                )}
              </div>
            </div>
            {(regs.error || att.error) && <div className="p-4"><ErrorNote>{regs.error || att.error}</ErrorNote></div>}
            {regs.loading ? (
              <SkeletonRows />
            ) : rows.length === 0 ? (
              <EmptyState icon={Users} title={active.length ? 'Nobody in this view' : 'No registered participants'} body={active.length ? 'Switch the filter to see others.' : 'Students need to register for this event first.'} />
            ) : (
              <ul className="divide-y divide-line">
                {rows.map((r) => {
                  const a = attMap.get(r.id)
                  return (
                    <li key={r.id} className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar name={r.userName} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{r.userName}</p>
                          <p className="truncate text-[13.5px] text-muted">
                            <span className="tnum">{r.studentId || 'No ID'}</span> · {r.userEmail}
                            {a && <> · {a.status} {fromTs(a.checkedInAt)} by {a.recordedByName}</>}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div role="group" aria-label={`Attendance for ${r.userName}`} className="inline-flex rounded-[12px] bg-zinc-900/[0.06] p-[3px]">
                          {(['present', 'late', 'absent'] as const).map((s) => {
                            const on = a?.status === s
                            const color = s === 'present' ? 'bg-emerald-700 text-white' : s === 'late' ? 'bg-amber-500 text-amber-950' : 'bg-red-700 text-white'
                            return (
                              <button
                                key={s}
                                type="button"
                                aria-pressed={on}
                                onClick={() => mark(r, s)}
                                className={cx('h-8 cursor-pointer rounded-[9px] px-3 text-[13.5px] font-semibold capitalize transition-colors duration-150 pointer-coarse:h-11 pointer-coarse:px-3.5', on ? color : 'text-ink-2 hover:bg-white')}
                              >
                                {s}
                              </button>
                            )
                          })}
                        </div>
                        <IconButton icon={Undo2} label={`Clear attendance for ${r.userName}`} disabled={!a} onClick={() => a && clearAttendance(a.id).catch((e) => toast.error(errMessage(e)))} />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  )
}
