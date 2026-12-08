// Shared real-time Firestore queries. Each one matches an index in firestore.indexes.json
// (or needs only the automatic single-field indexes).
import { useEffect, useState } from 'react'
import { collection, getCountFromServer, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { fdb } from './firebase'
import { useLiveQuery } from './hooks'
import type { Attendance, CampusEvent, Organization, Registration, Reservation, Room, UserProfile } from './types'

export const useRooms = () => useLiveQuery<Room>(query(collection(fdb, 'rooms'), orderBy('nameLower')), 'rooms')

export const useOrganizations = () =>
  useLiveQuery<Organization>(query(collection(fdb, 'organizations'), orderBy('nameLower')), 'organizations')

export const useUsers = (enabled: boolean) =>
  useLiveQuery<UserProfile>(enabled ? query(collection(fdb, 'users'), orderBy('displayName')) : null, `users:${enabled}`)

/** Staff see every event; students only approved/completed ones (the rules demand that filter). */
export function useEvents(isStaff: boolean) {
  const q = isStaff
    ? query(collection(fdb, 'events'), orderBy('date'))
    : query(collection(fdb, 'events'), where('status', 'in', ['approved', 'completed']), orderBy('date'), orderBy('startTime'))
  return useLiveQuery<CampusEvent>(q, `events:${isStaff}`)
}

export const useReservations = (enabled: boolean) =>
  useLiveQuery<Reservation>(enabled ? query(collection(fdb, 'reservations'), orderBy('date')) : null, `reservations:${enabled}`)

export const useMyRegistrations = (uid: string) =>
  useLiveQuery<Registration>(
    uid ? query(collection(fdb, 'registrations'), where('userId', '==', uid), orderBy('eventDate')) : null,
    `myregs:${uid}`,
  )

export const useEventRegistrations = (eventId: string) =>
  useLiveQuery<Registration>(
    eventId ? query(collection(fdb, 'registrations'), where('eventId', '==', eventId), orderBy('userName')) : null,
    `regs:${eventId}`,
  )

export const useEventAttendance = (eventId: string) =>
  useLiveQuery<Attendance>(eventId ? query(collection(fdb, 'attendance'), where('eventId', '==', eventId)) : null, `att:${eventId}`)

export const useMyAttendance = (uid: string) =>
  useLiveQuery<Attendance>(uid ? query(collection(fdb, 'attendance'), where('userId', '==', uid)) : null, `myatt:${uid}`)

/**
 * Live "registered" counts for just the events on screen. Firestore `in` filters take up to
 * 30 values, so ids are chunked; nothing else in the registrations collection is downloaded.
 */
export function useRegistrationCounts(eventIds: string[]) {
  const key = [...new Set(eventIds)].sort().join(',')
  const [counts, setCounts] = useState<Record<string, number>>({})
  useEffect(() => {
    const ids = key ? key.split(',') : []
    if (!ids.length) {
      setCounts({})
      return
    }
    const perChunk: Record<string, number>[] = []
    const chunks: string[][] = []
    for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30))
    const unsubs = chunks.map((chunk, ci) =>
      onSnapshot(
        query(collection(fdb, 'registrations'), where('eventId', 'in', chunk), where('status', '==', 'registered')),
        (snap) => {
          const c: Record<string, number> = {}
          snap.forEach((d) => {
            const id = d.get('eventId') as string
            c[id] = (c[id] ?? 0) + 1
          })
          perChunk[ci] = c
          setCounts(Object.assign({}, ...perChunk))
        },
        (err) => console.error('[firestore] registration counts', err),
      ),
    )
    return () => unsubs.forEach((u) => u())
  }, [key])
  return counts
}

/** Total active registrations, counted on the server (no documents downloaded). */
export function useActiveRegistrationTotal(enabled: boolean) {
  const [total, setTotal] = useState<number | null>(null)
  useEffect(() => {
    if (!enabled) return
    let live = true
    getCountFromServer(query(collection(fdb, 'registrations'), where('status', '==', 'registered')))
      .then((s) => live && setTotal(s.data().count))
      .catch(() => live && setTotal(null))
    return () => {
      live = false
    }
  }, [enabled])
  return total
}
