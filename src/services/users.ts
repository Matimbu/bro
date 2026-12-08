import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updatePassword,
  updateProfile,
  sendPasswordResetEmail,
} from 'firebase/auth'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { fbAuth, fdb } from '../lib/firebase'
import type { Role, UserProfile, UserStatus } from '../lib/types'

/**
 * Accounts can use a plain username (e.g. "admin"). Firebase Auth needs an email,
 * so usernames are stored as "<username>@cefms.local" behind the scenes.
 */
export const USERNAME_DOMAIN = 'cefms.local'
export const toLoginEmail = (idOrEmail: string) => {
  const v = idOrEmail.trim().toLowerCase()
  return v.includes('@') ? v : `${v}@${USERNAME_DOMAIN}`
}
export const isUsername = (v: string) => /^[a-z0-9][a-z0-9._-]{2,30}$/i.test(v.trim())

export interface RegisterInput {
  displayName: string
  email: string
  password: string
  studentId?: string
  department?: string
  yearLevel?: string
}

/**
 * Creates the Firebase Auth account, then the Firestore profile.
 * The very first account in the project becomes the Administrator (meta/bootstrap);
 * everyone else starts as a Student and an Administrator assigns other roles.
 */
export async function registerAccount(input: RegisterInput): Promise<Role> {
  const email = toLoginEmail(input.email)
  const cred = await createUserWithEmailAndPassword(fbAuth, email, input.password)
  await updateProfile(cred.user, { displayName: input.displayName.trim() })
  return createProfile(cred.user.uid, { ...input, email })
}

export async function createProfile(uid: string, input: Omit<RegisterInput, 'password'>): Promise<Role> {
  const bootstrapRef = doc(fdb, 'meta', 'bootstrap')
  const isFirst = !(await getDoc(bootstrapRef)).exists()
  const role: Role = isFirst ? 'admin' : 'student'
  const profile = {
    uid,
    email: input.email.trim().toLowerCase(),
    displayName: input.displayName.trim(),
    role,
    status: 'active' as UserStatus,
    studentId: input.studentId?.trim() ?? '',
    department: input.department?.trim() ?? '',
    yearLevel: input.yearLevel?.trim() ?? '',
    phone: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
  const batch = writeBatch(fdb)
  batch.set(doc(fdb, 'users', uid), profile)
  if (isFirst) batch.set(bootstrapRef, { adminUid: uid, createdAt: serverTimestamp() })
  await batch.commit()
  return role
}

export const signIn = (emailOrUsername: string, password: string) =>
  signInWithEmailAndPassword(fbAuth, toLoginEmail(emailOrUsername), password)

export const signOut = () => fbSignOut(fbAuth)

export const resetPassword = (email: string) => sendPasswordResetEmail(fbAuth, email.trim())

export type ProfilePatch = Pick<UserProfile, 'displayName'> &
  Partial<Pick<UserProfile, 'studentId' | 'department' | 'yearLevel' | 'phone'>>

export async function updateMyProfile(uid: string, patch: ProfilePatch) {
  await updateDoc(doc(fdb, 'users', uid), { ...patch, updatedAt: serverTimestamp() })
  if (fbAuth.currentUser && fbAuth.currentUser.displayName !== patch.displayName) {
    await updateProfile(fbAuth.currentUser, { displayName: patch.displayName })
  }
}

export async function changePassword(current: string, next: string) {
  const user = fbAuth.currentUser
  if (!user?.email) throw new Error('Not signed in.')
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current))
  await updatePassword(user, next)
}

// ---------- Administrator actions ----------

export const setUserRole = (uid: string, role: Role) =>
  updateDoc(doc(fdb, 'users', uid), { role, updatedAt: serverTimestamp() })

export const setUserStatus = (uid: string, status: UserStatus) =>
  updateDoc(doc(fdb, 'users', uid), { status, updatedAt: serverTimestamp() })

export async function adminUpdateUser(uid: string, patch: Partial<UserProfile>) {
  const { id: _id, uid: _uid, createdAt: _c, ...rest } = patch
  await setDoc(doc(fdb, 'users', uid), { ...rest, updatedAt: serverTimestamp() }, { merge: true })
}

/** Removes the Firestore profile. (Deleting the Auth account itself needs the Admin SDK.) */
export const deleteUserProfile = (uid: string) => deleteDoc(doc(fdb, 'users', uid))
