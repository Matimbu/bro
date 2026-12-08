# Project Proposal — Campus Event and Facilities Management System (CEFMS)

## Title and background

**CEFMS: Campus Event and Facilities Management System**

Student organizations plan events through paper forms, group chats and spreadsheets.
Room requests are approved by hand, so the same venue can be promised twice; officers
cannot see whether a room is free; and attendance sheets are retyped after every event.
CEFMS replaces that with one web application backed by Firebase, where each step —
organization records, room booking, event approval, registration and attendance — is a
database record that the right people can see and change.

## Objectives

1. Give the Office of Student Affairs (Administrators) one place to manage users,
   organizations, rooms, event proposals and room reservations.
2. Let Organization Officers propose events and request rooms, and see approval status
   in real time.
3. Guarantee that two approved reservations never overlap in the same room.
4. Let Students browse approved events, register or cancel, and see their attendance.
5. Enforce role-based access in the database itself with Firestore Security Rules.

## Scope

- Web application (desktop and mobile browsers).
- Firebase Authentication (email/password) and Cloud Firestore.
- Five modules: User Management, Organization Management, Room and Facilities
  Management, Event Management, Event Registration and Attendance.
- Real-time updates, search and filtering, CSV export of participant and attendance lists,
  and a Query Lab page that runs sample Firestore queries for the demonstration.

## Limitations

- Deleting a user removes the Firestore profile; deleting the Firebase Auth account itself
  requires the Admin SDK (Firebase Console or a Cloud Function).
- Firebase Storage (posters) and Cloud Messaging (push notifications) are not included;
  new Firebase projects need the paid Blaze plan for Storage.
- Firestore has no full-text search: text search uses prefix queries on lower-cased
  fields plus in-page filtering.
- Time zones follow each user's browser; the campus is assumed to use one time zone.

## Target users

| Role | Who | Main responsibility |
|---|---|---|
| Administrator | Office of Student Affairs staff | Manage all records; approve events and reservations; assign roles |
| Organization Officer | Organization presidents/secretaries | Manage their organization, events and room requests; record attendance |
| Student | Any enrolled student | Browse approved events, register, cancel, view own attendance |

## Proposed features

- Account registration, login, logout, password reset and change, profile editing.
- First registered account becomes Administrator; admins assign roles and deactivate users.
- Organizations: create, view, update, delete, search, filter by category/status, adviser
  and officer assignment.
- Rooms: create, view, update, delete, filter by type/status/capacity, equipment list,
  daily availability view.
- Events: draft, submit (auto-creates the room request), approve/reject with reasons,
  cancel, mark completed, filter by status/organization/date.
- Reservations: request, live conflict warning, transactional approval, reject, cancel.
- Registration: browse approved events, register, cancel, re-register; staff participant
  lists with CSV export.
- Attendance: per-event list, present/late/absent, quick check-in by student ID, close-out,
  attendance rate, CSV export.
- Dashboard per role, including a room schedule timeline.

## Technology stack

| Layer | Choice |
|---|---|
| Front end | React 19, TypeScript, Vite, React Router |
| Styling | Tailwind CSS 4, Lucide icons, Lexend + Source Sans 3 fonts |
| Authentication | Firebase Authentication (Email/Password) |
| Database | Cloud Firestore with Security Rules and composite indexes |
| Hosting (optional) | Firebase Hosting |
