# Live Demonstration Script and Testing Checklist

Prepare three accounts before presenting (use different browsers or a private window):

| Account | How to get it |
|---|---|
| Administrator | The **first** account ever registered in the project |
| Organization Officer | Register, then the Administrator sets the role on **Users & roles** |
| Student | Register normally |

Keep the Firebase Console open on **Firestore Database → Data** in another tab.

## Required live demonstration (section VIII)

| # | Step | Where in CEFMS | What to point out |
|---|---|---|---|
| 1 | Log in as the officer | Login page | Role shown in the sidebar; Users page is hidden |
| 2 | Create an organization | Organizations → **New organization** | Officer is added to `officerIds` automatically |
| 3 | Use or add a room | Rooms (admin can add; or **Load sample rooms** on the admin dashboard) | Capacity, equipment, status |
| 4 | Create an event | Events → **New event** | Venue capacity check; live "room is free" / conflict note |
| 5 | Submit and approve the room reservation | Officer: **Create & submit** (creates the reservation). Admin: Reservations → **Approve** | Approval is a transaction on `roomSchedules`; try approving an overlapping request to show it is blocked |
| 6 | Approve the event | Admin: Events → Pending → **Approve** | Approval refuses if the room reservation is not approved first |
| 7 | Log in as a student and register | Event registration → **Register** | Registration document ID is `<eventId>_<uid>`; register twice is impossible |
| 8 | Record attendance | Officer or admin: Attendance → **Present**, or Quick check-in by student ID | Student sees it under My registrations |
| 9 | Show the records in Firebase Console | `organizations`, `rooms`, `events`, `reservations`, `roomSchedules`, `registrations`, `attendance` | IDs in the app (event detail shows `events/<id> → reservations/<id>`) match the console |
| 10 | Demonstrate queries and access restrictions | **Query lab** as student, then as admin | Student: "Read every user profile" and "make myself Administrator" are **denied by rules**; admin: allowed |

## Testing evidence to capture (section V.4)

### Application screenshots
- [ ] Login and registration pages
- [ ] Dashboard for each role (admin, officer, student)
- [ ] Each module page: Users, Organizations, Rooms, Events, Reservations, Registration, Attendance

### CRUD operation results
| Collection | Create | Read | Update | Delete |
|---|---|---|---|---|
| users | Register | Users page | Change role / edit profile | Delete profile |
| organizations | New organization | List, search, filter | Edit | Delete (admin) |
| rooms | Add room | List, detail, availability | Edit, change status | Delete (admin) |
| events | New event | List, filters | Edit, submit, approve, cancel, complete | Delete |
| reservations | Request a room / submit event | List by status | Approve, reject, cancel | (admin, console) |
| registrations | Register | My registrations, participants | Cancel / register again | (admin) |
| attendance | Mark present | Attendance list | Change status | Clear (undo button) |

### Firebase Console screenshots
- [ ] Authentication → Users (the three accounts)
- [ ] Firestore → each collection with a sample document open
- [ ] Firestore → Indexes (composite indexes built)
- [ ] Firestore → Rules (deployed rules)

### Authentication and security rules evidence
- [ ] Query lab results as Student showing **Denied by Firestore security rules** for:
  read all users, read pending events, self-promotion to admin
- [ ] Same tests as Administrator showing success
- [ ] Opening `/users` as a Student shows **Access restricted**
- [ ] Deactivated user is blocked after an admin deactivates them
- [ ] Optional: Firestore Rules Playground in the console — simulate `get /users/<otherUid>` as a student (denied)

### Data validation evidence
- [ ] Event form: end time before start time → "End time must be after the start time."
- [ ] Event form: expected participants above room capacity → error
- [ ] Room form: capacity 0 → error
- [ ] Organization form: missing adviser → error
- [ ] Approving an overlapping reservation → "Blocked: overlapping booking"

### Sample queries and results
Run each **Query lab** preset and screenshot the code and the result table:
upcoming approved events, organization prefix search, available rooms by capacity,
events of one organization, bookings for a room on a day, my registrations, count of
pending events.

## Challenges and solutions (talking points)

| Challenge | Solution |
|---|---|
| Two admins could approve overlapping bookings at the same time | Per-room, per-day `roomSchedules` document updated inside a Firestore transaction |
| Students must not see unapproved events | Rule allows reads only when `status in [approved, completed]`; the student query filters on status so Firestore can prove it |
| A student could register twice | Registration ID is `<eventId>_<uid>`; the rule checks the ID matches |
| Nobody can be the first administrator | `meta/bootstrap` — the first account becomes admin in one atomic batch; later accounts are students |
| No full-text search in Firestore | Lower-cased `nameLower`/`titleLower` fields for prefix queries plus in-page filtering |
| Users editing their own role | Rule blocks changes to `role`, `status`, `email` on self-updates |
