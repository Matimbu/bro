import { useMemo, useState, type KeyboardEvent } from 'react'
import { DoorOpen, MapPin, Pencil, Plus, Trash2, Users, Wrench, X } from 'lucide-react'
import { toast } from 'sonner'
import { useMe } from '../auth/AuthProvider'
import { useReservations, useRooms } from '../lib/queries'
import { createRoom, deleteRoom, updateRoom, validateRoom, type RoomInput } from '../services/rooms'
import { useConfirm } from '../components/confirm'
import { Badge, Button, Card, EmptyState, ErrorNote, Field, IconButton, Input, Modal, PageHeader, SearchInput, Select, SkeletonRows, StatusBadge, TextField, cx } from '../components/ui'
import { errMessage, formatDate, timeRange } from '../lib/format'
import { todayISO } from '../lib/validation'
import { ROOM_TYPES, type Room, type RoomStatus } from '../lib/types'

export default function Rooms() {
  const { isAdmin, isStaff } = useMe()
  const rooms = useRooms()
  const reservations = useReservations(isStaff)
  const confirm = useConfirm()
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState<'' | RoomStatus>('')
  const [minCap, setMinCap] = useState('')
  const [editing, setEditing] = useState<Room | 'new' | null>(null)
  const [viewing, setViewing] = useState<Room | null>(null)

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    const cap = Number(minCap) || 0
    return rooms.data.filter(
      (r) =>
        (!type || r.roomType === type) &&
        (!status || r.status === status) &&
        r.capacity >= cap &&
        (!t || r.nameLower.includes(t) || r.building.toLowerCase().includes(t) || r.equipment.some((e) => e.toLowerCase().includes(t))),
    )
  }, [rooms.data, q, type, status, minCap])

  const today = todayISO()
  const bookedToday = (id: string) => reservations.data.filter((r) => r.roomId === id && r.date === today && r.status === 'approved')

  return (
    <>
      <PageHeader
        title="Rooms & facilities"
        description="Capacity, location, equipment and availability for every bookable space."
        actions={isAdmin && <Button icon={Plus} onClick={() => setEditing('new')}>Add room</Button>}
      />
      <Card className="mb-5 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_0.8fr]">
          <SearchInput value={q} onChange={setQ} placeholder="Search room, building, equipment" label="Search rooms" />
          <Select aria-label="Room type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All room types</option>
            {ROOM_TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as RoomStatus | '')}>
            <option value="">Any status</option>
            <option value="available">Available</option>
            <option value="maintenance">Under maintenance</option>
            <option value="unavailable">Unavailable</option>
          </Select>
          <Input type="number" min={0} inputMode="numeric" aria-label="Minimum capacity" placeholder="Min. seats" value={minCap} onChange={(e) => setMinCap(e.target.value)} />
        </div>
      </Card>

      {rooms.error && <ErrorNote>{rooms.error}</ErrorNote>}
      {rooms.loading ? (
        <Card><SkeletonRows /></Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={DoorOpen}
            title={rooms.data.length ? 'No rooms match' : 'No rooms yet'}
            body={rooms.data.length ? 'Loosen a filter to see more rooms.' : isAdmin ? 'Add the first room, or load sample rooms from the dashboard.' : 'An administrator has not added rooms yet.'}
            action={isAdmin && !rooms.data.length && <Button icon={Plus} onClick={() => setEditing('new')}>Add room</Button>}
          />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => {
            const today = bookedToday(r.id)
            return (
              <li key={r.id} className="card flex flex-col overflow-hidden">
                <button type="button" onClick={() => setViewing(r)} className="flex-1 cursor-pointer p-5 text-left transition-colors duration-150 hover:bg-slate-50/70">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-[17px] font-semibold">{r.name}</h3>
                      <p className="mt-0.5 flex items-center gap-1 text-[13.5px] text-muted">
                        <MapPin className="size-3.5" aria-hidden /> {r.building}{r.floor ? ` · ${r.floor} floor` : ''}
                      </p>
                    </div>
                    <StatusBadge status={r.status} short />
                  </div>
                  <div className="mt-4 flex items-center gap-4 text-[14px]">
                    <span className="flex items-center gap-1.5 font-semibold"><Users className="size-4 text-brand-500" aria-hidden /><span className="tnum">{r.capacity}</span> seats</span>
                    <Badge tone="brand">{r.roomType}</Badge>
                  </div>
                  {r.equipment.length > 0 && (
                    <p className="mt-3 line-clamp-1 text-[13.5px] text-muted">{r.equipment.join(' · ')}</p>
                  )}
                </button>
                <div className="flex items-center justify-between border-t border-line bg-slate-50/60 px-5 py-2">
                  <p className="text-[13px] text-muted">
                    {r.status !== 'available' ? (
                      <span className="inline-flex items-center gap-1"><Wrench className="size-3.5" aria-hidden />Not bookable</span>
                    ) : isStaff ? (
                      today.length ? `${today.length} booking${today.length > 1 ? 's' : ''} today` : 'Free all day today'
                    ) : (
                      'Bookable by officers'
                    )}
                  </p>
                  {isAdmin && (
                    <div className="-mr-2 flex">
                      <IconButton icon={Pencil} label={`Edit ${r.name}`} onClick={() => setEditing(r)} />
                      <IconButton
                        icon={Trash2}
                        tone="danger"
                        label={`Delete ${r.name}`}
                        onClick={async () => {
                          const ok = await confirm({ title: `Delete ${r.name}?`, body: 'Rooms with upcoming approved reservations cannot be deleted. Mark them Unavailable instead.', confirmLabel: 'Delete room', tone: 'danger' })
                          if (ok === null) return
                          try {
                            await deleteRoom(r.id)
                            toast.success('Room deleted')
                          } catch (e) {
                            toast.error(errMessage(e))
                          }
                        }}
                      />
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {editing && <RoomForm room={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {viewing && <RoomDetail room={viewing} onClose={() => setViewing(null)} showSchedule={isStaff} />}
    </>
  )
}

function RoomDetail({ room, onClose, showSchedule }: { room: Room; onClose: () => void; showSchedule: boolean }) {
  const reservations = useReservations(showSchedule)
  const [date, setDate] = useState(todayISO())
  const day = reservations.data
    .filter((r) => r.roomId === room.id && r.date === date && (r.status === 'approved' || r.status === 'pending'))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  return (
    <Modal open onClose={onClose} title={room.name} description={`${room.roomType} · ${room.building}${room.floor ? `, ${room.floor} floor` : ''}`}>
      <dl className="grid grid-cols-2 gap-4 text-[14.5px]">
        <div><dt className="text-muted">Capacity</dt><dd className="tnum font-semibold">{room.capacity} people</dd></div>
        <div><dt className="text-muted">Status</dt><dd><StatusBadge status={room.status} /></dd></div>
        <div className="col-span-2">
          <dt className="text-muted">Available equipment</dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">{room.equipment.length ? room.equipment.map((e) => <Badge key={e}>{e}</Badge>) : '—'}</dd>
        </div>
      </dl>
      {showSchedule && (
        <div className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[15px] font-semibold">Availability</h3>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" aria-label="Date" />
          </div>
          {day.length === 0 ? (
            <p className="mt-3 rounded-lg bg-emerald-50 px-4 py-3 text-[14px] font-semibold text-emerald-800">Free all day on {formatDate(date)}.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-lg ring-1 ring-line">
              {day.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[14px]">
                  <div className="min-w-0">
                    <p className="tnum font-semibold">{timeRange(r.startTime, r.endTime)}</p>
                    <p className="truncate text-muted">{r.eventTitle || r.purpose} · {r.organizationName}</p>
                  </div>
                  <StatusBadge status={r.status} short />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  )
}

function RoomForm({ room, onClose }: { room: Room | null; onClose: () => void }) {
  const [v, setV] = useState<RoomInput>(
    room
      ? { name: room.name, building: room.building, floor: room.floor ?? '', capacity: room.capacity, roomType: room.roomType, equipment: room.equipment, status: room.status }
      : { name: '', building: '', floor: '', capacity: 40, roomType: 'Classroom', equipment: [], status: 'available' },
  )
  const [tag, setTag] = useState('')
  const [errors, setErrors] = useState<Partial<Record<keyof RoomInput, string>>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof RoomInput) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }))

  const addTag = () => {
    const t = tag.trim().replace(/,$/, '')
    if (t && !v.equipment.includes(t)) setV((s) => ({ ...s, equipment: [...s.equipment, t] }))
    setTag('')
  }
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addTag()
    } else if (e.key === 'Backspace' && !tag && v.equipment.length) {
      setV((s) => ({ ...s, equipment: s.equipment.slice(0, -1) }))
    }
  }

  async function save() {
    const errs = validateRoom(v)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      if (room) await updateRoom(room.id, v)
      else await createRoom(v)
      toast.success(room ? 'Room updated' : 'Room added')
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
      title={room ? `Edit ${room.name}` : 'Add room'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy} onClick={save}>{room ? 'Save changes' : 'Add room'}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Room name" value={v.name} onChange={set('name')} error={errors.name} required placeholder="AVR 1" />
        <Field label="Room type" required htmlFor="room-type">
          <Select id="room-type" value={v.roomType} onChange={set('roomType')}>
            {ROOM_TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <TextField label="Building" value={v.building} onChange={set('building')} error={errors.building} required placeholder="Library Building" />
        <TextField label="Floor" value={v.floor} onChange={set('floor')} placeholder="2nd" />
        <TextField
          label="Capacity"
          type="number"
          min={1}
          max={5000}
          inputMode="numeric"
          value={Number.isNaN(v.capacity) ? '' : v.capacity}
          onChange={(e) => setV((s) => ({ ...s, capacity: e.target.value === '' ? NaN : Number(e.target.value) }))}
          error={errors.capacity}
          required
        />
        <Field label="Status" required htmlFor="room-status">
          <Select id="room-status" value={v.status} onChange={set('status')}>
            <option value="available">Available</option>
            <option value="maintenance">Under maintenance</option>
            <option value="unavailable">Unavailable</option>
          </Select>
        </Field>
        <Field label="Available equipment" className="sm:col-span-2" hint="Press Enter or comma to add an item." error={errors.equipment} htmlFor="room-eq">
          <div className={cx('field-input flex min-h-10 flex-wrap items-center gap-1.5 py-1.5')}>
            {v.equipment.map((e) => (
              <span key={e} className="inline-flex items-center gap-1 rounded-md bg-brand-50 py-0.5 pr-1 pl-2 text-[13.5px] font-semibold text-brand-800">
                {e}
                <button type="button" aria-label={`Remove ${e}`} onClick={() => setV((s) => ({ ...s, equipment: s.equipment.filter((x) => x !== e) }))} className="grid size-5 cursor-pointer place-items-center rounded hover:bg-brand-100">
                  <X className="size-3" aria-hidden />
                </button>
              </span>
            ))}
            <input id="room-eq" value={tag} onChange={(e) => setTag(e.target.value)} onKeyDown={onTagKey} onBlur={addTag} placeholder={v.equipment.length ? '' : 'Projector, Sound system…'} className="min-w-[120px] flex-1 bg-transparent text-[15px] outline-none" />
          </div>
        </Field>
      </div>
    </Modal>
  )
}
