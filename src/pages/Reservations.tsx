import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Ban, CalendarCheck2, CheckCircle2, Clock, Plus, ShieldCheck, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useMe } from '../auth/AuthProvider'
import { useEvents, useOrganizations, useReservations, useRooms } from '../lib/queries'
import {
  approveReservation,
  cancelReservation,
  ConflictError,
  createReservation,
  findConflicts,
  rejectReservation,
  validateReservation,
  type ReservationInput,
} from '../services/reservations'
import { useConfirm } from '../components/confirm'
import { Badge, Button, Card, EmptyState, ErrorNote, Field, IconButton, InfoNote, Input, Modal, PageHeader, Segmented, Select, SkeletonRows, StatusBadge, Table, Td, Textarea, TextField, Th } from '../components/ui'
import { errMessage, formatDate, fromTs, timeRange, weekday } from '../lib/format'
import { overlaps, todayISO } from '../lib/validation'
import type { Reservation, ReservationStatus } from '../lib/types'

type Tab = 'all' | ReservationStatus

export default function Reservations() {
  const { isAdmin, uid } = useMe()
  const confirm = useConfirm()
  const reservations = useReservations(true)
  const rooms = useRooms()
  const orgs = useOrganizations()
  const [tab, setTab] = useState<Tab>('pending')
  const [room, setRoom] = useState('')
  const [date, setDate] = useState('')
  const [creating, setCreating] = useState(false)
  const [busyId, setBusyId] = useState('')

  const myOrgIds = useMemo(() => new Set(orgs.data.filter((o) => o.officerIds?.includes(uid)).map((o) => o.id)), [orgs.data, uid])
  const scoped = isAdmin ? reservations.data : reservations.data.filter((r) => myOrgIds.has(r.organizationId) || r.requestedBy === uid)
  const list = scoped
    .filter((r) => (tab === 'all' || r.status === tab) && (!room || r.roomId === room) && (!date || r.date === date))
    .sort((a, b) => (tab === 'pending' ? (a.date + a.startTime).localeCompare(b.date + b.startTime) : (b.date + b.startTime).localeCompare(a.date + a.startTime)))
  const count = (s: ReservationStatus) => scoped.filter((r) => r.status === s).length

  /** Other live requests competing for the same room and time (across all orgs). */
  const clashes = (r: Reservation) =>
    reservations.data.filter((o) => o.id !== r.id && o.roomId === r.roomId && o.date === r.date && (o.status === 'pending' || o.status === 'approved') && overlaps(r.startTime, r.endTime, o.startTime, o.endTime))

  async function approve(r: Reservation) {
    const competing = clashes(r).filter((c) => c.status === 'pending')
    const note = await confirm({
      title: `Approve ${r.roomName} for ${r.organizationName}?`,
      body: (
        <>
          <p>{weekday(r.date)}, {formatDate(r.date)} · {timeRange(r.startTime, r.endTime)}</p>
          {competing.length > 0 && <p className="mt-2 text-amber-800">{competing.length} other pending request{competing.length > 1 ? 's overlap' : ' overlaps'} this slot and can no longer be approved afterwards.</p>}
        </>
      ),
      confirmLabel: 'Approve',
      tone: 'success',
      note: { label: 'Note (optional)' },
    })
    if (note === null) return
    setBusyId(r.id)
    try {
      await approveReservation(r.id, uid, note)
      toast.success('Reservation approved', { description: 'The slot is locked in the room schedule.' })
    } catch (e) {
      if (e instanceof ConflictError) toast.error('Blocked: overlapping booking', { description: e.message })
      else toast.error(errMessage(e))
    } finally {
      setBusyId('')
    }
  }

  async function reject(r: Reservation) {
    const note = await confirm({ title: `Reject this request for ${r.roomName}?`, confirmLabel: 'Reject', tone: 'danger', note: { label: 'Reason', required: true, placeholder: 'e.g. Room is reserved for exams that week' } })
    if (note === null) return
    try {
      await rejectReservation(r.id, uid, note)
      toast.success('Reservation rejected')
    } catch (e) {
      toast.error(errMessage(e))
    }
  }

  async function cancel(r: Reservation) {
    const ok = await confirm({
      title: 'Cancel this reservation?',
      body: r.status === 'approved' ? 'The room slot is released so others can book it.' : 'The request is withdrawn.',
      confirmLabel: 'Cancel reservation',
      tone: 'danger',
    })
    if (ok === null) return
    try {
      await cancelReservation(r.id, isAdmin)
      toast.success('Reservation cancelled')
    } catch (e) {
      toast.error(errMessage(e))
    }
  }

  return (
    <>
      <PageHeader
        title="Reservations"
        description={isAdmin ? 'Approve or reject room requests. Approvals run in a Firestore transaction, so overlapping bookings can never both be approved.' : 'Request rooms for your organizations and follow each request.'}
        actions={<Button icon={Plus} onClick={() => setCreating(true)} disabled={!isAdmin && myOrgIds.size === 0}>Request a room</Button>}
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-center xl:justify-between">
          <Segmented<Tab>
            label="Filter by status"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'pending', label: 'Pending', count: count('pending') },
              { value: 'approved', label: 'Approved', count: count('approved') },
              { value: 'rejected', label: 'Rejected', count: count('rejected') },
              { value: 'cancelled', label: 'Cancelled', count: count('cancelled') },
              { value: 'all', label: 'All', count: scoped.length },
            ]}
          />
          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 xl:flex">
            <Select aria-label="Room" value={room} onChange={(e) => setRoom(e.target.value)} className="w-full xl:w-48">
              <option value="">All rooms</option>
              {rooms.data.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
            <Input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full xl:w-44" />
          </div>
        </div>
        {reservations.error && <div className="p-4"><ErrorNote>{reservations.error}</ErrorNote></div>}
        {reservations.loading ? (
          <SkeletonRows />
        ) : list.length === 0 ? (
          <EmptyState icon={CalendarCheck2} title={tab === 'pending' ? 'No pending requests' : 'Nothing to show'} body={tab === 'pending' ? 'New room requests — including the ones created when an event is submitted — land here.' : 'Try another tab or clear the filters.'} />
        ) : (
          <Table label="Reservations">
            <thead>
              <tr>
                <Th>Room &amp; time</Th>
                <Th>For</Th>
                <Th>Requested by</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const c = r.status === 'pending' ? clashes(r) : []
                const blockedByApproved = c.some((x) => x.status === 'approved')
                return (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <Td>
                      <p className="font-semibold">{r.roomName}</p>
                      <p className="tnum text-[13.5px] text-muted">{weekday(r.date)}, {formatDate(r.date)} · {timeRange(r.startTime, r.endTime)}</p>
                    </Td>
                    <Td>
                      <p className="max-w-[260px] truncate font-semibold">{r.eventTitle || r.purpose}</p>
                      <p className="text-[13.5px] text-muted">{r.organizationName}{r.eventId ? ' · linked event' : ''}</p>
                    </Td>
                    <Td>
                      <p>{r.requestedByName}</p>
                      <p className="text-[13px] text-muted">{fromTs(r.createdAt)}</p>
                    </Td>
                    <Td>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={r.status} short />
                        {c.length > 0 && (
                          <Badge tone={blockedByApproved ? 'danger' : 'warning'}>
                            <AlertTriangle className="size-3" aria-hidden />
                            {blockedByApproved ? 'Slot already taken' : `Overlaps ${c.length}`}
                          </Badge>
                        )}
                        {r.reviewNote && <p className="max-w-[200px] truncate text-[12.5px] text-muted" title={r.reviewNote}>“{r.reviewNote}”</p>}
                      </div>
                    </Td>
                    <Td className="text-right whitespace-nowrap">
                      {isAdmin && r.status === 'pending' && (
                        <span className="inline-flex gap-1.5">
                          <Button size="sm" variant="success" icon={CheckCircle2} loading={busyId === r.id} onClick={() => approve(r)}>Approve</Button>
                          <Button size="sm" variant="danger" icon={XCircle} onClick={() => reject(r)}>Reject</Button>
                        </span>
                      )}
                      {((isAdmin && r.status === 'approved') || (!isAdmin && r.status === 'pending' && r.requestedBy === uid)) && (
                        <IconButton icon={Ban} label="Cancel reservation" onClick={() => cancel(r)} />
                      )}
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>
      <p className="mt-4 px-1 text-[13.5px] leading-relaxed text-muted">
        <ShieldCheck className="mr-1.5 inline size-4 align-[-3px] text-emerald-700" aria-hidden />
        Approved slots are stored per room and day in <code className="font-mono text-[12.5px] break-all">roomSchedules</code>; the approval transaction re-checks them before writing.
      </p>
      {creating && <ReservationForm onClose={() => setCreating(false)} />}
    </>
  )
}

function ReservationForm({ onClose }: { onClose: () => void }) {
  const { isAdmin, uid, profile } = useMe()
  const rooms = useRooms()
  const orgs = useOrganizations()
  const events = useEvents(true)
  const myOrgs = orgs.data.filter((o) => o.status === 'active' && (isAdmin || o.officerIds?.includes(uid)))
  const [v, setV] = useState<ReservationInput>({ roomId: '', roomName: '', organizationId: myOrgs.length === 1 ? myOrgs[0].id : '', organizationName: myOrgs.length === 1 ? myOrgs[0].name : '', date: '', startTime: '08:00', endTime: '10:00', purpose: '', eventId: '', eventTitle: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof ReservationInput, string>>>({})
  const [conflicts, setConflicts] = useState<Reservation[]>([])
  const [busy, setBusy] = useState(false)
  const orgEvents = events.data.filter((e) => e.organizationId === v.organizationId && ['draft', 'pending'].includes(e.status))

  // Organizations load after the form opens: preselect when the user has exactly one.
  useEffect(() => {
    if (!v.organizationId && myOrgs.length === 1) setV((s) => ({ ...s, organizationId: myOrgs[0].id, organizationName: myOrgs[0].name }))
  }, [myOrgs.length]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!v.roomId || !v.date || v.startTime >= v.endTime) return setConflicts([])
    let live = true
    findConflicts(v.roomId, v.date, v.startTime, v.endTime).then((c) => live && setConflicts(c)).catch(() => {})
    return () => {
      live = false
    }
  }, [v.roomId, v.date, v.startTime, v.endTime])

  const set = (k: keyof ReservationInput) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }))
  const taken = conflicts.find((c) => c.status === 'approved')

  async function save() {
    const errs = validateReservation(v)
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (taken) return toast.error('That slot is already approved for someone else.')
    setBusy(true)
    try {
      await createReservation(v, { uid, name: profile.displayName })
      toast.success('Room request submitted', { description: 'An administrator will review it.' })
      onClose()
    } catch (e) {
      toast.error(errMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Request a room"
      description="Events request their venue automatically when submitted. Use this for meetings, rehearsals and other bookings."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy} onClick={save} disabled={Boolean(taken)}>Submit request</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-6">
        <Field label="Organization" required error={errors.organizationId} className="sm:col-span-3" htmlFor="rs-org">
          <Select id="rs-org" value={v.organizationId} invalid={Boolean(errors.organizationId)} onChange={(e) => { const o = orgs.data.find((x) => x.id === e.target.value); setV((s) => ({ ...s, organizationId: e.target.value, organizationName: o?.name ?? '', eventId: '', eventTitle: '' })) }}>
            <option value="">Select organization</option>
            {myOrgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </Select>
        </Field>
        <Field label="Room" required error={errors.roomId} className="sm:col-span-3" htmlFor="rs-room">
          <Select id="rs-room" value={v.roomId} invalid={Boolean(errors.roomId)} onChange={(e) => { const r = rooms.data.find((x) => x.id === e.target.value); setV((s) => ({ ...s, roomId: e.target.value, roomName: r?.name ?? '' })) }}>
            <option value="">Select room</option>
            {rooms.data.filter((r) => r.status === 'available').map((r) => <option key={r.id} value={r.id}>{r.name} — {r.capacity} seats</option>)}
          </Select>
        </Field>
        <TextField label="Date" type="date" min={todayISO()} value={v.date} onChange={set('date')} error={errors.date} required className="sm:col-span-2" />
        <TextField label="Start" type="time" step={900} value={v.startTime} onChange={set('startTime')} error={errors.startTime} required className="sm:col-span-2" />
        <TextField label="End" type="time" step={900} value={v.endTime} onChange={set('endTime')} error={errors.endTime} required className="sm:col-span-2" />
        {conflicts.length > 0 && (
          <div className="sm:col-span-6">
            <InfoNote tone="warning" icon={AlertTriangle}>
              <p className="font-semibold">{taken ? 'Already booked at this time.' : 'Overlaps other pending requests.'}</p>
              {conflicts.map((c) => <p key={c.id}>{timeRange(c.startTime, c.endTime)} · {c.organizationName} — {c.status}</p>)}
            </InfoNote>
          </div>
        )}
        {v.roomId && v.date && !conflicts.length && v.startTime < v.endTime && (
          <div className="sm:col-span-6"><InfoNote tone="success" icon={Clock}>{v.roomName} is free then.</InfoNote></div>
        )}
        <Field label="Link to event (optional)" className="sm:col-span-6" htmlFor="rs-ev" hint="Only draft or pending events of the selected organization.">
          <Select id="rs-ev" value={v.eventId} onChange={(e) => { const ev = orgEvents.find((x) => x.id === e.target.value); setV((s) => ({ ...s, eventId: e.target.value, eventTitle: ev?.title ?? '' })) }}>
            <option value="">No linked event</option>
            {orgEvents.map((e) => <option key={e.id} value={e.id}>{e.title} · {formatDate(e.date)}</option>)}
          </Select>
        </Field>
        <Field label="Purpose" required error={errors.purpose} className="sm:col-span-6" htmlFor="rs-purpose">
          <Textarea id="rs-purpose" rows={3} value={v.purpose} invalid={Boolean(errors.purpose)} onChange={set('purpose')} placeholder="General assembly, rehearsal, planning meeting…" />
        </Field>
      </div>
    </Modal>
  )
}
