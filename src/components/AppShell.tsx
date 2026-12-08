import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  Building2,
  CalendarCheck2,
  CalendarDays,
  ClipboardCheck,
  DatabaseZap,
  DoorOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Ticket,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { ROLE_LABEL, useAuth } from '../auth/AuthProvider'
import { signOut } from '../services/users'
import { projectId } from '../lib/firebase'
import type { Role } from '../lib/types'
import { Avatar, cx } from './ui'
import { ErrorBoundary } from './ErrorBoundary'
import { MODULES, TONES } from '../lib/modules'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  roles: Role[]
}
interface NavGroup {
  heading: string
  items: NavItem[]
}

const ALL: Role[] = ['admin', 'officer', 'student']
const STAFF: Role[] = ['admin', 'officer']

export const NAV: NavGroup[] = [
  { heading: '', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ALL }] },
  {
    heading: 'Manage',
    items: [
      { to: '/events', label: 'Events', icon: CalendarDays, roles: STAFF },
      { to: '/reservations', label: 'Reservations', icon: CalendarCheck2, roles: STAFF },
      { to: '/organizations', label: 'Organizations', icon: Building2, roles: ALL },
      { to: '/rooms', label: 'Rooms', icon: DoorOpen, roles: ALL },
      { to: '/users', label: 'Users & roles', icon: Users, roles: ['admin'] },
    ],
  },
  {
    heading: 'Participation',
    items: [
      { to: '/registration', label: 'Registration', icon: Ticket, roles: ALL },
      { to: '/attendance', label: 'Attendance', icon: ClipboardCheck, roles: STAFF },
    ],
  },
  { heading: 'Database', items: [{ to: '/queries', label: 'Query lab', icon: DatabaseZap, roles: ALL }] },
]

export function BrandMark({ size = 28 }: { size?: number }) {
  // Teal tile, white cap, and an orange "ticket" notch — the brand's one secondary hue.
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className="shrink-0" aria-hidden>
      <rect width="32" height="32" rx="9" fill="var(--color-brand-700)" />
      <circle cx="27" cy="5" r="3.2" fill="var(--ticket)" />
      <path d="M8 13 16 8.5l8 4.5-8 4.5L8 13Z" fill="#fff" />
      <path d="M11.5 15.6v4.1c0 1.5 2 2.8 4.5 2.8s4.5-1.3 4.5-2.8v-4.1L16 18.1l-4.5-2.5Z" fill="#fff" opacity=".75" />
    </svg>
  )
}

function useSignOut() {
  const navigate = useNavigate()
  return async () => {
    await signOut()
    toast.success('Signed out')
    navigate('/login')
  }
}

function Sidebar({ compact = false, onNavigate, material = 'glass' }: { compact?: boolean; onNavigate?: () => void; material?: 'glass' | 'glass-thick' }) {
  const { role, profile } = useAuth()
  const doSignOut = useSignOut()
  if (!role || !profile) return null
  return (
    <div className={cx('flex h-full flex-col rounded-[22px]', material)}>
      <div className={cx('flex h-16 items-center', compact ? 'justify-center' : 'gap-2.5 px-4')}>
        <BrandMark />
        {!compact && (
          <div className="leading-none">
            <p className="text-[15px] font-bold tracking-tight">CEFMS</p>
            <p className="mt-0.5 text-[11.5px] text-muted">Campus events &amp; facilities</p>
          </div>
        )}
      </div>
      <nav aria-label="Main" className={cx('flex-1 overflow-y-auto pt-2 pb-4', compact ? 'px-2' : 'px-3')}>
        {NAV.map((g, gi) => {
          const items = g.items.filter((i) => i.roles.includes(role))
          if (!items.length) return null
          return (
            <div key={gi} className={cx(gi > 0 && 'mt-5')}>
              {g.heading &&
                (compact ? (
                  <div className="mx-auto mb-2 h-px w-6 bg-zinc-900/10" aria-hidden />
                ) : (
                  <p className="mb-1 px-2.5 text-[12px] font-semibold text-muted">{g.heading}</p>
                ))}
              <ul className="space-y-0.5">
                {items.map((i) => {
                  const tone = TONES[MODULES[i.to]?.tone ?? 'teal']
                  return (
                    <li key={i.to}>
                      <NavLink
                        to={i.to}
                        end={i.to === '/'}
                        onClick={onNavigate}
                        title={compact ? i.label : undefined}
                        aria-label={compact ? i.label : undefined}
                        className={({ isActive }) =>
                          cx(
                            'flex items-center rounded-[12px] text-[14.5px] text-ink transition-[background-color,box-shadow] duration-150',
                            compact ? 'mx-auto size-11 justify-center' : 'h-10 gap-3 px-1.5 pointer-coarse:h-11',
                            isActive
                              ? 'bg-white font-semibold shadow-[0_1px_3px_rgb(17_40_38/0.10),0_0_0_0.5px_rgb(17_40_38/0.05)]'
                              : 'font-medium hover:bg-white/55',
                          )
                        }
                      >
                        <span className={cx('grid size-7 shrink-0 place-items-center rounded-[8px]', tone.solid)}>
                          <i.icon className="size-4" aria-hidden />
                        </span>
                        {!compact && i.label}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>
      <div className={cx('border-t border-zinc-900/[0.07]', compact ? 'flex flex-col items-center gap-1 py-3' : 'p-3')}>
        {compact ? (
          <>
            <NavLink to="/profile" title={`${profile.displayName}, profile`} aria-label="My profile" className="grid size-11 place-items-center rounded-full">
              <Avatar name={profile.displayName} size={32} />
            </NavLink>
            <button type="button" onClick={doSignOut} title="Sign out" aria-label="Sign out" className="grid size-11 cursor-pointer place-items-center rounded-full text-ink-2 hover:bg-white/60 hover:text-ink">
              <LogOut className="size-[18px]" aria-hidden />
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1">
              <NavLink
                to="/profile"
                onClick={onNavigate}
                className={({ isActive }) => cx('flex min-w-0 flex-1 items-center gap-2.5 rounded-[12px] p-1.5 transition-colors duration-150', isActive ? 'bg-white' : 'hover:bg-white/55')}
              >
                <Avatar name={profile.displayName} size={32} />
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold">{profile.displayName}</p>
                  <p className="truncate text-[12px] text-muted">{ROLE_LABEL[role]}</p>
                </div>
              </NavLink>
              <button type="button" onClick={doSignOut} title="Sign out" aria-label="Sign out" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-ink-2 hover:bg-white/60 hover:text-ink pointer-coarse:size-11">
                <LogOut className="size-[17px]" aria-hidden />
              </button>
            </div>
            <p className="mt-2 flex items-center gap-1.5 truncate px-1.5 text-[11.5px] text-muted" title="Connected Firebase project">
              <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
              {projectId}
            </p>
          </>
        )}
      </div>
    </div>
  )
}

/** Phone navigation drawer: modal, Esc closes, focus moves in and returns to the menu button. */
function MobileDrawer({ open, onClose, returnFocusTo }: { open: boolean; onClose: () => void; returnFocusTo: RefObject<HTMLButtonElement | null> }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('a, button')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key === 'Tab' && panel.current) {
        // keep Tab inside the drawer
        const items = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      ;(returnFocusTo.current ?? prev)?.focus()
    }
  }, [open, onClose, returnFocusTo])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <div className="absolute inset-0 bg-zinc-900/30 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={panel} className="absolute inset-y-2 left-2 w-[280px] max-w-[85vw]">
        <Sidebar material="glass-thick" onNavigate={onClose} />
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="absolute top-2.5 right-2.5 grid size-11 cursor-pointer place-items-center rounded-full text-ink-2 hover:bg-zinc-900/5"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  )
}

export function AppShell() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const menuButton = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useEffect(() => setOpen(false), [location.pathname])

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[84px_minmax(0,1fr)] lg:grid-cols-[264px_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-white px-4 py-2 font-semibold text-brand-700 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      {/* Tablet: glass icon rail. Desktop: floating glass sidebar. */}
      <aside className="sticky top-0 hidden h-dvh p-2.5 pr-0 md:block lg:hidden">
        <Sidebar compact />
      </aside>
      <aside className="sticky top-0 hidden h-dvh p-3 pr-0 lg:block">
        <Sidebar />
      </aside>

      {/* Phone: glass top bar + drawer */}
      <div className="glass sticky top-0 z-30 flex h-14 items-center gap-2 px-2 md:hidden">
        <button
          ref={menuButton}
          type="button"
          aria-label="Open navigation"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="grid size-11 cursor-pointer place-items-center rounded-full text-ink hover:bg-zinc-900/5"
        >
          <Menu className="size-5" aria-hidden />
        </button>
        <BrandMark size={26} />
        <p className="font-bold tracking-tight">CEFMS</p>
      </div>
      <MobileDrawer open={open} onClose={close} returnFocusTo={menuButton} />

      <main id="main" className="min-w-0 px-4 py-6 sm:px-6 md:px-8 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-[1200px]">
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </div>
      </main>
    </div>
  )
}

export function Centered({ children }: { children: ReactNode }) {
  return <div className="grid min-h-dvh place-items-center bg-canvas p-6">{children}</div>
}
