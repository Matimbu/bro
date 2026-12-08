import { useMemo, useState } from 'react'
import { collection, orderBy, query, where } from 'firebase/firestore'
import { Building2, Mail, Pencil, Plus, Trash2, UserRoundCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useMe } from '../auth/AuthProvider'
import { fdb } from '../lib/firebase'
import { useLiveQuery } from '../lib/hooks'
import { useEvents, useUsers } from '../lib/queries'
import { createOrganization, deleteOrganization, updateOrganization, validateOrg, type OrgInput } from '../services/organizations'
import { useConfirm } from '../components/confirm'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  IconButton,
  Modal,
  PageHeader,
  SearchInput,
  Select,
  SkeletonRows,
  StatusBadge,
  Textarea,
  TextField,
  cx,
} from '../components/ui'
import { errMessage } from '../lib/format'
import { ORG_CATEGORIES, type Organization, type OrgStatus } from '../lib/types'

export default function Organizations() {
  const { isAdmin, isOfficer, isStaff, uid } = useMe()
  const confirm = useConfirm()
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState<'' | OrgStatus>('')
  const [q, setQ] = useState('')
  const [mineOnly, setMineOnly] = useState(false)
  const [editing, setEditing] = useState<Organization | 'new' | null>(null)
  const events = useEvents(isStaff)

  // Category filter runs as a Firestore query (index: category + nameLower).
  const orgsQuery = category
    ? query(collection(fdb, 'organizations'), where('category', '==', category), orderBy('nameLower'))
    : query(collection(fdb, 'organizations'), orderBy('nameLower'))
  const orgs = useLiveQuery<Organization>(orgsQuery, `orgs:${category}`)

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    return orgs.data.filter(
      (o) =>
        (!status || o.status === status) &&
        (!mineOnly || o.officerIds?.includes(uid)) &&
        (!t || o.nameLower.includes(t) || o.acronym.toLowerCase().includes(t) || o.adviserName.toLowerCase().includes(t) || o.president.toLowerCase().includes(t)),
    )
  }, [orgs.data, q, status, mineOnly, uid])

  const eventCount = (id: string) => events.data.filter((e) => e.organizationId === id).length
  const canEdit = (o: Organization) => isAdmin || (isOfficer && o.officerIds?.includes(uid))

  return (
    <>
      <PageHeader
        title="Organizations"
        description={isStaff ? 'Student organizations, their advisers and officers. Officers manage the organizations they belong to.' : 'Browse recognized student organizations on campus.'}
        actions={isStaff && <Button icon={Plus} onClick={() => setEditing('new')}>New organization</Button>}
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center">
          <SearchInput value={q} onChange={setQ} placeholder="Search name, acronym, adviser…" className="md:max-w-xs md:flex-1" label="Search organizations" />
          <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="md:w-48">
            <option value="">All categories</option>
            {ORG_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as OrgStatus | '')} className="md:w-40">
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </Select>
          {isOfficer && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[14px] font-semibold text-ink-2 md:ml-auto md:min-h-0 md:pointer-coarse:min-h-11">
              <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} className="size-4 accent-brand-700" />
              Only mine
            </label>
          )}
        </div>
        {orgs.error && <div className="p-4"><ErrorNote>{orgs.error}</ErrorNote></div>}
        {orgs.loading ? (
          <SkeletonRows />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={orgs.data.length ? 'No organizations match' : 'No organizations yet'}
            body={orgs.data.length ? 'Clear a filter or try another search.' : isStaff ? 'Create the first organization to start planning events.' : 'Organizations will appear once officers register them.'}
            action={isStaff && !orgs.data.length && <Button icon={Plus} onClick={() => setEditing('new')}>New organization</Button>}
          />
        ) : (
          <ul className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((o) => (
              <li key={o.id} className="flex flex-col rounded-[14px] border border-line bg-white p-5 transition-[border-color,box-shadow] duration-150 hover:border-brand-200 hover:shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-brand-50 text-[12px] font-bold tracking-tight text-brand-800">
                    {o.acronym.slice(0, 4)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[16px] leading-snug font-semibold">{o.name}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge tone="info">{o.category}</Badge>
                      <StatusBadge status={o.status} short />
                      {o.officerIds?.includes(uid) && <Badge tone="brand">You're an officer</Badge>}
                    </div>
                  </div>
                </div>
                {o.description && <p className="mt-3 line-clamp-2 text-[14.5px] text-ink-2">{o.description}</p>}
                <dl className="mt-4 grid grid-cols-2 gap-3 text-[13.5px]">
                  <div>
                    <dt className="text-muted">Adviser</dt>
                    <dd className="font-semibold">{o.adviserName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">President</dt>
                    <dd className="font-semibold">{o.president || '—'}</dd>
                  </div>
                  {isStaff && (
                    <div>
                      <dt className="text-muted">Officers</dt>
                      <dd className="truncate font-semibold" title={(o.officerNames ?? []).join(', ')}>{o.officerNames?.length ? o.officerNames.join(', ') : `${o.officerIds?.length ?? 0}`}</dd>
                    </div>
                  )}
                  {isStaff && (
                    <div>
                      <dt className="text-muted">Events</dt>
                      <dd className="tnum font-semibold">{eventCount(o.id)}</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-auto flex items-center justify-between pt-4">
                  {o.adviserEmail ? (
                    <a href={`mailto:${o.adviserEmail}`} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-brand-700 hover:text-brand-800 pointer-coarse:min-h-11">
                      <Mail className="size-3.5" aria-hidden /> Email adviser
                    </a>
                  ) : <span />}
                  <div className="flex">
                    {canEdit(o) && <IconButton icon={Pencil} label={`Edit ${o.name}`} onClick={() => setEditing(o)} />}
                    {isAdmin && (
                      <IconButton
                        icon={Trash2}
                        tone="danger"
                        label={`Delete ${o.name}`}
                        onClick={async () => {
                          const ok = await confirm({
                            title: `Delete ${o.name}?`,
                            body: 'The organization record is removed permanently. Organizations that still own events cannot be deleted.',
                            confirmLabel: 'Delete',
                            tone: 'danger',
                          })
                          if (ok === null) return
                          try {
                            await deleteOrganization(o.id)
                            toast.success('Organization deleted')
                          } catch (e) {
                            toast.error(errMessage(e))
                          }
                        }}
                      />
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {editing && <OrgForm org={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function OrgForm({ org, onClose }: { org: Organization | null; onClose: () => void }) {
  const { isAdmin, uid, profile } = useMe()
  const users = useUsers(isAdmin)
  const officers = users.data.filter((u) => u.role === 'officer' || u.role === 'admin')
  const [v, setV] = useState<OrgInput>(
    org
      ? { name: org.name, acronym: org.acronym, category: org.category, description: org.description, adviserName: org.adviserName, adviserEmail: org.adviserEmail ?? '', president: org.president, status: org.status, officerIds: org.officerIds ?? [], officerNames: org.officerNames ?? [] }
      : { name: '', acronym: '', category: 'Academic', description: '', adviserName: '', adviserEmail: '', president: '', status: 'active', officerIds: isAdmin ? [] : [uid], officerNames: isAdmin ? [] : [profile.displayName] },
  )
  const [errors, setErrors] = useState<Partial<Record<keyof OrgInput, string>>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof OrgInput) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }))

  const toggleOfficer = (id: string, name: string) =>
    setV((s) =>
      s.officerIds.includes(id)
        ? { ...s, officerIds: s.officerIds.filter((x) => x !== id), officerNames: s.officerNames.filter((n) => n !== name) }
        : { ...s, officerIds: [...s.officerIds, id], officerNames: [...s.officerNames, name] },
    )

  async function save() {
    const errs = validateOrg(v)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      if (org) await updateOrganization(org.id, v, isAdmin)
      else await createOrganization(v, uid)
      toast.success(org ? 'Organization updated' : 'Organization created')
      onClose()
    } catch (e) {
      toast.error(errMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={org ? `Edit ${org.name}` : 'New organization'}
      description={org ? undefined : isAdmin ? 'Assign officers so they can manage this organization.' : 'You will be listed as an officer of this organization.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy} onClick={save}>{org ? 'Save changes' : 'Create organization'}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-6">
        <TextField label="Organization name" value={v.name} onChange={set('name')} error={errors.name} required className="sm:col-span-4" placeholder="Junior Philippine Computer Society" />
        <TextField label="Acronym" value={v.acronym} onChange={set('acronym')} error={errors.acronym} required className="sm:col-span-2" placeholder="JPCS" />
        <Field label="Category" required className="sm:col-span-3" htmlFor="org-cat">
          <Select id="org-cat" value={v.category} onChange={set('category')}>
            {ORG_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Status" required className="sm:col-span-3" htmlFor="org-status">
          <Select id="org-status" value={v.status} onChange={set('status')}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </Select>
        </Field>
        <Field label="Description" className="sm:col-span-6" htmlFor="org-desc" error={errors.description} hint={`${v.description.length}/2000`}>
          <Textarea id="org-desc" rows={3} value={v.description} onChange={set('description')} placeholder="Mission, activities and who can join." />
        </Field>
        <TextField label="Adviser" value={v.adviserName} onChange={set('adviserName')} error={errors.adviserName} required className="sm:col-span-3" placeholder="Prof. Maria Santos" />
        <TextField label="Adviser email" type="email" value={v.adviserEmail} onChange={set('adviserEmail')} error={errors.adviserEmail} className="sm:col-span-3" />
        <TextField label="President" value={v.president} onChange={set('president')} error={errors.president} className="sm:col-span-6" />
        {isAdmin && (
          <Field label="Officers" className="sm:col-span-6" hint="Officers can edit this organization and create its events and room requests.">
            {officers.length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-line-strong px-3 py-3 text-[14px] text-muted">No officer accounts yet. Promote a user to Organization Officer on the Users page.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {officers.map((u) => {
                  const on = v.officerIds.includes(u.uid)
                  return (
                    <button
                      key={u.uid}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleOfficer(u.uid, u.displayName)}
                      className={cx(
                        'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[14px] font-semibold transition-colors duration-150 pointer-coarse:h-11',
                        on ? 'border-brand-700 bg-brand-50 text-brand-800' : 'border-line-strong text-ink-2 hover:bg-slate-50',
                      )}
                    >
                      {on && <UserRoundCheck className="size-4" aria-hidden />}
                      {u.displayName}
                      <span className="text-[12px] font-normal text-muted">{u.role === 'admin' ? 'Admin' : 'Officer'}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </Field>
        )}
      </div>
    </Modal>
  )
}
