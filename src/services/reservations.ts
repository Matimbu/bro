import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { fdb } from '../lib/firebase'
import { clean, lengthBetween, overlaps, required, timeRange, type Errors } from '../lib/validation'
import type { Reservation, Room, RoomSchedule, ScheduleSlot } from '../lib/types'
import { formatTime } from '../lib/format'

export const reservationsCol = () => collection(fdb, 'reservations')
export const scheduleId = (roomId: string, date: string) => `${roomId}_${date}`

export type ReservationInput = Pick<
  Reservation,
  'roomId' | 'roomName' | 'organizationId' | 'organizationName' | 'date' | 'startTime' | 'endTime' | 'purpose'
> &
  Partial<Pick<Reservation, 'eventId' | 'eventTitle'>>

export function validateReservation(v: ReservationInput): Errors<ReservationInput> {
  return clean({
    roomId: required(v.roomId, 'Room'),
    organizationId: required(v.organizationId, 'Organization'),
    purpose: required(v.purpose, 'Purpose') ?? lengthBetween(v.purpose, 3, 500, 'Purpose'),
    ...timeRange(v.date, v.startTime, v.endTime),
  })
}

export async function createReservation(v: ReservationInput, by: { uid: string; name: string }) {
  const ref = await addDoc(reservationsCol(), {
    ...v,
    eventId: v.eventId ?? '',
    eventTitle: v.eventTitle ?? '',
    purpose: v.purpose.trim(),
    status: 'pending',
    requestedBy: by.uid,
    requestedByName: by.name,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return ref.id
}

/** Live conflict preview: other pending/approved bookings for that room and day. */
export async function findConflicts(roomId: string, date: string, start: string, end: string, ignoreId?: string) {
  const snap = await getDocs(
    query(reservationsCol(), where('roomId', '==', roomId), where('date', '==', date), where('status', 'in', ['pending', 'approved'])),
  )
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Reservation)
    .filter((r) => r.id !== ignoreId && overlaps(start, end, r.startTime, r.endTime))
}

export class ConflictError extends Error {}

/**
 * Approves a reservation inside a Firestore transaction. The room's schedule
 * document for that day is read and rewritten atomically, so two administrators
 * approving overlapping requests at the same moment cannot both succeed.
 */
export async function approveReservation(id: string, reviewer: string, note = '') {
  await runTransaction(fdb, async (tx) => {
    const resRef = doc(fdb, 'reservations', id)
    const resSnap = await tx.get(resRef)
    if (!resSnap.exists()) throw new Error('Reservation no longer exists.')
    const r = resSnap.data() as Reservation
    if (r.status !== 'pending') throw new Error(`Only pending reservations can be approved (this one is ${r.status}).`)

    const roomSnap = await tx.get(doc(fdb, 'rooms', r.roomId))
    if (!roomSnap.exists()) throw new Error('The room was deleted.')
    const room = roomSnap.data() as Room
    if (room.status !== 'available') throw new Error(`${room.name} is currently ${room.status}.`)

    const schedRef = doc(fdb, 'roomSchedules', scheduleId(r.roomId, r.date))
    const schedSnap = await tx.get(schedRef)
    const slots: ScheduleSlot[] = schedSnap.exists() ? (schedSnap.data() as RoomSchedule).slots : []
    const clash = slots.find((s) => s.reservationId !== id && overlaps(r.startTime, r.endTime, s.startTime, s.endTime))
    if (clash) {
      throw new ConflictError(
        `Overlaps an approved booking (${formatTime(clash.startTime)}–${formatTime(clash.endTime)}) in ${r.roomName}.`,
      )
    }
    tx.set(schedRef, {
      roomId: r.roomId,
      date: r.date,
      slots: [...slots, { reservationId: id, startTime: r.startTime, endTime: r.endTime }],
    })
    tx.update(resRef, { status: 'approved', reviewNote: note, reviewedBy: reviewer, reviewedAt: serverTimestamp(), updatedAt: serverTimestamp() })
  })
}

export const rejectReservation = (id: string, reviewer: string, note: string) =>
  updateDoc(doc(fdb, 'reservations', id), {
    status: 'rejected',
    reviewNote: note,
    reviewedBy: reviewer,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

/** Cancels a reservation; if it was approved, its slot is released in the same transaction. */
export async function cancelReservation(id: string, asAdmin: boolean) {
  if (!asAdmin) {
    await updateDoc(doc(fdb, 'reservations', id), { status: 'cancelled', updatedAt: serverTimestamp() })
    return
  }
  await runTransaction(fdb, async (tx) => {
    const resRef = doc(fdb, 'reservations', id)
    const snap = await tx.get(resRef)
    if (!snap.exists()) return
    const r = snap.data() as Reservation
    const schedRef = doc(fdb, 'roomSchedules', scheduleId(r.roomId, r.date))
    const sched = await tx.get(schedRef)
    if (r.status === 'approved' && sched.exists()) {
      const slots = (sched.data() as RoomSchedule).slots.filter((s) => s.reservationId !== id)
      tx.set(schedRef, { roomId: r.roomId, date: r.date, slots })
    }
    tx.update(resRef, { status: 'cancelled', updatedAt: serverTimestamp() })
  })
}
