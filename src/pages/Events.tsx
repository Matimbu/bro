import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { collection, orderBy, query, where } from 'firebase/firestore'
import {
  AlertTriangle,
  Ban,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Clock,
  DoorOpen,
  MapPin,
  Pencil,
  Plus,
  Send,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { useMe } from '../auth/AuthProvider'
import { fdb } from '../lib/firebase'
import { useDebounced, useLiveQuery } from '../lib/hooks'
import { useRegistrationCounts, useEvents, useOrganizations, useReservations, useRooms } from '../lib/queries'
import {
  approveEvent,
  cancelEvent,
  completeEvent,
  createEvent,
  deleteEvent,
  rejectEvent,
  submitEvent,
  updateEvent,
  validateEvent,
  type EventInput,
} from '../services/events'
import { findConflicts } from '../services/reservations'
import { useConfirm } from '../components/confirm'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  IconButton,
  InfoNote,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Segmented,
  Select,
  SkeletonRows,
  StatusBadge,
  Textarea,
  TextField,
} from '../components/ui'
import { errMessage, formatDate, fromTs, relativeDay, timeRange, weekday } from '../lib/format'
import { todayISO } from '../lib/validation'
import type { CampusEvent, EventStatus, Reservation } from '../lib/types'

type StatusFilter = 'all' | EventStatus

export default function Events() {
  const { isAdmin, uid, profile } = useMe()
  const confirm = useConfirm()
  const [params, setParams] = useSearchParams()
  const orgs = useOrganizations()
  const reservations = useReservations(true)
  // All events (for the status-tab counts); the list below is a separate, filtered
  // Firestore query so the page demonstrates server-side filtering.
  const allEvents = useEvents(true)

  const myOrgIds = useMemo(() => orgs.data.filter((o) => o.officerIds?.includes(uid)).map((o) => o.id), [orgs.data, uid])
  const [status, setStatus] = useState<StatusFilter>(isAdmin ? 'pending' : 'all')
  const [org, setOrg] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const [editing, setEditing] = useState<CampusEvent | 'new' | null>(params.get('new') ? 'new' : null)
  const [viewing, setViewing] = useState<CampusEvent | null>(null)

  useEffect(() => {
    if (params.get('new')) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Organization + status filters run server-side as Firestore queries.
  const scopeOrgIds = org ? [org] : isAdmin ? null : myOrgIds.slice(0, 30)
  // An officer with no organizations (or before they load) has nothing to query;
  // Firestore rejects an empty `in` list, so no query is built at all.
  const blocked = scopeOrgIds !== null && scopeOrgIds.length === 0
  const eventsQuery = useMemo(() => {
    if (blocked) return null
    const c = collection(fdb, 'events')
    const parts = []
    if (scopeOrgIds) parts.push(scopeOrgIds.length === 1 ? where('organizationId', '==', scopeOrgIds[0]) : where('organizationId', 'in', scopeOrgIds))
    if (status !== 'all') parts.push(where('status', '==', status))
    return query(c, ...parts, orderBy('date'), orderBy('startTime'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeOrgIds?.join(','), status, blocked])
  const events = useLiveQuery<CampusEvent>(eventsQuery, `events:${scopeOrgIds?.join(',')}:${status}`)

  const list = useMemo(() => {
    const t = dq.trim().toLowerCase()
    return events.data.filter((e) => (!from || e.date >= from) && (!to || e.date <= to) && (!t || e.titleLower.includes(t) || e.roomName.toLowerCase().includes(t) || e.organizationName.toLowerCase().includes(t)))
  }, [events.data, from, to, dq])

  const scoped = isAdmin ? allEvents.data : allEvents.data.filter((e) => myOrgIds.includes(e.organizationId))
  const countOf = (s: EventStatus) => scoped.filter((e) => e.status === s && (!org || e.organizationId === org)).length
  const resOf = (e: CampusEvent) => reservations.data.find((r) => r.id === e.reservationId)
  const counts = useRegistrationCounts([...list.map((e) => e.id), ...(viewing ? [viewing.id] : [])])
  const regCount = (id: string) => counts[id] ?? 0
  const canManage = (e: CampusEvent) => isAdmin || myOrgIds.includes(e.organizationId)
  const me = { uid, name: profile.displayName, isAdmin }

  async function run(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn()
      toast.success(ok)
      return true
    } catch (e) {
      toast.error(errMessage(e))
      return false
    }
  }

  const actions = {
    submit: (e: CampusEvent) => run(() => submitEvent(e, me), 'Submitted for approval — room request created'),
    approve: async (e: CampusEvent) => {
      const res = resOf(e)
      if (res?.status !== 'approved') {
        toast.error('Approve the room reservation first', { description: 'Open Reservations and approve the request for this event.' })
        return
      }
      const note = await confirm({ title: `Approve "${e.title}"?`, body: 'Students will be able to see and register for this event right away.', confirmLabel: 'Approve event', tone: 'success', note: { label: 'Note to organizers (optional)' } })
      if (note !== null) run(() => approveEvent(e, uid, note), 'Event approved and published')
    },
    reject: async (e: CampusEvent) => {
      const note = await confirm({ title: `Reject "${e.title}"?`, confirmLabel: 'Reject event', tone: 'danger', note: { label: 'Reason', required: true, placeholder: 'What should the organizers change?' } })
      if (note !== null) run(() => rejectEvent(e.id, uid, note), 'Event rejected')
    },
    complete: async (e: CampusEvent) => {
      const ok = await confirm({ title: `Mark "${e.title}" as completed?`, body: 'Registration closes. Attendance can still be recorded.', confirmLabel: 'Mark completed' })
      if (ok !== null) run(() => completeEvent(e.id), 'Event marked completed')
    },
    cancel: async (e: CampusEvent) => {
      const ok = await confirm({ title: `Cancel "${e.title}"?`, body: 'Registered students will see it as cancelled. Its room request is withdrawn where possible.', confirmLabel: 'Cancel event', tone: 'danger' })
      if (ok !== null) run(() => cancelEvent(e, me), 'Event cancelled')
    },
    remove: async (e: CampusEvent) => {
      const ok = await confirm({ title: `Delete "${e.title}"?`, body: 'This permanently removes the event record.', confirmLabel: 'Delete', tone: 'danger' })
      if (ok !== null) run(() => deleteEvent(e.id), 'Event deleted')
    },
  }

  const orgOptions = isAdmin ? orgs.data : orgs.data.filter((o) => myOrgIds.includes(o.id))

  return (
    <>
      <PageHeader
        title="Events"
        description={isAdmin ? 'Review proposals, publish approved events and close them out.' : 'Plan events for your organizations and submit them for approval.'}
        actions={<Button icon={Plus} onClick={() => setEditing('new')} disabled={!isAdmin && myOrgIds.length === 0}>New event</Button>}
      />

      {!isAdmin && !orgs.loading && myOrgIds.length === 0 && (
        <div className="mb-5">
          <InfoNote tone="warning" icon={AlertTriangle}>
            You are not an officer of any organization yet. Create one on the <strong>Organizations</strong> page, or ask an administrator to add you.
          </InfoNote>
        </div>
      )}

      <Card>
        <div className="space-y-3 border-b border-line p-4">
          <Segmented<StatusFilter>
            label="Filter by status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All', count: scoped.filter((e) => !org || e.organizationId === org).length },
              { value: 'pending', label: 'Pending', count: countOf('pending') },
              { value: 'approved', label: 'Approved', count: countOf('approved') },
              { value: 'draft', label: 'Draft', count: countOf('draft') },
              { value: 'completed', label: 'Completed', count: countOf('completed') },
              { value: 'rejected', label: 'Rejected', count: countOf('rejected') },
              { value: 'cancelled', label: 'Cancelled', count: countOf('cancelled') },
            ]}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_0.7fr_0.7fr]">
            <SearchInput value={q} onChange={setQ} placeholder="Search title, venue, organization" label="Search events" />
            <Select aria-label="Organization" value={org} onChange={(e) => setOrg(e.target.value)}>
              <option value="">{isAdmin ? 'All organizations' : 'All my organizations'}</option>
              {orgOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </Select>
            <Input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>

        {events.error && <div className="p-4"><ErrorNote>{events.error}</ErrorNote></div>}
        {events.loading ? (
          <SkeletonRows rows={4} />
        ) : list.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={status === 'pending' && isAdmin ? 'No proposals waiting' : 'No events here'}
            body={status !== 'all' ? 'Try another status tab or clear the filters.' : 'Create an event, pick a venue and submit it for approval.'}
            action={status === 'all' && (isAdmin || myOrgIds.length > 0) && <Button icon={Plus} onClick={() => setEditing('new')}>New event</Button>}
          />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((e) => {
              const res = resOf(e)
              const mine = canManage(e)
              return (
                <li key={e.id} className="flex flex-col gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-zinc-50/60 md:flex-row md:items-center">
                  <button type="button" onClick={() => setViewing(e)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left">
                    <div className="grid w-12 shrink-0 place-items-center rounded-lg border border-line bg-white py-1.5 leading-none" title={relativeDay(e.date, todayISO())}>
                      <span className="text-[10.5px] font-semibold tracking-wide text-brand-700 uppercase">{formatDate(e.date, { month: 'short' })}</span>
                      <span className="tnum mt-0.5 text-[18px] font-bold">{Number(e.date.slice(8))}</span>
                      <span className="mt-0.5 text-[10.5px] text-muted">{weekday(e.date)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[15.5px] font-semibold hover:text-brand-700">{e.title}</p>
                        <StatusBadge status={e.status} short />
                      </div>
                      <p className="mt-0.5 truncate text-[13.5px] text-muted">
                        {e.organizationName} · <Clock className="inline size-3.5 align-[-2px]" aria-hidden /> {timeRange(e.startTime, e.endTime)} · <MapPin className="inline size-3.5 align-[-2px]" aria-hidden /> {e.roomName}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px]">
                        <ReservationPill res={res} />
                        <span className="tnum text-muted"><Users className="inline size-3.5 align-[-2px]" aria-hidden /> {regCount(e.id)} / {e.expectedParticipants}</span>
                      </div>
                    </div>
                  </button>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 md:justify-end">
                    {mine && (e.status === 'draft' || e.status === 'rejected') && <Button size="sm" icon={Send} onClick={() => actions.submit(e)}>Submit</Button>}
                    {isAdmin && e.status === 'pending' && (
                      <>
                        <Button size="sm" variant="success" icon={CheckCircle2} onClick={() => actions.approve(e)}>Approve</Button>
                        <Button size="sm" variant="danger" icon={XCircle} onClick={() => actions.reject(e)}>Reject</Button>
                      </>
                    )}
                    {mine && e.status === 'approved' && <Button size="sm" variant="secondary" icon={CheckCheck} onClick={() => actions.complete(e)}>Complete</Button>}
                    {mine && (isAdmin || ['draft', 'pending', 'rejected'].includes(e.status)) && !['completed', 'cancelled'].includes(e.status) && (
                      <IconButton icon={Pencil} label={`Edit ${e.title}`} onClick={() => setEditing(e)} />
                    )}
                    {mine && ['draft', 'pending', 'approved', 'rejected'].includes(e.status) && <IconButton icon={Ban} label={`Cancel ${e.title}`} onClick={() => actions.cancel(e)} />}
                    {(isAdmin || (mine && ['draft', 'rejected', 'cancelled'].includes(e.status))) && <IconButton icon={Trash2} tone="danger" label={`Delete ${e.title}`} onClick={() => actions.remove(e)} />}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {editing && <EventForm event={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {viewing && (
        <EventDetail
          event={allEvents.data.find((x) => x.id === viewing.id) ?? viewing}
          res={resOf(allEvents.data.find((x) => x.id === viewing.id) ?? viewing)}
          registered={regCount(viewing.id)}
          onClose={() => setViewing(null)}
        />
      )}
    </>
  )
}

function ReservationPill({ res }: { res?: Reservation }) {
  if (!res) return <Badge tone="neutral"><DoorOpen className="size-3" aria-hidden /> No room request</Badge>
  const tone = res.status === 'approved' ? 'success' : res.status === 'pending' ? 'warning' : res.status === 'rejected' ? 'danger' : 'neutral'
  const label = res.status === 'approved' ? 'Room confirmed' : res.status === 'pending' ? 'Room pending' : res.status === 'rejected' ? 'Room rejected' : 'Room cancelled'
  return <Badge tone={tone}><DoorOpen className="size-3" aria-hidden /> {label}</Badge>
}

function EventDetail({ event: e, res, registered, onClose }: { event: CampusEvent; res?: Reservation; registered: number; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={e.title} description={e.organizationName} size="md">
      <div className="flex flex-wrap gap-2">
        <StatusBadge status={e.status} />
        <ReservationPill res={res} />
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-4 text-[14.5px]">
        <div><dt className="text-muted">Date</dt><dd className="font-semibold">{weekday(e.date)}, {formatDate(e.date)}</dd></div>
        <div><dt className="text-muted">Time</dt><dd className="tnum font-semibold">{timeRange(e.startTime, e.endTime)}</dd></div>
        <div><dt className="text-muted">Venue</dt><dd className="font-semibold">{e.roomName}</dd></div>
        <div><dt className="text-muted">Registered / expected</dt><dd className="tnum font-semibold">{registered} / {e.expectedParticipants}</dd></div>
        <div><dt className="text-muted">Created</dt><dd>{fromTs(e.createdAt)}</dd></div>
        <div><dt className="text-muted">Reviewed</dt><dd>{fromTs(e.reviewedAt)}</dd></div>
      </dl>
      {e.description && <p className="mt-5 text-[15px] whitespace-pre-line text-ink-2">{e.description}</p>}
      {e.reviewNote && (
        <div className="mt-5">
          <InfoNote tone={e.status === 'rejected' ? 'warning' : 'info'}>
            <strong>Reviewer note:</strong> {e.reviewNote}
          </InfoNote>
        </div>
      )}
      {res?.reviewNote && (
        <div className="mt-3">
          <InfoNote tone={res.status === 'rejected' ? 'warning' : 'info'}>
            <strong>Room request note:</strong> {res.reviewNote}
          </InfoNote>
        </div>
      )}
      <p className="mt-5 font-mono text-[12px] text-muted">events/{e.id}{e.reservationId ? ` → reservations/${e.reservationId}` : ''}</p>
    </Modal>
  )
}

function EventForm({ event, onClose }: { event: CampusEvent | null; onClose: () => void }) {
  const { isAdmin, uid, profile } = useMe()
  const orgs = useOrganizations()
  const rooms = useRooms()
  const myOrgs = orgs.data.filter((o) => o.status === 'active' && (isAdmin || o.officerIds?.includes(uid)))
  const bookable = rooms.data.filter((r) => r.status === 'available' || r.id === event?.roomId)

  const [v, setV] = useState<EventInput>(
    event
      ? { title: event.title, description: event.description, organizationId: event.organizationId, organizationName: event.organizationName, roomId: event.roomId, roomName: event.roomName, date: event.date, startTime: event.startTime, endTime: event.endTime, expectedParticipants: event.expectedParticipants }
      : { title: '', description: '', organizationId: '', organizationName: '', roomId: '', roomName: '', date: '', startTime: '13:00', endTime: '17:00', expectedParticipants: 50 },
  )
  const [errors, setErrors] = useState<Partial<Record<keyof EventInput, string>>>({})
  const [busy, setBusy] = useState<'' | 'draft' | 'submit'>('')
  const [conflicts, setConflicts] = useState<Reservation[]>([])

  // Default to the user's only organization.
  useEffect(() => {
    if (!v.organizationId && myOrgs.length === 1) setV((s) => ({ ...s, organizationId: myOrgs[0].id, organizationName: myOrgs[0].name }))
  }, [myOrgs.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const room = rooms.data.find((r) => r.id === v.roomId)

  // Live conflict preview against pending/approved reservations.
  useEffect(() => {
    if (!v.roomId || !v.date || !v.startTime || !v.endTime || v.startTime >= v.endTime) {
      setConflicts([])
      return
    }
    let live = true
    const t = setTimeout(() => {
      findConflicts(v.roomId, v.date, v.startTime, v.endTime, event?.reservationId)
        .then((c) => live && setConflicts(c))
        .catch(() => live && setConflicts([]))
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [v.roomId, v.date, v.startTime, v.endTime, event?.reservationId])

  const set = (k: keyof EventInput) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }))
  const approvedClash = conflicts.find((c) => c.status === 'approved')

  async function save(submit: boolean) {
    const errs = validateEvent(v, room?.capacity, { allowPast: Boolean(event) && isAdmin })
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (submit && approvedClash) {
      toast.error('That slot is already booked', { description: `${approvedClash.roomName} is confirmed for ${approvedClash.organizationName} at ${timeRange(approvedClash.startTime, approvedClash.endTime)}.` })
      return
    }
    setBusy(submit ? 'submit' : 'draft')
    try {
      const me = { uid, name: profile.displayName, isAdmin }
      let current: CampusEvent
      if (event) {
        await updateEvent(event, v, me)
        current = { ...event, ...v, reservationId: event.reservationId }
      } else {
        const id = await createEvent(v, uid)
        current = { ...v, id, status: 'draft', titleLower: v.title.toLowerCase(), createdBy: uid, reservationId: '' }
      }
      if (submit) {
        // re-read reservationId may have been cleared by a schedule change
        await submitEvent(event && scheduleChanged(event, v) ? { ...current, reservationId: '' } : current, me)
        toast.success('Submitted for approval', { description: 'A room reservation request was created for the venue.' })
      } else {
        toast.success(event ? 'Event saved' : 'Draft saved')
      }
      onClose()
    } catch (e) {
      toast.error(errMessage(e))
    } finally {
      setBusy('')
    }
  }

  const canSubmit = !event || ['draft', 'rejected', 'pending'].includes(event.status)

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={event ? 'Edit event' : 'New event'}
      description={event ? event.organizationName : 'Save as a draft, or submit it now. Submitting also requests the venue.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="secondary" loading={busy === 'draft'} disabled={Boolean(busy)} onClick={() => save(false)}>
            {event ? 'Save changes' : 'Save draft'}
          </Button>
          {canSubmit && event?.status !== 'pending' && (
            <Button icon={Send} loading={busy === 'submit'} disabled={Boolean(busy)} onClick={() => save(true)}>
              {event ? 'Save & submit' : 'Create & submit'}
            </Button>
          )}
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-6">
        <TextField label="Event title" value={v.title} onChange={set('title')} error={errors.title} required className="sm:col-span-6" placeholder="Intramurals Opening Ceremony" />
        <Field label="Organizing organization" required error={errors.organizationId} className="sm:col-span-3" htmlFor="ev-org">
          <Select
            id="ev-org"
            value={v.organizationId}
            invalid={Boolean(errors.organizationId)}
            onChange={(e) => {
              const o = orgs.data.find((x) => x.id === e.target.value)
              setV((s) => ({ ...s, organizationId: e.target.value, organizationName: o?.name ?? '' }))
            }}
          >
            <option value="">Select organization</option>
            {myOrgs.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.acronym})</option>)}
          </Select>
        </Field>
        <Field label="Venue" required error={errors.roomId} className="sm:col-span-3" htmlFor="ev-room" hint={room ? `${room.building} · holds ${room.capacity}` : undefined}>
          <Select
            id="ev-room"
            value={v.roomId}
            invalid={Boolean(errors.roomId)}
            onChange={(e) => {
              const r = rooms.data.find((x) => x.id === e.target.value)
              setV((s) => ({ ...s, roomId: e.target.value, roomName: r?.name ?? '' }))
            }}
          >
            <option value="">Select room</option>
            {bookable.map((r) => <option key={r.id} value={r.id}>{r.name} — {r.capacity} seats</option>)}
          </Select>
        </Field>
        <TextField label="Event date" type="date" min={todayISO()} value={v.date} onChange={set('date')} error={errors.date} required className="sm:col-span-2" />
        <TextField label="Start time" type="time" step={900} value={v.startTime} onChange={set('startTime')} error={errors.startTime} required className="sm:col-span-2" />
        <TextField label="End time" type="time" step={900} value={v.endTime} onChange={set('endTime')} error={errors.endTime} required className="sm:col-span-2" />

        {conflicts.length > 0 && (
          <div className="sm:col-span-6">
            <InfoNote tone="warning" icon={AlertTriangle}>
              <p className="font-semibold">{approvedClash ? 'This time is already booked.' : 'Other requests overlap this time.'}</p>
              <ul className="mt-1 space-y-0.5">
                {conflicts.map((c) => (
                  <li key={c.id}>
                    {timeRange(c.startTime, c.endTime)} · {c.eventTitle || c.purpose} ({c.organizationName}) — <strong>{c.status}</strong>
                  </li>
                ))}
              </ul>
              {!approvedClash && <p className="mt-1">Only one overlapping request can be approved.</p>}
            </InfoNote>
          </div>
        )}
        {v.roomId && v.date && conflicts.length === 0 && v.startTime < v.endTime && (
          <div className="sm:col-span-6">
            <InfoNote tone="success" icon={CheckCircle2}>{v.roomName} is free at that time.</InfoNote>
          </div>
        )}

        <TextField
          label="Expected participants"
          type="number"
          min={1}
          inputMode="numeric"
          value={Number.isNaN(v.expectedParticipants) ? '' : v.expectedParticipants}
          onChange={(e) => setV((s) => ({ ...s, expectedParticipants: e.target.value === '' ? NaN : Number(e.target.value) }))}
          error={errors.expectedParticipants}
          required
          className="sm:col-span-2"
        />
        <Field label="Description" className="sm:col-span-6" htmlFor="ev-desc" error={errors.description} hint="What happens, who it's for, what to bring.">
          <Textarea id="ev-desc" rows={4} value={v.description} onChange={set('description')} />
        </Field>
        {event?.status === 'approved' && (
          <div className="sm:col-span-6">
            <InfoNote tone="info">This event is published. Changing the venue, date or time sends it back to Draft and releases its room.</InfoNote>
          </div>
        )}
      </div>
    </Modal>
  )
}

function scheduleChanged(a: CampusEvent, b: EventInput) {
  return a.roomId !== b.roomId || a.date !== b.date || a.startTime !== b.startTime || a.endTime !== b.endTime
}
