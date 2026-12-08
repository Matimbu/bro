import { useState } from 'react'
import '@fontsource/fira-code/400.css' // only the Query lab shows code
import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore'
import { CheckCircle2, Lock, Play, ShieldX, TerminalSquare } from 'lucide-react'
import { useMe, ROLE_LABEL } from '../auth/AuthProvider'
import { fdb } from '../lib/firebase'
import { useOrganizations, useRooms } from '../lib/queries'
import { Badge, Button, Card, Field, Input, PageHeader, Select, cx } from '../components/ui'
import { todayISO } from '../lib/validation'
import type { Role } from '../lib/types'

interface Result {
  rows: DocumentData[]
  ms: number
  count?: number
  error?: string
  code?: string
}

interface Preset {
  id: string
  title: string
  kind: 'query' | 'rule-test'
  about: string
  /** Roles the security rules allow; others should be denied. */
  allowed: Role[]
  code: (p: Record<string, string>) => string
  params?: { key: string; label: string; type: 'text' | 'number' | 'date' | 'room' | 'org'; initial: string }[]
  run: (p: Record<string, string>, uid: string) => Promise<{ rows: DocumentData[]; count?: number }>
}

const rows = (s: Awaited<ReturnType<typeof getDocs>>) => ({ rows: s.docs.map((d) => ({ _id: d.id, ...(d.data() as DocumentData) })) })

const PRESETS: Preset[] = [
  {
    id: 'upcoming',
    title: 'Upcoming approved events',
    kind: 'query',
    about: 'Equality + range filter + two-field ordering. Served by the composite index (status, date, startTime).',
    allowed: ['admin', 'officer', 'student'],
    params: [{ key: 'from', label: 'From date', type: 'date', initial: todayISO() }],
    code: (p) => `query(collection(db, "events"),
  where("status", "==", "approved"),
  where("date", ">=", "${p.from}"),
  orderBy("date"), orderBy("startTime"), limit(20))`,
    run: async (p) => rows(await getDocs(query(collection(fdb, 'events'), where('status', '==', 'approved'), where('date', '>=', p.from), orderBy('date'), orderBy('startTime'), limit(20)))),
  },
  {
    id: 'prefix',
    title: 'Search organizations by name',
    kind: 'query',
    about: 'Prefix search on a lower-cased copy of the name (nameLower), the standard Firestore text-search pattern.',
    allowed: ['admin', 'officer', 'student'],
    params: [{ key: 'term', label: 'Name starts with', type: 'text', initial: 'j' }],
    code: (p) => `const t = "${p.term.toLowerCase()}"
query(collection(db, "organizations"),
  where("nameLower", ">=", t),
  where("nameLower", "<=", t + "\\uf8ff"),
  orderBy("nameLower"))`,
    run: async (p) => {
      const t = p.term.toLowerCase()
      return rows(await getDocs(query(collection(fdb, 'organizations'), where('nameLower', '>=', t), where('nameLower', '<=', t + ''), orderBy('nameLower'))))
    },
  },
  {
    id: 'capacity',
    title: 'Available rooms that fit a crowd',
    kind: 'query',
    about: 'Equality on status, range on capacity, sorted largest first. Index: (status, capacity desc).',
    allowed: ['admin', 'officer', 'student'],
    params: [{ key: 'min', label: 'Minimum seats', type: 'number', initial: '100' }],
    code: (p) => `query(collection(db, "rooms"),
  where("status", "==", "available"),
  where("capacity", ">=", ${Number(p.min) || 0}),
  orderBy("capacity", "desc"))`,
    run: async (p) => rows(await getDocs(query(collection(fdb, 'rooms'), where('status', '==', 'available'), where('capacity', '>=', Number(p.min) || 0), orderBy('capacity', 'desc')))),
  },
  {
    id: 'org-events',
    title: 'Events of one organization (relationship)',
    kind: 'query',
    about: 'Follows the organizationId reference from events to organizations — a one-to-many relationship.',
    allowed: ['admin', 'officer'],
    params: [{ key: 'org', label: 'Organization', type: 'org', initial: '' }],
    code: (p) => `query(collection(db, "events"),
  where("organizationId", "==", "${p.org || '<orgId>'}"),
  orderBy("date"), orderBy("startTime"))`,
    run: async (p) => rows(await getDocs(query(collection(fdb, 'events'), where('organizationId', '==', p.org), orderBy('date'), orderBy('startTime')))),
  },
  {
    id: 'room-day',
    title: 'Bookings for a room on a day',
    kind: 'query',
    about: 'Used for conflict checks before a request is submitted.',
    allowed: ['admin', 'officer'],
    params: [
      { key: 'room', label: 'Room', type: 'room', initial: '' },
      { key: 'date', label: 'Date', type: 'date', initial: todayISO() },
    ],
    code: (p) => `query(collection(db, "reservations"),
  where("roomId", "==", "${p.room || '<roomId>'}"),
  where("date", "==", "${p.date}"),
  where("status", "in", ["pending", "approved"]))`,
    run: async (p) => rows(await getDocs(query(collection(fdb, 'reservations'), where('roomId', '==', p.room), where('date', '==', p.date), where('status', 'in', ['pending', 'approved'])))),
  },
  {
    id: 'mine',
    title: 'My registrations',
    kind: 'query',
    about: 'Students may only read registrations where userId equals their own uid — the query must say so or the rules reject it.',
    allowed: ['admin', 'officer', 'student'],
    code: () => `query(collection(db, "registrations"),
  where("userId", "==", auth.currentUser.uid),
  orderBy("eventDate"))`,
    run: async (_p, uid) => rows(await getDocs(query(collection(fdb, 'registrations'), where('userId', '==', uid), orderBy('eventDate')))),
  },
  {
    id: 'count',
    title: 'Count pending events (aggregation)',
    kind: 'query',
    about: 'Server-side count() aggregation — no documents are downloaded. Students are denied because pending events are not visible to them.',
    allowed: ['admin', 'officer'],
    code: () => `getCountFromServer(query(collection(db, "events"),
  where("status", "==", "pending")))`,
    run: async () => {
      const c = await getCountFromServer(query(collection(fdb, 'events'), where('status', '==', 'pending')))
      return { rows: [], count: c.data().count }
    },
  },
  {
    id: 'read-users',
    title: 'Read every user profile',
    kind: 'rule-test',
    about: 'Only Administrators may list user accounts. Officers and Students should be denied by the rules.',
    allowed: ['admin'],
    code: () => `getDocs(collection(db, "users"))`,
    run: async () => rows(await getDocs(query(collection(fdb, 'users'), limit(25)))),
  },
  {
    id: 'self-promote',
    title: 'Try to make myself an Administrator',
    kind: 'rule-test',
    about: 'Users may edit their own profile but never their role. This write should always be denied for non-admins.',
    allowed: ['admin'],
    code: () => `updateDoc(doc(db, "users", auth.currentUser.uid), { role: "admin" })`,
    run: async (_p, uid) => {
      await updateDoc(doc(fdb, 'users', uid), { role: 'admin' })
      return { rows: [{ result: 'Write accepted' }] }
    },
  },
  {
    id: 'read-pending',
    title: 'Read draft & pending events',
    kind: 'rule-test',
    about: 'Students only see approved or completed events. Asking for pending ones should be denied.',
    allowed: ['admin', 'officer'],
    code: () => `getDocs(query(collection(db, "events"),
  where("status", "in", ["draft", "pending"])))`,
    run: async () => rows(await getDocs(query(collection(fdb, 'events'), where('status', 'in', ['draft', 'pending'])))),
  },
]

function display(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'object' && v && 'toDate' in v && typeof (v as { toDate: unknown }).toDate === 'function') return (v as { toDate: () => Date }).toDate().toLocaleString()
  if (Array.isArray(v)) return v.map(display).join(', ')
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export default function QueryLab() {
  const { role, uid } = useMe()
  const rooms = useRooms()
  const orgs = useOrganizations()
  const [active, setActive] = useState(PRESETS[0].id)
  const preset = PRESETS.find((p) => p.id === active)!
  const [params, setParams] = useState<Record<string, Record<string, string>>>({})
  const p = { ...Object.fromEntries((preset.params ?? []).map((x) => [x.key, x.initial])), ...(params[preset.id] ?? {}) }
  if (preset.params?.some((x) => x.type === 'room') && !p.room && rooms.data[0]) p.room = rooms.data[0].id
  if (preset.params?.some((x) => x.type === 'org') && !p.org && orgs.data[0]) p.org = orgs.data[0].id
  const [result, setResult] = useState<Record<string, Result>>({})
  const [running, setRunning] = useState(false)
  const r = result[preset.id]
  const expectAllowed = role ? preset.allowed.includes(role) : false

  async function run() {
    setRunning(true)
    const t0 = performance.now()
    try {
      const out = await preset.run(p, uid)
      setResult((s) => ({ ...s, [preset.id]: { rows: out.rows, count: out.count, ms: Math.round(performance.now() - t0) } }))
    } catch (e) {
      const code = (e as { code?: string }).code ?? ''
      setResult((s) => ({ ...s, [preset.id]: { rows: [], ms: Math.round(performance.now() - t0), error: e instanceof Error ? e.message : String(e), code } }))
    } finally {
      setRunning(false)
    }
  }

  const cols = r?.rows.length ? Array.from(new Set(r.rows.flatMap((x) => Object.keys(x)))).filter((k) => !['createdAt', 'updatedAt', 'titleLower', 'nameLower', 'description'].includes(k)).slice(0, 7) : []
  const denied = r?.code === 'permission-denied'

  return (
    <>
      <PageHeader
        title="Query lab"
        description={<>Run real Cloud Firestore queries as <strong className="text-ink">{role ? ROLE_LABEL[role] : '—'}</strong> and watch the security rules allow or deny them. Sign in with another role to compare.</>}
      />
      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <Card className="h-fit p-2">
          {(['query', 'rule-test'] as const).map((kind) => (
            <div key={kind} className="mb-2 last:mb-0">
              <p className="px-3 pt-2 pb-1 text-[11.5px] font-semibold tracking-[0.08em] text-muted uppercase">{kind === 'query' ? 'Queries' : 'Access tests'}</p>
              <ul>
                {PRESETS.filter((x) => x.kind === kind).map((x) => {
                  const ok = role ? x.allowed.includes(role) : false
                  return (
                    <li key={x.id}>
                      <button
                        type="button"
                        onClick={() => setActive(x.id)}
                        aria-current={active === x.id}
                        className={cx('flex w-full cursor-pointer items-center gap-2 rounded-[10px] px-3 py-2 text-left text-[14px] pointer-coarse:min-h-11 transition-colors duration-150', active === x.id ? 'bg-brand-50 font-semibold text-brand-800' : 'text-ink-2 hover:bg-slate-50')}
                      >
                        <span className="flex-1">{x.title}</span>
                        {!ok && <Lock className="size-3.5 text-slate-400" aria-label="Denied for your role" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </Card>

        <div className="min-w-0 space-y-5">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[18px] font-semibold">{preset.title}</h2>
                <p className="mt-1 text-[14.5px] text-muted">{preset.about}</p>
              </div>
              <Badge tone={expectAllowed ? 'success' : 'danger'}>{expectAllowed ? 'Allowed for your role' : 'Should be denied for your role'}</Badge>
            </div>
            {preset.params && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {preset.params.map((x) => (
                  <Field key={x.key} label={x.label} htmlFor={`p-${x.key}`}>
                    {x.type === 'room' || x.type === 'org' ? (
                      <Select id={`p-${x.key}`} value={p[x.key]} onChange={(e) => setParams((s) => ({ ...s, [preset.id]: { ...p, [x.key]: e.target.value } }))}>
                        {(x.type === 'room' ? rooms.data : orgs.data).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                      </Select>
                    ) : (
                      <Input id={`p-${x.key}`} type={x.type} value={p[x.key]} onChange={(e) => setParams((s) => ({ ...s, [preset.id]: { ...p, [x.key]: e.target.value } }))} />
                    )}
                  </Field>
                ))}
              </div>
            )}
            <pre className="mt-4 overflow-x-auto rounded-lg bg-zinc-900 p-4 font-mono text-[12.5px] leading-relaxed text-zinc-100"><code>{preset.code(p)}</code></pre>
            <div className="mt-4 flex items-center gap-3">
              <Button icon={Play} onClick={run} loading={running}>Run against Firestore</Button>
              {r && !r.error && <span className="tnum text-[13.5px] text-muted">{r.count ?? r.rows.length} {r.count !== undefined ? 'counted' : r.rows.length === 1 ? 'document' : 'documents'} · {r.ms} ms</span>}
            </div>
          </Card>

          {r && (
            <Card>
              {r.error ? (
                <div className={cx('flex gap-3 p-5', denied ? 'bg-red-50/60' : '')}>
                  <ShieldX className={cx('mt-0.5 size-5 shrink-0', denied ? 'text-red-700' : 'text-amber-700')} aria-hidden />
                  <div>
                    <p className="font-semibold">{denied ? 'Denied by Firestore security rules' : 'Query failed'}</p>
                    <p className="mt-0.5 font-mono text-[12.5px] break-all text-muted">{r.code || 'error'}: {r.error}</p>
                    {denied && !expectAllowed && <p className="mt-2 flex items-center gap-1.5 text-[14px] font-semibold text-emerald-800"><CheckCircle2 className="size-4" aria-hidden />This is the expected result for your role — the rules are working.</p>}
                    {r.code === 'failed-precondition' && <p className="mt-2 text-[14px]">A composite index is missing. Run <code className="font-mono">npm run deploy:rules</code> (deploys firestore.indexes.json).</p>}
                  </div>
                </div>
              ) : r.count !== undefined ? (
                <div className="p-5">
                  <p className="text-[13.5px] font-semibold text-muted">Result</p>
                  <p className="tnum text-[32px] font-bold">{r.count}</p>
                </div>
              ) : r.rows.length === 0 ? (
                <div className="flex items-center gap-3 p-5 text-muted"><TerminalSquare className="size-5" aria-hidden />Query succeeded and returned no documents.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13.5px]">
                    <thead>
                      <tr>{cols.map((c) => <th key={c} className="border-b border-line bg-slate-50/70 px-4 py-2 font-mono text-[12px] font-semibold whitespace-nowrap text-muted">{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {r.rows.map((row, i) => (
                        <tr key={i}>
                          {cols.map((c) => <td key={c} className={cx('max-w-[240px] truncate border-b border-line px-4 py-2', c === '_id' && 'font-mono text-[12px] text-muted')}>{display(row[c])}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
