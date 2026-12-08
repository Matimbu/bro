// Category colors, one per module — the way calendar apps color-code event types.
// Flat tints only (no gradients); the single action color is the teal `brand` scale.
// Class strings are written out in full so Tailwind can find them.
import {
  Building2,
  CalendarCheck2,
  CalendarDays,
  ClipboardCheck,
  DatabaseZap,
  DoorOpen,
  LayoutDashboard,
  Ticket,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'

export type ToneName = 'teal' | 'orange' | 'amber' | 'blue' | 'emerald' | 'rose' | 'sky' | 'slate'

export interface ToneClasses {
  /** tinted icon tile */
  tile: string
  /** soft background for the active nav row */
  soft: string
  /** accent text */
  text: string
  /** solid fill with white icon (active state, data marks) */
  solid: string
  /** bar / dot color */
  bar: string
}

export const TONES: Record<ToneName, ToneClasses> = {
  teal: { tile: 'bg-teal-100 text-teal-800', soft: 'bg-teal-50', text: 'text-teal-700', solid: 'bg-teal-700 text-white', bar: 'bg-teal-600' },
  orange: { tile: 'bg-orange-100 text-orange-700', soft: 'bg-orange-50', text: 'text-orange-700', solid: 'bg-orange-600 text-white', bar: 'bg-orange-500' },
  amber: { tile: 'bg-amber-100 text-amber-800', soft: 'bg-amber-50', text: 'text-amber-800', solid: 'bg-amber-500 text-amber-950', bar: 'bg-amber-400' },
  blue: { tile: 'bg-blue-100 text-blue-700', soft: 'bg-blue-50', text: 'text-blue-700', solid: 'bg-blue-600 text-white', bar: 'bg-blue-500' },
  emerald: { tile: 'bg-emerald-100 text-emerald-800', soft: 'bg-emerald-50', text: 'text-emerald-700', solid: 'bg-emerald-600 text-white', bar: 'bg-emerald-500' },
  rose: { tile: 'bg-rose-100 text-rose-700', soft: 'bg-rose-50', text: 'text-rose-700', solid: 'bg-rose-600 text-white', bar: 'bg-rose-500' },
  sky: { tile: 'bg-sky-100 text-sky-800', soft: 'bg-sky-50', text: 'text-sky-700', solid: 'bg-sky-600 text-white', bar: 'bg-sky-500' },
  slate: { tile: 'bg-zinc-200 text-zinc-700', soft: 'bg-zinc-100', text: 'text-zinc-700', solid: 'bg-zinc-800 text-white', bar: 'bg-zinc-500' },
}

export interface ModuleInfo {
  label: string
  icon: LucideIcon
  tone: ToneName
}

export const MODULES: Record<string, ModuleInfo> = {
  '/': { label: 'Dashboard', icon: LayoutDashboard, tone: 'teal' },
  '/events': { label: 'Events', icon: CalendarDays, tone: 'orange' },
  '/reservations': { label: 'Reservations', icon: CalendarCheck2, tone: 'amber' },
  '/organizations': { label: 'Organizations', icon: Building2, tone: 'blue' },
  '/rooms': { label: 'Rooms', icon: DoorOpen, tone: 'emerald' },
  '/users': { label: 'Users & roles', icon: Users, tone: 'slate' },
  '/registration': { label: 'Registration', icon: Ticket, tone: 'rose' },
  '/attendance': { label: 'Attendance', icon: ClipboardCheck, tone: 'sky' },
  '/queries': { label: 'Query lab', icon: DatabaseZap, tone: 'slate' },
  '/profile': { label: 'Profile', icon: UserRound, tone: 'teal' },
}

export const moduleFor = (pathname: string): ModuleInfo | undefined =>
  MODULES[pathname] ?? MODULES['/' + pathname.split('/')[1]]
