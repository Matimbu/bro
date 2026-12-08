import { getDocs, limit, query } from 'firebase/firestore'
import { createRoom, roomsCol, type RoomInput } from './rooms'

/** Sample campus rooms an administrator can load in one click on an empty project. */
const SAMPLE_ROOMS: RoomInput[] = [
  { name: 'Main Auditorium', building: 'Administration Building', floor: 'Ground', capacity: 600, roomType: 'Auditorium', equipment: ['Sound system', 'Projector', 'Stage lights', 'Wireless mics'], status: 'available' },
  { name: 'AVR 1', building: 'Library Building', floor: '2nd', capacity: 120, roomType: 'Function Hall', equipment: ['Projector', 'Speakers', 'Aircon'], status: 'available' },
  { name: 'Room 301', building: 'Engineering Building', floor: '3rd', capacity: 45, roomType: 'Classroom', equipment: ['Whiteboard', 'TV screen', 'Aircon'], status: 'available' },
  { name: 'Computer Lab 2', building: 'IT Building', floor: '2nd', capacity: 40, roomType: 'Laboratory', equipment: ['40 PCs', 'Projector', 'Aircon'], status: 'available' },
  { name: 'Covered Court', building: 'Sports Complex', floor: 'Ground', capacity: 1500, roomType: 'Gymnasium', equipment: ['Scoreboard', 'Bleachers', 'Sound system'], status: 'available' },
  { name: 'Board Room', building: 'Administration Building', floor: '4th', capacity: 20, roomType: 'Conference Room', equipment: ['Video conferencing', 'Smart TV'], status: 'maintenance' },
]

export async function seedRoomsIfEmpty() {
  const existing = await getDocs(query(roomsCol(), limit(1)))
  if (!existing.empty) return 0
  for (const r of SAMPLE_ROOMS) await createRoom(r)
  return SAMPLE_ROOMS.length
}
