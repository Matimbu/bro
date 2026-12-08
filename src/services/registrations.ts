import { collection, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { fdb } from '../lib/firebase'
import type { CampusEvent, UserProfile } from '../lib/types'

export const registrationsCol = () => collection(fdb, 'registrations')
export const registrationId = (eventId: string, uid: string) => `${eventId}_${uid}`

/**
 * Registers the student. The deterministic document ID (<eventId>_<uid>) means a
 * second registration for the same event is impossible; a cancelled one is reactivated.
 */
export async function registerForEvent(e: CampusEvent, u: UserProfile) {
  const ref = doc(fdb, 'registrations', registrationId(e.id, u.uid))
  const existing = await getDoc(ref)
  if (existing.exists()) {
    if (existing.data().status === 'registered') throw new Error('You are already registered for this event.')
    await updateDoc(ref, { status: 'registered', registeredAt: serverTimestamp(), updatedAt: serverTimestamp() })
    return
  }
  await setDoc(ref, {
    eventId: e.id,
    eventTitle: e.title,
    eventDate: e.date,
    organizationId: e.organizationId,
    userId: u.uid,
    userName: u.displayName,
    userEmail: u.email,
    studentId: u.studentId ?? '',
    status: 'registered',
    registeredAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export const cancelRegistration = (id: string) =>
  updateDoc(doc(fdb, 'registrations', id), { status: 'cancelled', cancelledAt: serverTimestamp(), updatedAt: serverTimestamp() })
