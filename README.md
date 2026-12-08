# CEFMS — Campus Event and Facilities Management System

A web application for college organizations to manage organizations, reserve campus
rooms, run events through approval, register participants and record attendance.
Built with **React + TypeScript** on **Firebase Authentication** and **Cloud Firestore**.

**Live:** https://cefms.vercel.app — every push to `main` deploys automatically on Vercel.
Pull requests and other branches get their own preview URLs.

- Proposal: [docs/PROPOSAL.md](docs/PROPOSAL.md)
- Database design (collections, sample documents, relationships, rules): [docs/DATABASE-DESIGN.md](docs/DATABASE-DESIGN.md)
- Live demo script and testing checklist: [docs/DEMO-AND-TESTING.md](docs/DEMO-AND-TESTING.md)

## Modules

| Module | Page(s) | Roles |
|---|---|---|
| User Management | Login / Register, Profile, Users & roles | all / Administrator |
| Organization Management | Organizations | view: all · manage: Officer (own), Administrator |
| Room & Facilities Management | Rooms & facilities, Reservations | view: all · manage: Administrator · request: Officer |
| Event Management | Events | Officer (own organizations), Administrator |
| Event Registration & Attendance | Event registration, Attendance | register: Student · lists & attendance: Officer, Administrator |
| Extras | Dashboard (per role, room timeline), Query lab | all |

## Set up Firebase (one time)

1. Create a project at <https://console.firebase.google.com>.
2. **Build → Authentication → Get started → Email/Password → Enable.**
3. **Build → Firestore Database → Create database** (production mode, nearest region).
4. **Project settings → Your apps → Web (`</>`)** → register an app → copy the config.
5. In this folder:
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Paste the config values into `.env.local`.
6. Point the CLI at the project and deploy the security rules and indexes:
   ```powershell
   firebase use --add
   ```
   ```powershell
   npm run deploy:rules
   ```

## Run

```powershell
npm install
```
```powershell
npm run dev
```

Open <http://localhost:5180>. **The first account you register becomes the Administrator.**
On the admin dashboard, **Load sample rooms** fills the `rooms` collection with six rooms.

Other scripts: `npm run build` (typecheck + production build), `npm run deploy:hosting`
(publish to Firebase Hosting).

## Test locally with the Firebase emulators (optional)

Runs Auth and Firestore on your PC with the same `firestore.rules`; nothing touches the
real project. Needs Java 21+ on `PATH`.

```powershell
npm run emulators
```
```powershell
npm run dev:emulator
```

Open <http://localhost:5181> (app) and <http://localhost:4004> (Emulator UI, shows the
documents like the Firebase Console). Test accounts are in
[docs/EMULATOR-TEST-ACCOUNTS.md](docs/EMULATOR-TEST-ACCOUNTS.md).

## Project layout

```
firestore.rules            role-based security rules + field validation
firestore.indexes.json     composite indexes for every multi-field query
src/lib/firebase.ts        Firebase initialisation (offline cache on)
src/lib/types.ts           document types for every collection
src/lib/validation.ts      shared client-side validation
src/lib/queries.ts         real-time Firestore queries used by the pages
src/services/*.ts          one file per collection: create / update / delete / workflow
src/auth/AuthProvider.tsx  session + live profile (role) context
src/pages/*.tsx            one page per module
```
