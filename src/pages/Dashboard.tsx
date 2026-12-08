import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  ArrowUpRight,
  Building2,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Hourglass,
  Inbox,
  Plus,
  Ticket,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { TONES, type ToneName } from '../lib/modules'
import { toast } from 'sonner'
import { useMe, ROLE_LABEL } from '../auth/AuthProvider'
import { useActiveRegistrationTotal, useRegistrationCounts, useEvents, useMyAttendance, useMyRegistrations, useOrganizations, useReservations, useRooms, useUsers } from '../lib/queries'
import { Badge, Button, Card, EmptyState, StatusBadge, cx } from '../components/ui'
import { errMessage, formatDate, relativeDay, timeRange, weekday } from '../lib/format'
import { todayISO } from '../lib/validation'
import { seedRoomsIfEmpty } from '../services/seed'
import type { CampusEvent, EventStatus, Reservation, Room } from '../lib/types'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

/** The current Monday–Sunday as ISO dates. */
function thisWeek() {
  const d = new Date()
  const monday = new Date(d)
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday)
    x.setDate(monday.getDate() + i)
    return todayISO(x)
  })
}

/** Live week-at-a-glance: each day lists its events (white = approved, amber = pending). */
function WeekStrip({ events }: { events: CampusEvent[] }) {
  const days = thisWeek()
  const today = todayISO()
  const count = events.filter((e) => days.includes(e.date) && (e.status === 'approved' || e.status === 'pending')).length
  return (
    <div>
      <p className="mb-2 flex items-center justify-between text-[12.5px] font-semibold text-brand-100">
        This week
        <span className="font-medium text-brand-200">{count ? `${count} event${count === 1 ? '' : 's'}` : 'No events yet'}</span>
      </p>
    <div className="grid grid-cols-7 gap-1.5" aria-label="Events this week">
      {days.map((d) => {
        const list = events.filter((e) => e.date === d && (e.status === 'approved' || e.status === 'pending'))
        const isToday = d === today
        return (
          <div key={d} className={cx('min-h-[92px] rounded-xl p-2', isToday ? 'bg-white text-ink' : 'bg-white/[0.07] text-white')}>
            <p className={cx('text-[11px] font-semibold uppercase tracking-wide', isToday ? 'text-brand-700' : 'text-brand-100')}>{weekday(d)}</p>
            <p className="tnum text-[17px] leading-tight font-bold">{Number(d.slice(8))}</p>
            <ul className="mt-1.5 space-y-1">
              {list.slice(0, 2).map((e) => (
                <li
                  key={e.id}
                  title={`${e.title} · ${timeRange(e.startTime, e.endTime)} (${e.status})`}
                  className={cx(
                    'truncate rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold',
                    e.status === 'approved' ? (isToday ? 'bg-brand-700 text-white' : 'bg-white text-brand-800') : 'bg-amber-300 text-amber-950',
                  )}
                >
                  {e.title}
                </li>
              ))}
              {list.length > 2 && <li className={cx('text-[10.5px] font-semibold', isToday ? 'text-muted' : 'text-brand-100')}>+{list.length - 2} more</li>}
            </ul>
          </div>
        )
      })}
    </div>
    </div>
  )
}

/** Welcome banner: greeting and actions on the left, this week's events on the right. */
function Hero({ name, sub, chips, actions, events }: { name: string; sub: string; chips?: string[]; actions?: ReactNode; events: CampusEvent[] }) {
  return (
    <header className="mb-5 grid gap-6 overflow-hidden rounded-[24px] bg-brand-800 px-6 py-6 text-white shadow-[0_12px_32px_-16px_rgb(17_86_80/0.6)] sm:px-7 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-center">
      <div>
        <p className="text-[13px] font-medium text-brand-100">{sub}</p>
        <h1 className="mt-1 text-[28px] leading-tight font-bold tracking-tight text-white">
          {greeting()}, {name.split(' ')[0]}
        </h1>
        {chips && chips.length > 0 && (
          <ul className="mt-3 space-y-1">
            {chips.map((c, i) => (
              <li key={c} className="flex items-center gap-2 text-[13.5px] text-brand-50">
                <span className={cx('size-2 rounded-full', i === 0 ? 'bg-amber-300' : 'bg-orange-400')} aria-hidden />
                {c}
              </li>
            ))}
          </ul>
        )}
        {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
      </div>
      <WeekStrip events={events} />
    </header>
  )
}

interface StatItem {
  label: string
  value: number | string
  sub?: string
  to?: string
  icon: LucideIcon
  tone: ToneName
}

/** One tile per number, each in its module's color. */
function StatStrip({ items }: { items: StatItem[] }) {
  return (
    <div className={cx('grid grid-cols-2 gap-3 sm:gap-4', items.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
      {items.map((s) => {
        const tone = TONES[s.tone]
        const inner = (
          <>
            <div className="relative flex items-start justify-between">
              <span className={cx('grid size-10 place-items-center rounded-[11px] shadow-[0_2px_6px_rgb(17_17_20/0.12)]', tone.solid)}>
                <s.icon className="size-5" aria-hidden />
              </span>
              {s.to && <ArrowUpRight className="size-4 text-zinc-400 transition-colors duration-150 group-hover:text-ink" aria-hidden />}
            </div>
            <p className="tnum relative mt-4 text-[28px] leading-none font-bold tracking-tight">{s.value}</p>
            <p className="relative mt-1.5 text-[13.5px] font-semibold text-ink-2">{s.label}</p>
            {s.sub && <p className="relative mt-0.5 truncate text-[12.5px] text-muted">{s.sub}</p>}
          </>
        )
        const cls = 'card group relative block overflow-hidden p-4 sm:p-5 transition-[box-shadow,transform] duration-200'
        return s.to ? (
          <Link key={s.label} to={s.to} className={cx(cls, 'hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-14px_rgb(17_40_38/0.35)] active:scale-[0.99]')}>
            {inner}
          </Link>
        ) : (
          <div key={s.label} className={cls}>
            {inner}
          </div>
        )
      })}
    </div>
  )
}

function Panel({ title, to, cta, children, className, right }: { title: string; to?: string; cta?: string; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <Card className={className}>
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <h2 className="text-[14.5px] font-bold">{title}</h2>
        {right}
        {to && (
          <Link to={to} className="-my-1 inline-flex items-center rounded-full px-2 py-1 text-[13px] font-semibold text-brand-700 hover:bg-brand-50 hover:text-brand-800 pointer-coarse:min-h-11">
            {cta ?? 'View all'}
          </Link>
        )}
      </div>
      {children}
    </Card>
  )
}

function DateChip({ iso }: { iso: string }) {
  const [, m, d] = iso.split('-')
  const month = new Date(2000, Number(m) - 1, 1).toLocaleString(undefined, { month: 'short' })
  return (
    <div className="grid w-11 shrink-0 place-items-center rounded-[10px] bg-zinc-900/[0.04] py-1 leading-none">
      <span className="text-[10.5px] font-semibold tracking-wide text-brand-700 uppercase">{month}</span>
      <span className="tnum mt-0.5 text-[17px] font-bold">{Number(d)}</span>
    </div>
  )
}

function EventRow({ e, right }: { e: CampusEvent; right?: ReactNode }) {
  return (
    <li className="flex items-center gap-3.5 px-4 py-3">
      <DateChip iso={e.date} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">{e.title}</p>
        <p className="truncate text-[12.5px] text-muted">
          {relativeDay(e.date, todayISO())} · {timeRange(e.startTime, e.endTime)} · {e.roomName}
        </p>
      </div>
      {right}
    </li>
  )
}

// ---------- Room timeline ----------

const DAY_START = 7
const DAY_END = 21
const toPct = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  const mins = Math.min(Math.max(h * 60 + m - DAY_START * 60, 0), (DAY_END - DAY_START) * 60)
  return (mins / ((DAY_END - DAY_START) * 60)) * 100
}

function RoomTimeline({ rooms, reservations }: { rooms: Room[]; reservations: Reservation[] }) {
  const [day, setDay] = useState(todayISO())
  const shift = (n: number) => {
    const d = new Date(day + 'T00:00:00')
    d.setDate(d.getDate() + n)
    setDay(todayISO(d))
  }
  const byRoom = useMemo(() => {
    const m = new Map<string, Reservation[]>()
    for (const r of reservations) if (r.date === day && (r.status === 'approved' || r.status === 'pending')) m.set(r.roomId, [...(m.get(r.roomId) ?? []), r])
    return m
  }, [reservations, day])
  const booked = [...byRoom.values()].flat().length
  const hours = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i)

  return (
    <Panel
      title="Room schedule"
      right={
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-3 text-[12px] text-muted sm:flex">
            <span className="flex items-center gap-1.5"><span className="h-2 w-3.5 rounded-sm bg-brand-600" aria-hidden />Approved</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-3.5 rounded-sm border border-dashed border-amber-500 bg-amber-100" aria-hidden />Pending</span>
          </span>
          <div className="flex items-center rounded-full bg-zinc-900/[0.06] p-[3px]">
            <button type="button" aria-label="Previous day" onClick={() => shift(-1)} className="grid size-8 cursor-pointer place-items-center rounded-full text-ink-2 hover:bg-white hover:text-ink pointer-coarse:size-11">
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button type="button" onClick={() => setDay(todayISO())} className="h-8 min-w-[92px] cursor-pointer rounded-full bg-white px-3 text-[12.5px] font-semibold shadow-[0_1px_3px_rgb(17_17_20/0.12)] pointer-coarse:h-11">
              {day === todayISO() ? 'Today' : `${weekday(day)} ${formatDate(day, { month: 'short', day: 'numeric' })}`}
            </button>
            <button type="button" aria-label="Next day" onClick={() => shift(1)} className="grid size-8 cursor-pointer place-items-center rounded-full text-ink-2 hover:bg-white hover:text-ink pointer-coarse:size-11">
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      }
    >
      {rooms.length === 0 ? (
        <EmptyState icon={DoorOpen} title="No rooms yet" body="Rooms you add will appear here with their bookings." />
      ) : (
        <div className="overflow-x-auto px-4 pt-3 pb-4">
          <div className="min-w-[640px]">
            <div className="relative ml-[140px] h-5 text-[11px] text-muted">
              {hours.map((h) => (
                <span key={h} className="tnum absolute -translate-x-1/2" style={{ left: `${((h - DAY_START) / (DAY_END - DAY_START)) * 100}%` }}>
                  {h === 12 ? '12p' : h > 12 ? `${h - 12}p` : `${h}a`}
                </span>
              ))}
            </div>
            <ul className="space-y-1">
              {rooms.map((room) => (
                <li key={room.id} className="flex items-center">
                  <div className="w-[140px] shrink-0 pr-3">
                    <p className="truncate text-[13px] font-semibold">{room.name}</p>
                    <p className="truncate text-[11.5px] text-muted">{room.status === 'available' ? `${room.capacity} seats` : room.status === 'maintenance' ? 'Maintenance' : 'Unavailable'}</p>
                  </div>
                  <div className={cx('relative h-8 flex-1 rounded-md', room.status === 'available' ? 'bg-zinc-50' : 'hatch')}>
                    {hours.slice(1, -1).map((h) => (
                      <span key={h} className="absolute top-0 bottom-0 w-px bg-white" style={{ left: `${((h - DAY_START) / (DAY_END - DAY_START)) * 100}%` }} aria-hidden />
                    ))}
                    {(byRoom.get(room.id) ?? []).map((r) => {
                      const left = toPct(r.startTime)
                      const width = Math.max(toPct(r.endTime) - left, 1.5)
                      return (
                        <div
                          key={r.id}
                          title={`${r.eventTitle || r.purpose} · ${r.organizationName} · ${timeRange(r.startTime, r.endTime)} (${r.status})`}
                          className={cx(
                            'absolute top-1 bottom-1 overflow-hidden rounded px-1.5 text-[11.5px] leading-6 font-semibold whitespace-nowrap',
                            r.status === 'approved' ? 'bg-brand-600 text-white' : 'border border-dashed border-amber-500 bg-amber-50 text-amber-900',
                          )}
                          style={{ left: `${left}%`, width: `${width}%` }}
                        >
                          {r.eventTitle || r.organizationName}
                        </div>
                      )
                    })}
                  </div>
                </li>
              ))}
            </ul>
            {booked === 0 && <p className="mt-3 ml-[140px] text-[12.5px] text-muted">No bookings on this day — use the arrows to browse other days.</p>}
          </div>
        </div>
      )}
    </Panel>
  )
}

// ---------- Status bar list ----------

const STATUS_ORDER: EventStatus[] = ['pending', 'approved', 'draft', 'completed', 'rejected', 'cancelled']
const STATUS_COLOR: Record<EventStatus, string> = {
  draft: 'bg-zinc-400',
  pending: 'bg-amber-500',
  approved: 'bg-emerald-500',
  completed: 'bg-sky-500',
  rejected: 'bg-red-500',
  cancelled: 'bg-zinc-300',
}

function StatusBreakdown({ events }: { events: CampusEvent[] }) {
  const counts = STATUS_ORDER.map((s) => ({ s, n: events.filter((e) => e.status === s).length }))
  const max = Math.max(1, ...counts.map((c) => c.n))
  return (
    <Panel title="Events by status" to="/events" cta="Manage">
      <ul className="space-y-2.5 px-4 py-4">
        {counts.map((c) => (
          <li key={c.s} className="grid grid-cols-[88px_1fr_28px] items-center gap-3 text-[13px]">
            <span className="capitalize text-ink-2">{c.s}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
              <span className={cx('block h-full rounded-full', STATUS_COLOR[c.s])} style={{ width: `${(c.n / max) * 100}%` }} />
            </span>
            <span className={cx('tnum text-right font-semibold', c.n === 0 && 'text-muted')}>{c.n}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

// ---------- Staff dashboard ----------

function StaffDashboard() {
  const { profile, isAdmin, uid } = useMe()
  const navigate = useNavigate()
  const today = todayISO()
  const events = useEvents(true)
  const reservations = useReservations(true)
  const rooms = useRooms()
  const orgs = useOrganizations()
  const users = useUsers(isAdmin)
  const totalRegs = useActiveRegistrationTotal(true)
  const [seeding, setSeeding] = useState(false)

  const myOrgIds = useMemo(() => new Set(orgs.data.filter((o) => o.officerIds?.includes(uid)).map((o) => o.id)), [orgs.data, uid])
  const scopedEvents = isAdmin ? events.data : events.data.filter((e) => myOrgIds.has(e.organizationId))
  const scopedRes = isAdmin ? reservations.data : reservations.data.filter((r) => myOrgIds.has(r.organizationId))

  const pendingEvents = scopedEvents.filter((e) => e.status === 'pending')
  const pendingRes = scopedRes.filter((r) => r.status === 'pending')
  const waiting = pendingEvents.length + pendingRes.length
  const upcoming = scopedEvents.filter((e) => e.status === 'approved' && e.date >= today).slice(0, 6)
  const counts = useRegistrationCounts(upcoming.map((e) => e.id))
  const regCount = (id: string) => counts[id] ?? 0

  const upcomingCount = scopedEvents.filter((e) => e.status === 'approved' && e.date >= today).length
  const stats: StatItem[] = [
    isAdmin
      ? { label: 'Users', value: users.data.length, sub: `${users.data.filter((u) => u.role === 'officer').length} officers · ${users.data.filter((u) => u.role === 'student').length} students`, to: '/users', icon: Users, tone: 'slate' }
      : { label: 'My organizations', value: myOrgIds.size, sub: 'Where you are an officer', to: '/organizations', icon: Building2, tone: 'blue' },
    { label: 'Awaiting approval', value: waiting, sub: `${pendingEvents.length} events · ${pendingRes.length} room requests`, to: pendingRes.length ? '/reservations' : '/events', icon: Hourglass, tone: 'amber' },
    { label: 'Upcoming events', value: upcomingCount, sub: totalRegs === null ? 'Counting registrations…' : `${totalRegs} active registration${totalRegs === 1 ? '' : 's'}`, to: '/registration', icon: CalendarCheck2, tone: 'orange' },
    { label: 'Rooms available', value: `${rooms.data.filter((r) => r.status === 'available').length}/${rooms.data.length}`, sub: `${orgs.data.length} organizations on record`, to: '/rooms', icon: DoorOpen, tone: 'emerald' },
  ]

  return (
    <>
      <Hero
        events={scopedEvents}
        name={profile.displayName}
        sub={`${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · ${ROLE_LABEL[profile.role]}`}
        chips={[
          waiting ? `${waiting} waiting for ${isAdmin ? 'your review' : 'approval'}` : 'Nothing waiting for review',
          `${upcomingCount} upcoming event${upcomingCount === 1 ? '' : 's'}`,
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/events?new=1')}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-4 pointer-coarse:h-11 text-[14px] font-semibold text-brand-700 shadow-sm transition-colors duration-150 hover:bg-brand-50"
            >
              <Plus className="size-4" aria-hidden /> New event
            </button>
            <button
              type="button"
              onClick={() => navigate('/reservations')}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white/15 px-4 pointer-coarse:h-11 text-[14px] font-semibold text-white ring-1 ring-white/30 backdrop-blur-sm transition-colors duration-150 hover:bg-white/25"
            >
              <CalendarCheck2 className="size-4" aria-hidden /> Reservations
            </button>
          </>
        }
      />

      {isAdmin && !rooms.loading && rooms.data.length === 0 && (
        <Card className="mb-5 flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><DoorOpen className="size-[18px]" aria-hidden /></span>
          <div className="flex-1">
            <p className="text-[14px] font-semibold">Add campus rooms to get started</p>
            <p className="text-[13px] text-muted">Load six sample rooms (auditorium, AVR, labs, court) into Firestore, or add your own on the Rooms page.</p>
          </div>
          <Button
            variant="secondary"
            loading={seeding}
            onClick={async () => {
              setSeeding(true)
              try {
                const n = await seedRoomsIfEmpty()
                toast.success(`Added ${n} rooms`)
              } catch (e) {
                toast.error(errMessage(e))
              } finally {
                setSeeding(false)
              }
            }}
          >
            Load sample rooms
          </Button>
        </Card>
      )}

      <StatStrip items={stats} />

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title={isAdmin ? 'Needs your review' : 'Awaiting approval'} to={waiting ? (pendingRes.length ? '/reservations' : '/events') : undefined}>
          {waiting === 0 ? (
            <EmptyState icon={Inbox} title="All caught up" body={isAdmin ? 'New event proposals and room requests land here.' : 'Events and room requests you submit land here.'} />
          ) : (
            <ul className="divide-y divide-line">
              {pendingRes.slice(0, 4).map((r) => (
                <li key={r.id} className="flex items-center gap-3.5 px-4 py-3">
                  <DateChip iso={r.date} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{r.roomName} · {r.eventTitle || r.purpose}</p>
                    <p className="truncate text-[12.5px] text-muted">{r.organizationName} · {timeRange(r.startTime, r.endTime)}</p>
                  </div>
                  <Badge tone="warning">Room request</Badge>
                </li>
              ))}
              {pendingEvents.slice(0, 4).map((e) => (
                <EventRow key={e.id} e={e} right={<Badge tone="brand">Event</Badge>} />
              ))}
            </ul>
          )}
        </Panel>
        <StatusBreakdown events={scopedEvents} />
      </div>

      <div className="mt-5">
        <RoomTimeline rooms={rooms.data} reservations={reservations.data} />
      </div>

      <Panel title="Upcoming approved events" to="/registration" cta="Participants" className="mt-5">
        {upcoming.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No upcoming events" body="Approved events appear here with live registration counts." />
        ) : (
          <ul className="divide-y divide-line">
            {upcoming.map((e) => (
              <EventRow
                key={e.id}
                e={e}
                right={
                  <span className="tnum hidden shrink-0 text-right text-[13px] sm:block">
                    <span className="font-semibold">{regCount(e.id)}</span>
                    <span className="text-muted"> / {e.expectedParticipants}</span>
                  </span>
                }
              />
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}

// ---------- Student dashboard ----------

function StudentDashboard() {
  const { profile, uid } = useMe()
  const today = todayISO()
  const events = useEvents(false)
  const regs = useMyRegistrations(uid)
  const att = useMyAttendance(uid)

  const active = regs.data.filter((r) => r.status === 'registered')
  const registeredIds = new Set(active.map((r) => r.eventId))
  const upcomingMine = events.data.filter((e) => registeredIds.has(e.id) && e.date >= today && e.status === 'approved')
  const openEvents = events.data.filter((e) => e.status === 'approved' && e.date >= today)
  const open = openEvents.filter((e) => !registeredIds.has(e.id)).slice(0, 5)
  const attended = att.data.filter((a) => a.status !== 'absent').length

  return (
    <>
      <Hero
        events={events.data}
        name={profile.displayName}
        sub={`${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · Student`}
        chips={[upcomingMine.length ? `${upcomingMine.length} upcoming event${upcomingMine.length === 1 ? '' : 's'}` : 'No upcoming events yet', `${openEvents.length} open for registration`]}
        actions={
          <Link
            to="/registration"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 pointer-coarse:h-11 text-[14px] font-semibold text-brand-700 shadow-sm transition-colors duration-150 hover:bg-brand-50"
          >
            <Ticket className="size-4" aria-hidden /> Browse events
          </Link>
        }
      />
      <StatStrip
        items={[
          { label: 'My registrations', value: active.length, sub: `${upcomingMine.length} upcoming`, to: '/registration?tab=mine', icon: Ticket, tone: 'rose' },
          { label: 'Events attended', value: attended, sub: 'Recorded by organizers', icon: CheckCircle2, tone: 'sky' },
          { label: 'Open for registration', value: openEvents.length, sub: 'Approved upcoming events', to: '/registration', icon: CalendarDays, tone: 'orange' },
        ]}
      />
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel title="My upcoming events" to="/registration?tab=mine">
          {upcomingMine.length === 0 ? (
            <EmptyState icon={Ticket} title="No upcoming registrations" body="Events you register for show up here." />
          ) : (
            <ul className="divide-y divide-line">
              {upcomingMine.map((e) => (
                <EventRow key={e.id} e={e} right={<StatusBadge status="registered" />} />
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Happening soon" to="/registration" cta="Browse all">
          {open.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No open events right now" body="Check back after organizations publish new events." />
          ) : (
            <ul className="divide-y divide-line">
              {open.map((e) => (
                <EventRow
                  key={e.id}
                  e={e}
                  right={
                    <Link to={`/registration?event=${e.id}`} className="shrink-0 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-brand-700 hover:bg-brand-50">
                      Register
                    </Link>
                  }
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}

export default function Dashboard() {
  const { isStaff } = useMe()
  return isStaff ? <StaffDashboard /> : <StudentDashboard />
}
