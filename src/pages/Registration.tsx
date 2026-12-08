import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CalendarDays, CheckCircle2, Clock, Download, MapPin, Ticket, Users, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useMe } from '../auth/AuthProvider'
import { useEventRegistrations, useEvents, useMyAttendance, useMyRegistrations, useOrganizations } from '../lib/queries'
import { cancelRegistration, registerForEvent } from '../services/registrations'
import { useConfirm } from '../components/confirm'
import { Badge, Button, Card, EmptyState, ErrorNote, PageHeader, SearchInput, Segmented, Select, SkeletonRows, StatusBadge, Table, Td, Th, cx } from '../components/ui'
import { errMessage, formatDate, fromTs, relativeDay, timeRange, weekday } from '../lib/format'
import { todayISO } from '../lib/validation'
import type { CampusEvent, Registration as Reg } from '../lib/types'

export default function Registration() {
  const { isStaff } = useMe()
  return isStaff ? <ParticipantsView /> : <StudentView />
}

// ---------- Student ----------

function StudentView() {
  const { uid, profile } = useMe()
  const confirm = useConfirm()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'mine' ? 'mine' : 'browse'
  const highlight = params.get('event')
  const events = useEvents(false)
  const regs = useMyRegistrations(uid)
  const att = useMyAttendance(uid)
  const orgs = useOrganizations()
  const [q, setQ] = useState('')
  const [org, setOrg] = useState('')
  const [busy, setBusy] = useState('')
  const today = todayISO()

  const regByEvent = useMemo(() => new Map(regs.data.map((r) => [r.eventId, r])), [regs.data])
  const attByEvent = useMemo(() => new Map(att.data.map((a) => [a.eventId, a])), [att.data])
  const open = events.data.filter((e) => e.status === 'approved' && e.date >= today)
  const browse = open.filter((e) => (!org || e.organizationId === org) && (!q || e.titleLower.includes(q.toLowerCase()) || e.organizationName.toLowerCase().includes(q.toLowerCase())))
  const mine = regs.data.slice().sort((a, b) => b.eventDate.localeCompare(a.eventDate))

  async function register(e: CampusEvent) {
    setBusy(e.id)
    try {
      await registerForEvent(e, profile)
      toast.success(`You're registered for ${e.title}`, { description: `${weekday(e.date)}, ${formatDate(e.date)} · ${e.roomName}` })
    } catch (err) {
      toast.error(errMessage(err))
    } finally {
      setBusy('')
    }
  }

  async function cancel(r: Reg) {
    const ok = await confirm({ title: `Cancel your registration for ${r.eventTitle}?`, body: 'You can register again while the event is open.', confirmLabel: 'Cancel registration', tone: 'danger' })
    if (ok === null) return
    try {
      await cancelRegistration(r.id)
      toast.success('Registration cancelled')
    } catch (err) {
      toast.error(errMessage(err))
    }
  }

  return (
    <>
      <PageHeader title={tab === 'browse' ? 'Browse events' : 'My registrations'} description="Approved campus events open for registration." />
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Segmented
          label="View"
          value={tab}
          onChange={(t) => setParams(t === 'mine' ? { tab: 'mine' } : {})}
          options={[
            { value: 'browse', label: 'Open events', count: open.length },
            { value: 'mine', label: 'My registrations', count: regs.data.filter((r) => r.status === 'registered').length },
          ]}
        />
        {tab === 'browse' && (
          <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 md:flex">
            <SearchInput value={q} onChange={setQ} placeholder="Search events" className="w-full md:w-56" label="Search events" />
            <Select aria-label="Organization" value={org} onChange={(e) => setOrg(e.target.value)} className="w-full md:w-56">
              <option value="">All organizations</option>
              {orgs.data.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.acronym})</option>)}
            </Select>
          </div>
        )}
      </div>
      {(events.error || regs.error) && <ErrorNote>{events.error || regs.error}</ErrorNote>}

      {tab === 'browse' ? (
        events.loading ? (
          <Card><SkeletonRows /></Card>
        ) : browse.length === 0 ? (
          <Card><EmptyState icon={CalendarDays} title="No open events" body={open.length ? 'Nothing matches your search.' : 'New events appear here as soon as they are approved.'} /></Card>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {browse.map((e) => {
              const reg = regByEvent.get(e.id)
              const registered = reg?.status === 'registered'
              return (
                <li key={e.id} className={cx('card flex flex-col overflow-hidden', highlight === e.id && 'ring-2 ring-brand-500')}>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="grid w-12 shrink-0 place-items-center rounded-lg border border-line py-1.5 leading-none">
                        <span className="text-[10.5px] font-semibold tracking-wide text-brand-700 uppercase">{formatDate(e.date, { month: 'short' })}</span>
                        <span className="tnum mt-0.5 text-[19px] font-bold">{Number(e.date.slice(8))}</span>
                      </div>
                      {registered ? (
                        <Badge tone="success"><CheckCircle2 className="size-3.5" aria-hidden /> Registered</Badge>
                      ) : (
                        <span className="text-[12.5px] font-medium text-muted">{relativeDay(e.date, today)}</span>
                      )}
                    </div>
                    <p className="mt-4 text-[12.5px] font-semibold text-muted">{e.organizationName}</p>
                    <h3 className="mt-0.5 text-[16px] leading-snug font-bold">{e.title}</h3>
                    {e.description && <p className="mt-1.5 line-clamp-2 text-[13.5px] text-ink-2">{e.description}</p>}
                    <ul className="mt-4 space-y-1 text-[13px] text-ink-2">
                      <li className="flex items-center gap-2"><Clock className="size-[15px] text-zinc-400" aria-hidden /><span className="tnum">{weekday(e.date)} · {timeRange(e.startTime, e.endTime)}</span></li>
                      <li className="flex items-center gap-2"><MapPin className="size-[15px] text-zinc-400" aria-hidden />{e.roomName}</li>
                      <li className="flex items-center gap-2"><Users className="size-[15px] text-zinc-400" aria-hidden />For about {e.expectedParticipants} people</li>
                    </ul>
                    <div className="mt-auto pt-5">
                      {registered ? (
                        <Button variant="secondary" className="w-full" icon={XCircle} onClick={() => cancel(reg!)}>Cancel registration</Button>
                      ) : (
                        <Button className="w-full" icon={Ticket} loading={busy === e.id} onClick={() => register(e)}>
                          {reg ? 'Register again' : 'Register'}
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )
      ) : (
        <Card>
          {regs.loading ? (
            <SkeletonRows />
          ) : mine.length === 0 ? (
            <EmptyState icon={Ticket} title="No registrations yet" body="Register for an open event and it will show up here." action={<Button onClick={() => setParams({})}>Browse events</Button>} />
          ) : (
            <Table label="My registrations">
              <thead>
                <tr>
                  <Th>Event</Th>
                  <Th>Date</Th>
                  <Th>Registration</Th>
                  <Th>Attendance</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {mine.map((r) => {
                  const a = attByEvent.get(r.eventId)
                  const ev = events.data.find((e) => e.id === r.eventId)
                  const canCancel = r.status === 'registered' && ev?.status === 'approved' && r.eventDate >= today
                  return (
                    <tr key={r.id}>
                      <Td><p className="font-semibold">{r.eventTitle}</p>{ev && <p className="text-[13.5px] text-muted">{ev.roomName} · {timeRange(ev.startTime, ev.endTime)}</p>}</Td>
                      <Td className="whitespace-nowrap">{formatDate(r.eventDate)}</Td>
                      <Td><StatusBadge status={r.status} /></Td>
                      <Td>{a ? <StatusBadge status={a.status} /> : <span className="text-muted">Not recorded</span>}</Td>
                      <Td className="text-right">{canCancel && <Button size="sm" variant="danger" onClick={() => cancel(r)}>Cancel</Button>}</Td>
                    </tr>
                  )
                })}
              </tbody>
            </Table>
          )}
        </Card>
      )}
    </>
  )
}

// ---------- Staff: registered participants per event ----------

function ParticipantsView() {
  const { isAdmin, uid } = useMe()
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
  const [filter, setFilter] = useState<'registered' | 'cancelled' | 'all'>('registered')
  const [q, setQ] = useState('')
  const rows = regs.data.filter((r) => (filter === 'all' || r.status === filter) && (!q || r.userName.toLowerCase().includes(q.toLowerCase()) || (r.studentId ?? '').includes(q)))

  function exportCsv() {
    if (!event) return
    const head = ['Name', 'Student ID', 'Email', 'Status', 'Registered at']
    const lines = regs.data.map((r) => [r.userName, r.studentId ?? '', r.userEmail, r.status, fromTs(r.registeredAt)].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(','))
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${event.title.replace(/[^\w]+/g, '-')}-registrations.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <PageHeader
        title="Registered participants"
        description="Who signed up for each approved event. Students register from their own account."
        actions={event && <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!regs.data.length}>Export CSV</Button>}
      />
      {eligible.length === 0 ? (
        <Card><EmptyState icon={CalendarDays} title="No approved events yet" body="Participants appear here once an event is approved and students register." /></Card>
      ) : (
        <>
          <Card className="mb-5 p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <Select aria-label="Event" value={eventId} onChange={(e) => setParams({ event: e.target.value })} className="md:max-w-md">
                {eligible.map((e) => <option key={e.id} value={e.id}>{formatDate(e.date)} — {e.title}</option>)}
              </Select>
              {event && (
                <p className="text-[14px] text-muted md:ml-2">
                  {event.organizationName} · {event.roomName} · <StatusBadge status={event.status} short />
                </p>
              )}
            </div>
          </Card>
          <div className="mb-5 grid grid-cols-3 gap-4">
            <MiniStat label="Registered" value={regs.data.filter((r) => r.status === 'registered').length} />
            <MiniStat label="Expected" value={event?.expectedParticipants ?? 0} />
            <MiniStat label="Cancelled" value={regs.data.filter((r) => r.status === 'cancelled').length} />
          </div>
          <Card>
            <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center md:justify-between">
              <Segmented
                label="Registration status"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'registered', label: 'Registered' },
                  { value: 'cancelled', label: 'Cancelled' },
                  { value: 'all', label: 'All' },
                ]}
              />
              <SearchInput value={q} onChange={setQ} placeholder="Search name or ID" className="md:w-64" label="Search participants" />
            </div>
            {regs.error && <div className="p-4"><ErrorNote>{regs.error}</ErrorNote></div>}
            {regs.loading ? (
              <SkeletonRows />
            ) : rows.length === 0 ? (
              <EmptyState icon={Users} title="No participants" body="When students register, they appear here in real time." />
            ) : (
              <Table label="Participants">
                <thead>
                  <tr>
                    <Th>#</Th>
                    <Th>Name</Th>
                    <Th>Student ID</Th>
                    <Th>Email</Th>
                    <Th>Registered</Th>
                    <Th>Status</Th>
                    {isAdmin && <Th className="text-right">Action</Th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id}>
                      <Td className="tnum text-muted">{i + 1}</Td>
                      <Td className="font-semibold">{r.userName}</Td>
                      <Td className="tnum">{r.studentId || '—'}</Td>
                      <Td className="text-muted">{r.userEmail}</Td>
                      <Td className="text-[13.5px] whitespace-nowrap text-muted">{fromTs(r.registeredAt)}</Td>
                      <Td><StatusBadge status={r.status} /></Td>
                      {isAdmin && (
                        <Td className="text-right">
                          {r.status === 'registered' && (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={async () => {
                                const ok = await confirm({ title: `Cancel ${r.userName}'s registration?`, confirmLabel: 'Cancel registration', tone: 'danger' })
                                if (ok === null) return
                                try {
                                  await cancelRegistration(r.id)
                                  toast.success('Registration cancelled')
                                } catch (e) {
                                  toast.error(errMessage(e))
                                }
                              }}
                            >
                              Cancel
                            </Button>
                          )}
                        </Td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </>
      )}
    </>
  )
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="card px-5 py-4">
      <p className="text-[13px] font-semibold text-muted">{label}</p>
      <p className="tnum mt-1 text-[24px] leading-tight font-bold">{value}</p>
    </div>
  )
}
