import { addDoc, collection, deleteDoc, doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { fdb } from '../lib/firebase'
import { clean, intBetween, lengthBetween, required, timeRange, type Errors } from '../lib/validation'
import type { CampusEvent, Reservation } from '../lib/types'
import { cancelReservation, createReservation } from './reservations'

export const eventsCol = () => collection(fdb, 'events')

export type EventInput = Pick<
  CampusEvent,
  | 'title'
  | 'description'
  | 'organizationId'
  | 'organizationName'
  | 'roomId'
  | 'roomName'
  | 'date'
  | 'startTime'
  | 'endTime'
  | 'expectedParticipants'
>

export function validateEvent(v: EventInput, roomCapacity?: number, { allowPast = false } = {}): Errors<EventInput> {
  return clean({
    title: required(v.title, 'Event title') ?? lengthBetween(v.title, 3, 150, 'Event title'),
    description: lengthBetween(v.description, 0, 3000, 'Description'),
    organizationId: required(v.organizationId, 'Organizing organization'),
    roomId: required(v.roomId, 'Venue'),
    expectedParticipants:
      intBetween(v.expectedParticipants, 1, 10000, 'Expected participants') ??
      (roomCapacity && v.expectedParticipants > roomCapacity
        ? `The venue holds ${roomCapacity}. Lower the number or choose a bigger room.`
        : undefined),
    ...timeRange(v.date, v.startTime, v.endTime, { allowPast }),
  })
}

const normalize = (v: EventInput) => ({
  ...v,
  title: v.title.trim(),
  titleLower: v.title.trim().toLowerCase(),
  description: v.description.trim(),
  expectedParticipants: Math.round(v.expectedParticipants),
})

export async function createEvent(v: EventInput, uid: string) {
  const ref = await addDoc(eventsCol(), {
    ...normalize(v),
    status: 'draft',
    reservationId: '',
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return ref.id
}

const scheduleChanged = (a: Pick<CampusEvent, 'roomId' | 'date' | 'startTime' | 'endTime'>, b: EventInput) =>
  a.roomId !== b.roomId || a.date !== b.date || a.startTime !== b.startTime || a.endTime !== b.endTime

/**
 * Saves edits. If the venue, date or time changed, the old pending reservation is
 * withdrawn and the event goes back to Draft so it can be resubmitted.
 */
export async function updateEvent(prev: CampusEvent, v: EventInput, user: { uid: string; isAdmin: boolean }) {
  const patch: Record<string, unknown> = { ...normalize(v), updatedAt: serverTimestamp() }
  if (scheduleChanged(prev, v) && prev.reservationId) {
    const res = await getReservation(prev.reservationId)
    if (res && res.status === 'approved' && !user.isAdmin) {
      throw new Error('The room reservation is already approved. Ask an administrator to cancel it before changing the venue or time.')
    }
    if (res && (res.status === 'pending' || res.status === 'approved')) await cancelReservation(res.id, user.isAdmin)
    patch.reservationId = ''
    if (prev.status === 'pending' || prev.status === 'approved') patch.status = 'draft'
  }
  await updateDoc(doc(fdb, 'events', prev.id), patch)
}

async function getReservation(id: string) {
  if (!id) return null
  const s = await getDoc(doc(fdb, 'reservations', id))
  return s.exists() ? ({ id: s.id, ...s.data() } as Reservation) : null
}

/**
 * Submits the event for approval. A room reservation for the same venue and time
 * is created automatically (or the existing live one is reused).
 */
export async function submitEvent(e: CampusEvent, by: { uid: string; name: string }) {
  let reservationId = e.reservationId ?? ''
  const existing = await getReservation(reservationId)
  const reusable =
    existing &&
    (existing.status === 'pending' || existing.status === 'approved') &&
    existing.roomId === e.roomId &&
    existing.date === e.date &&
    existing.startTime === e.startTime &&
    existing.endTime === e.endTime
  if (!reusable) {
    reservationId = await createReservation(
      {
        roomId: e.roomId,
        roomName: e.roomName,
        organizationId: e.organizationId,
        organizationName: e.organizationName,
        eventId: e.id,
        eventTitle: e.title,
        date: e.date,
        startTime: e.startTime,
        endTime: e.endTime,
        purpose: `Venue for "${e.title}"`,
      },
      by,
    )
  }
  await updateDoc(doc(fdb, 'events', e.id), { status: 'pending', reservationId, updatedAt: serverTimestamp() })
}

/** Approval requires the event's room reservation to be approved first. */
export async function approveEvent(e: CampusEvent, reviewer: string, note = '') {
  const res = await getReservation(e.reservationId ?? '')
  if (!res || res.status !== 'approved') {
    throw new Error('Approve the room reservation for this event first (Reservations page).')
  }
  if (res.roomId !== e.roomId || res.date !== e.date || res.startTime !== e.startTime || res.endTime !== e.endTime) {
    throw new Error('The approved reservation no longer matches the event venue or time.')
  }
  await updateDoc(doc(fdb, 'events', e.id), {
    status: 'approved',
    reviewNote: note,
    reviewedBy: reviewer,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export const rejectEvent = (id: string, reviewer: string, note: string) =>
  updateDoc(doc(fdb, 'events', id), {
    status: 'rejected',
    reviewNote: note,
    reviewedBy: reviewer,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

/** Cancels the event and withdraws its room reservation where the user is allowed to. */
export async function cancelEvent(e: CampusEvent, user: { uid: string; isAdmin: boolean }) {
  await updateDoc(doc(fdb, 'events', e.id), { status: 'cancelled', updatedAt: serverTimestamp() })
  const res = await getReservation(e.reservationId ?? '')
  if (!res) return
  if (user.isAdmin && (res.status === 'pending' || res.status === 'approved')) await cancelReservation(res.id, true)
  else if (res.status === 'pending' && res.requestedBy === user.uid) await cancelReservation(res.id, false)
}

export const completeEvent = (id: string) =>
  updateDoc(doc(fdb, 'events', id), { status: 'completed', updatedAt: serverTimestamp() })

export const deleteEvent = (id: string) => deleteDoc(doc(fdb, 'events', id))
