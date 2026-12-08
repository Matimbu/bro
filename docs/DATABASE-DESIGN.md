# CEFMS — Firestore Database Design

Cloud Firestore (Native mode). Eight collections plus one marker document. Every
relationship is a **document ID stored as a string field** (`organizationId`, `roomId`,
`eventId`, `userId`); a few display names are copied next to the ID (denormalized) so
lists render without extra reads.

## 1. Collection structure

| Collection | Document ID | Purpose | Written by |
|---|---|---|---|
| `users` | Firebase Auth `uid` | Account profile and **role** | the user (own profile), Administrator |
| `meta/bootstrap` | fixed | Marks which account became the first Administrator | first registration only |
| `organizations` | auto | Organization records, adviser, officers | Officer (own), Administrator |
| `rooms` | auto | Rooms and facilities | Administrator |
| `events` | auto | Event proposals and their lifecycle | Officer (own org), Administrator |
| `reservations` | auto | Room reservation requests | Officer, Administrator |
| `roomSchedules` | `<roomId>_<YYYY-MM-DD>` | Approved time slots per room per day (overlap lock) | Administrator (approval transaction) |
| `registrations` | `<eventId>_<uid>` | Event participants | Student (self), Administrator |
| `attendance` | `<eventId>_<uid>` | Attendance per participant per event | Officer (own org), Administrator |

## 2. Relationships

```
users (uid) ──┬─< organizations.officerIds[]        many-to-many (officers ↔ organizations)
              ├─< events.createdBy                   one-to-many
              ├─< reservations.requestedBy           one-to-many
              ├─< registrations.userId               one-to-many
              └─< attendance.userId                  one-to-many

organizations ──< events.organizationId              one-to-many
organizations ──< reservations.organizationId        one-to-many
rooms ─────────< events.roomId                       one-to-many (venue)
rooms ─────────< reservations.roomId                 one-to-many
rooms ─────────< roomSchedules.roomId                one per room per day
events ────────1 reservations   (events.reservationId ↔ reservations.eventId)   one-to-one
events ────────< registrations.eventId               one-to-many
registrations ─1 attendance     (same document ID)   one-to-one
```

Composite IDs (`<eventId>_<uid>`) make duplicates impossible: a student cannot register
twice for one event, and each participant has exactly one attendance record.

## 3. Sample documents

### users/`Xq7…uid`
```json
{
  "uid": "Xq7…uid",
  "email": "ana.reyes@school.edu.ph",
  "displayName": "Ana Reyes",
  "role": "student",
  "status": "active",
  "studentId": "2023-00123",
  "department": "College of Computer Studies",
  "yearLevel": "3rd year",
  "phone": "",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

### organizations/`org_jpcs`
```json
{
  "name": "Junior Philippine Computer Society",
  "nameLower": "junior philippine computer society",
  "acronym": "JPCS",
  "category": "Academic",
  "description": "Student chapter for IT and CS majors.",
  "adviserName": "Prof. Maria Santos",
  "adviserEmail": "msantos@school.edu.ph",
  "president": "Carlo Dizon",
  "status": "active",
  "officerIds": ["Kd2…uid"],
  "officerNames": ["Carlo Dizon"],
  "createdBy": "Kd2…uid",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

### rooms/`room_avr1`
```json
{
  "name": "AVR 1",
  "nameLower": "avr 1",
  "building": "Library Building",
  "floor": "2nd",
  "capacity": 120,
  "roomType": "Function Hall",
  "equipment": ["Projector", "Speakers", "Aircon"],
  "status": "available"
}
```

### events/`evt_hack`
```json
{
  "title": "Campus Hackathon 2026",
  "titleLower": "campus hackathon 2026",
  "description": "24-hour build sprint for all year levels.",
  "organizationId": "org_jpcs",
  "organizationName": "Junior Philippine Computer Society",
  "roomId": "room_avr1",
  "roomName": "AVR 1",
  "date": "2026-12-15",
  "startTime": "08:00",
  "endTime": "17:00",
  "expectedParticipants": 100,
  "status": "approved",
  "reservationId": "res_001",
  "reviewNote": "",
  "reviewedBy": "Ad1…uid",
  "createdBy": "Kd2…uid"
}
```

### reservations/`res_001`
```json
{
  "roomId": "room_avr1",
  "roomName": "AVR 1",
  "organizationId": "org_jpcs",
  "organizationName": "Junior Philippine Computer Society",
  "eventId": "evt_hack",
  "eventTitle": "Campus Hackathon 2026",
  "date": "2026-12-15",
  "startTime": "08:00",
  "endTime": "17:00",
  "purpose": "Venue for \"Campus Hackathon 2026\"",
  "status": "approved",
  "requestedBy": "Kd2…uid",
  "requestedByName": "Carlo Dizon",
  "reviewedBy": "Ad1…uid"
}
```

### roomSchedules/`room_avr1_2026-12-15`
```json
{
  "roomId": "room_avr1",
  "date": "2026-12-15",
  "slots": [{ "reservationId": "res_001", "startTime": "08:00", "endTime": "17:00" }]
}
```

### registrations/`evt_hack_Xq7…uid`
```json
{
  "eventId": "evt_hack",
  "eventTitle": "Campus Hackathon 2026",
  "eventDate": "2026-12-15",
  "organizationId": "org_jpcs",
  "userId": "Xq7…uid",
  "userName": "Ana Reyes",
  "userEmail": "ana.reyes@school.edu.ph",
  "studentId": "2023-00123",
  "status": "registered",
  "registeredAt": "<Timestamp>"
}
```

### attendance/`evt_hack_Xq7…uid`
```json
{
  "eventId": "evt_hack",
  "registrationId": "evt_hack_Xq7…uid",
  "userId": "Xq7…uid",
  "userName": "Ana Reyes",
  "studentId": "2023-00123",
  "organizationId": "org_jpcs",
  "status": "present",
  "checkedInAt": "<Timestamp>",
  "recordedBy": "Kd2…uid",
  "recordedByName": "Carlo Dizon"
}
```

## 4. Status lifecycles

- **Event:** `draft → pending → approved → completed`, with `rejected` (back to draft/pending after edits) and `cancelled`.
- **Reservation:** `pending → approved | rejected`, `pending|approved → cancelled`.
- **Registration:** `registered ⇄ cancelled`.
- **Attendance:** `present | late | absent` (or no record yet).

## 5. How overlaps are prevented

1. While a request is drafted, the app queries `reservations` (`roomId ==`, `date ==`,
   `status in [pending, approved]`) and shows any time overlap before submitting.
2. Approval runs in a **Firestore transaction** that reads `roomSchedules/<roomId>_<date>`,
   rejects the approval if any approved slot overlaps (`aStart < bEnd && bStart < aEnd`),
   and otherwise writes the new slot and the reservation status together. Two admins
   approving clashing requests at the same moment cannot both succeed — Firestore retries
   the second transaction, which then sees the first slot and fails.
3. Cancelling an approved reservation removes its slot in the same kind of transaction.

## 6. Queries and indexes

Composite indexes are in `firestore.indexes.json` (deploy with `npm run deploy:rules`).

| Query | Where used |
|---|---|
| `events` where `status == approved`, `date >= today`, order by `date, startTime` | Student browse, Query lab |
| `events` where `organizationId in […]` (+ `status ==`) order by `date, startTime` | Events page filters |
| `organizations` where `category ==` order by `nameLower` | Organizations filter |
| `organizations` prefix search on `nameLower` | Query lab |
| `rooms` where `status == available`, `capacity >= n` order by `capacity desc` | Query lab |
| `reservations` where `roomId ==`, `date ==`, `status in […]` | Conflict check |
| `reservations` where `roomId ==`, `status == approved`, `date >= today` (count) | Room delete guard |
| `registrations` where `userId ==` order by `eventDate` | My registrations |
| `registrations` where `eventId ==` order by `userName` | Participants, attendance |
| `events` count where `organizationId ==` | Organization delete guard |

## 7. Security rules summary (`firestore.rules`)

| Collection | Read | Create | Update | Delete |
|---|---|---|---|---|
| users | self, admin | self as Student (first account: Admin) | self (not role/status/email), admin | admin (not self) |
| organizations | active users | officer (must list self) / admin | officer of org (not officer list) / admin | admin |
| rooms | active users | admin | admin | admin |
| events | staff; students only approved/completed | officer of org / admin, as draft or pending | officer: edit until approved, then only cancel/complete; admin: all | admin; officer if draft/rejected/cancelled |
| reservations | staff | officer of org / admin, as pending | admin (approve/reject); requester cancels own pending | admin |
| roomSchedules | staff | admin | admin | admin |
| registrations | staff, own | self, ID must be `<eventId>_<uid>`, event must be approved | self (status only), admin | admin |
| attendance | staff, own | officer of event's org / admin | same | officer of org / admin |

Every create/update also validates field types, lengths, enums, date (`YYYY-MM-DD`) and
time (`HH:mm`) formats, `startTime < endTime`, capacity and participant ranges. A final
`match /{document=**}` denies anything not listed.
