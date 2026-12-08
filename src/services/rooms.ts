import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { fdb } from '../lib/firebase'
import { clean, intBetween, lengthBetween, required, todayISO, type Errors } from '../lib/validation'
import type { Room } from '../lib/types'

export const roomsCol = () => collection(fdb, 'rooms')

export type RoomInput = Pick<Room, 'name' | 'building' | 'floor' | 'capacity' | 'roomType' | 'equipment' | 'status'>

export function validateRoom(v: RoomInput): Errors<RoomInput> {
  return clean({
    name: required(v.name, 'Room name') ?? lengthBetween(v.name, 1, 80, 'Room name'),
    building: required(v.building, 'Building') ?? lengthBetween(v.building, 1, 80, 'Building'),
    capacity: intBetween(v.capacity, 1, 5000, 'Capacity'),
    roomType: required(v.roomType, 'Room type'),
    equipment: v.equipment.length > 30 ? 'List at most 30 items.' : undefined,
  })
}

const normalize = (v: RoomInput) => ({
  ...v,
  name: v.name.trim(),
  nameLower: v.name.trim().toLowerCase(),
  building: v.building.trim(),
  floor: (v.floor ?? '').trim(),
  capacity: Math.round(v.capacity),
  equipment: v.equipment.map((e) => e.trim()).filter(Boolean),
})

export async function createRoom(v: RoomInput) {
  const ref = await addDoc(roomsCol(), { ...normalize(v), createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  return ref.id
}

export const updateRoom = (id: string, v: RoomInput) =>
  updateDoc(doc(fdb, 'rooms', id), { ...normalize(v), updatedAt: serverTimestamp() })

/** Refuses to delete a room that has upcoming approved reservations. */
export async function deleteRoom(id: string) {
  const upcoming = await getCountFromServer(
    query(
      collection(fdb, 'reservations'),
      where('roomId', '==', id),
      where('status', '==', 'approved'),
      where('date', '>=', todayISO()),
    ),
  )
  if (upcoming.data().count > 0) {
    throw new Error(`This room has ${upcoming.data().count} upcoming approved reservation(s). Set it to Unavailable instead.`)
  }
  await deleteDoc(doc(fdb, 'rooms', id))
}
