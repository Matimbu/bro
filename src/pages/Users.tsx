import { useMemo, useState } from 'react'
import { Pencil, Trash2, UserX, UserCheck, Users as UsersIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useMe, ROLE_LABEL } from '../auth/AuthProvider'
import { useUsers } from '../lib/queries'
import { adminUpdateUser, deleteUserProfile, setUserRole, setUserStatus } from '../services/users'
import { useConfirm } from '../components/confirm'
import { Avatar, Button, Card, EmptyState, ErrorNote, IconButton, Modal, PageHeader, SearchInput, Segmented, Select, SkeletonRows, StatusBadge, Table, Td, TextField, Th } from '../components/ui'
import { errMessage, fromTs } from '../lib/format'
import { ProgramField, YearLevelField, fitYear } from '../components/CampusFields'
import type { Role, UserProfile } from '../lib/types'

type RoleFilter = 'all' | Role

export default function UsersPage() {
  const { uid } = useMe()
  const users = useUsers(true)
  const confirm = useConfirm()
  const [q, setQ] = useState('')
  const [role, setRole] = useState<RoleFilter>('all')
  const [editing, setEditing] = useState<UserProfile | null>(null)

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    return users.data.filter(
      (u) =>
        (role === 'all' || u.role === role) &&
        (!t || u.displayName.toLowerCase().includes(t) || u.email.toLowerCase().includes(t) || (u.studentId ?? '').toLowerCase().includes(t)),
    )
  }, [users.data, q, role])

  const count = (r: Role) => users.data.filter((u) => u.role === r).length

  async function changeRole(u: UserProfile, next: Role) {
    if (u.uid === uid) return toast.error('You cannot change your own role.')
    const ok = await confirm({
      title: `Make ${u.displayName} ${/^[aeiou]/i.test(ROLE_LABEL[next]) ? 'an' : 'a'} ${ROLE_LABEL[next]}?`,
      body: next === 'admin' ? 'Administrators can manage every record in the system.' : next === 'officer' ? 'Officers can create organizations, events and room requests.' : 'Students can browse and register for approved events.',
      confirmLabel: 'Change role',
    })
    if (ok === null) return
    try {
      await setUserRole(u.uid, next)
      toast.success(`${u.displayName} is now ${ROLE_LABEL[next]}`)
    } catch (e) {
      toast.error(errMessage(e))
    }
  }

  return (
    <>
      <PageHeader title="Users & roles" description="Assign roles and control who can sign in. Role changes apply instantly and are enforced by Firestore security rules." />
      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
          <Segmented<RoleFilter>
            label="Filter by role"
            value={role}
            onChange={setRole}
            options={[
              { value: 'all', label: 'All', count: users.data.length },
              { value: 'admin', label: 'Admins', count: count('admin') },
              { value: 'officer', label: 'Officers', count: count('officer') },
              { value: 'student', label: 'Students', count: count('student') },
            ]}
          />
          <SearchInput value={q} onChange={setQ} placeholder="Search name, email or ID" className="lg:w-72" label="Search users" />
        </div>
        {users.error && <div className="p-4"><ErrorNote>{users.error}</ErrorNote></div>}
        {users.loading ? (
          <SkeletonRows />
        ) : filtered.length === 0 ? (
          <EmptyState icon={UsersIcon} title="No users match" body="Try a different search or role filter." />
        ) : (
          <Table label="Users">
            <thead>
              <tr>
                <Th>User</Th>
                <Th>ID / Department</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Joined</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/60">
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar name={u.displayName} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {u.displayName} {u.uid === uid && <span className="text-[12.5px] font-normal text-muted">(you)</span>}
                        </p>
                        <p className="truncate text-[13.5px] text-muted">{u.email}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <p className="tnum">{u.studentId || '—'}</p>
                    <p className="text-[13.5px] text-muted">{u.department || '—'}</p>
                  </Td>
                  <Td>
                    <Select
                      aria-label={`Role for ${u.displayName}`}
                      value={u.role}
                      disabled={u.uid === uid}
                      onChange={(e) => changeRole(u, e.target.value as Role)}
                      className="h-9 min-h-0 w-[190px] text-[14px]"
                    >
                      <option value="student">Student</option>
                      <option value="officer">Organization Officer</option>
                      <option value="admin">Administrator</option>
                    </Select>
                  </Td>
                  <Td><StatusBadge status={u.status} /></Td>
                  <Td className="text-[13.5px] whitespace-nowrap text-muted">{fromTs(u.createdAt)}</Td>
                  <Td className="text-right whitespace-nowrap">
                    <IconButton icon={Pencil} label={`Edit ${u.displayName}`} onClick={() => setEditing(u)} />
                    <IconButton
                      icon={u.status === 'active' ? UserX : UserCheck}
                      label={u.status === 'active' ? `Deactivate ${u.displayName}` : `Reactivate ${u.displayName}`}
                      disabled={u.uid === uid}
                      onClick={async () => {
                        const next = u.status === 'active' ? 'inactive' : 'active'
                        const ok = await confirm({
                          title: next === 'inactive' ? `Deactivate ${u.displayName}?` : `Reactivate ${u.displayName}?`,
                          body: next === 'inactive' ? 'They will be signed out of every page and the database rules will refuse their reads and writes.' : 'They will regain access with their current role.',
                          confirmLabel: next === 'inactive' ? 'Deactivate' : 'Reactivate',
                          tone: next === 'inactive' ? 'danger' : 'primary',
                        })
                        if (ok === null) return
                        try {
                          await setUserStatus(u.uid, next)
                          toast.success(next === 'inactive' ? 'User deactivated' : 'User reactivated')
                        } catch (e) {
                          toast.error(errMessage(e))
                        }
                      }}
                    />
                    <IconButton
                      icon={Trash2}
                      tone="danger"
                      label={`Delete ${u.displayName}`}
                      disabled={u.uid === uid}
                      onClick={async () => {
                        const ok = await confirm({
                          title: `Delete ${u.displayName}'s profile?`,
                          body: 'This removes the user record from Firestore and cannot be undone. Their registrations stay for history. Deactivating is usually the better choice.',
                          confirmLabel: 'Delete profile',
                          tone: 'danger',
                        })
                        if (ok === null) return
                        try {
                          await deleteUserProfile(u.uid)
                          toast.success('Profile deleted')
                        } catch (e) {
                          toast.error(errMessage(e))
                        }
                      }}
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      {editing && <EditUser user={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function EditUser({ user, onClose }: { user: UserProfile; onClose: () => void }) {
  const [v, setV] = useState({
    displayName: user.displayName,
    studentId: user.studentId ?? '',
    department: user.department ?? '',
    yearLevel: user.yearLevel ?? '',
    phone: user.phone ?? '',
  })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }))
  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${user.displayName}`}
      description={user.email}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            loading={busy}
            onClick={async () => {
              if (v.displayName.trim().length < 2) return setErr('Enter a full name.')
              setBusy(true)
              try {
                await adminUpdateUser(user.uid, { ...v, displayName: v.displayName.trim() })
                toast.success('User updated')
                onClose()
              } catch (e) {
                toast.error(errMessage(e))
              } finally {
                setBusy(false)
              }
            }}
          >
            Save changes
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Full name" value={v.displayName} onChange={set('displayName')} error={err} required className="sm:col-span-2" />
        <TextField label="Student / employee ID" value={v.studentId} onChange={set('studentId')} />
        <ProgramField className="sm:col-span-2" value={v.department} onChange={(d) => setV((s) => ({ ...s, department: d, yearLevel: fitYear(d, s.yearLevel) }))} />
        <YearLevelField className="sm:col-span-2" value={v.yearLevel} program={v.department} onChange={(y) => setV((s) => ({ ...s, yearLevel: y }))} />
        <TextField label="Phone" value={v.phone} onChange={set('phone')} />
      </div>
    </Modal>
  )
}
