import { collection, deleteDoc, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { fdb } from '../lib/firebase'
import type { AttendanceStatus, CampusEvent, Registration } from '../lib/types'

export const attendanceCol = () => collection(fdb, 'attendance')

/** Attendance doc ID = registration ID, so each participant has exactly one record per event. */
export async function markAttendance(
  e: CampusEvent,
  r: Registration,
  status: AttendanceStatus,
  by: { uid: string; name: string },
) {
  await setDoc(doc(fdb, 'attendance', r.id), {
    eventId: e.id,
    registrationId: r.id,
    userId: r.userId,
    userName: r.userName,
    studentId: r.studentId ?? '',
    organizationId: e.organizationId,
    status,
    checkedInAt: serverTimestamp(),
    recordedBy: by.uid,
    recordedByName: by.name,
  })
}

export async function markMany(
  e: CampusEvent,
  regs: Registration[],
  status: AttendanceStatus,
  by: { uid: string; name: string },
) {
  const batch = writeBatch(fdb)
  for (const r of regs) {
    batch.set(doc(fdb, 'attendance', r.id), {
      eventId: e.id,
      registrationId: r.id,
      userId: r.userId,
      userName: r.userName,
      studentId: r.studentId ?? '',
      organizationId: e.organizationId,
      status,
      checkedInAt: serverTimestamp(),
      recordedBy: by.uid,
      recordedByName: by.name,
    })
  }
  await batch.commit()
}

export const clearAttendance = (id: string) => deleteDoc(doc(fdb, 'attendance', id))
