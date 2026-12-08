import type { Timestamp } from 'firebase/firestore'

export type Role = 'admin' | 'officer' | 'student'
export type UserStatus = 'active' | 'inactive'

export interface UserProfile {
  id: string
  uid: string
  email: string
  displayName: string
  role: Role
  status: UserStatus
  studentId?: string
  department?: string
  yearLevel?: string
  phone?: string
  createdAt?: Timestamp
  updatedAt?: Timestamp
}

export const ORG_CATEGORIES = [
  'Academic',
  'Cultural',
  'Sports',
  'Religious',
  'Service',
  'Special Interest',
  'Student Government',
] as const
export type OrgCategory = (typeof ORG_CATEGORIES)[number]
export type OrgStatus = 'active' | 'inactive' | 'suspended'

export interface Organization {
  id: string
  name: string
  nameLower: string
  acronym: string
  category: OrgCategory
  description: string
  adviserName: string
  adviserEmail?: string
  president: string
  status: OrgStatus
  officerIds: string[]
  officerNames?: string[]
  createdBy: string
  createdAt?: Timestamp
  updatedAt?: Timestamp
}

export const ROOM_TYPES = [
  'Classroom',
  'Laboratory',
  'Auditorium',
  'Gymnasium',
  'Conference Room',
  'Function Hall',
  'Open Area',
] as const
export type RoomType = (typeof ROOM_TYPES)[number]
export type RoomStatus = 'available' | 'maintenance' | 'unavailable'

export interface Room {
  id: string
  name: string
  nameLower: string
  building: string
  floor?: string
  capacity: number
  roomType: RoomType
  equipment: string[]
  status: RoomStatus
  createdAt?: Timestamp
  updatedAt?: Timestamp
}

export type EventStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed'

export interface CampusEvent {
  id: string
  title: string
  titleLower: string
  description: string
  organizationId: string
  organizationName: string
  roomId: string
  roomName: string
  date: string // YYYY-MM-DD
  startTime: string // HH:mm
  endTime: string // HH:mm
  expectedParticipants: number
  status: EventStatus
  reservationId?: string
  reviewNote?: string
  reviewedBy?: string
  reviewedAt?: Timestamp
  createdBy: string
  createdAt?: Timestamp
  updatedAt?: Timestamp
}

export type ReservationStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface Reservation {
  id: string
  roomId: string
  roomName: string
  organizationId: string
  organizationName: string
  eventId?: string
  eventTitle?: string
  date: string
  startTime: string
  endTime: string
  purpose: string
  status: ReservationStatus
  requestedBy: string
  requestedByName: string
  reviewNote?: string
  reviewedBy?: string
  reviewedAt?: Timestamp
  createdAt?: Timestamp
  updatedAt?: Timestamp
}

export interface ScheduleSlot {
  reservationId: string
  startTime: string
  endTime: string
}

export interface RoomSchedule {
  roomId: string
  date: string
  slots: ScheduleSlot[]
}

export type RegistrationStatus = 'registered' | 'cancelled'

export interface Registration {
  id: string
  eventId: string
  eventTitle: string
  eventDate: string
  organizationId: string
  userId: string
  userName: string
  userEmail: string
  studentId?: string
  status: RegistrationStatus
  registeredAt?: Timestamp
  cancelledAt?: Timestamp
  updatedAt?: Timestamp
}

export type AttendanceStatus = 'present' | 'late' | 'absent'

export interface Attendance {
  id: string
  eventId: string
  userId: string
  userName: string
  organizationId: string
  status: AttendanceStatus
  checkedInAt?: Timestamp
  recordedBy: string
  recordedByName: string
}
