import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { fdb } from '../lib/firebase'
import { lengthBetween, required, isEmail, clean, type Errors } from '../lib/validation'
import type { Organization } from '../lib/types'

export const orgsCol = () => collection(fdb, 'organizations')

export type OrgInput = Pick<
  Organization,
  'name' | 'acronym' | 'category' | 'description' | 'adviserName' | 'adviserEmail' | 'president' | 'status' | 'officerIds'
> & { officerNames: string[] }

export function validateOrg(v: OrgInput): Errors<OrgInput> {
  return clean({
    name: required(v.name, 'Organization name') ?? lengthBetween(v.name, 2, 120, 'Organization name'),
    acronym: required(v.acronym, 'Acronym') ?? lengthBetween(v.acronym, 1, 20, 'Acronym'),
    category: required(v.category, 'Category'),
    description: lengthBetween(v.description, 0, 2000, 'Description'),
    adviserName: required(v.adviserName, 'Adviser') ?? lengthBetween(v.adviserName, 2, 120, 'Adviser'),
    adviserEmail: v.adviserEmail && !isEmail(v.adviserEmail) ? 'Enter a valid email.' : undefined,
    president: lengthBetween(v.president, 0, 120, 'President'),
  })
}

const normalize = (v: OrgInput) => ({
  ...v,
  name: v.name.trim(),
  nameLower: v.name.trim().toLowerCase(),
  acronym: v.acronym.trim().toUpperCase(),
  description: v.description.trim(),
  adviserName: v.adviserName.trim(),
  adviserEmail: (v.adviserEmail ?? '').trim().toLowerCase(),
  president: v.president.trim(),
})

export async function createOrganization(v: OrgInput, createdBy: string) {
  const ref = await addDoc(orgsCol(), {
    ...normalize(v),
    createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return ref.id
}

export async function updateOrganization(id: string, v: Partial<OrgInput> & Pick<OrgInput, 'name'>, isAdmin: boolean) {
  const data: Record<string, unknown> = { ...normalize(v as OrgInput), updatedAt: serverTimestamp() }
  if (!isAdmin) {
    // only administrators re-assign officers
    delete data.officerIds
    delete data.officerNames
  }
  await updateDoc(doc(fdb, 'organizations', id), data)
}

/** Refuses to delete an organization that still owns events (keeps references intact). */
export async function deleteOrganization(id: string) {
  const count = await getCountFromServer(query(collection(fdb, 'events'), where('organizationId', '==', id)))
  if (count.data().count > 0) {
    throw new Error(`This organization still has ${count.data().count} event(s). Delete or reassign them first, or set the status to Inactive.`)
  }
  await deleteDoc(doc(fdb, 'organizations', id))
}
