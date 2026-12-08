import {
  cloneElement,
  forwardRef,
  isValidElement,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { Loader2, Search, X, type LucideIcon } from 'lucide-react'
import { useLocation } from 'react-router'
import { moduleFor, TONES } from '../lib/modules'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// ---------- Buttons (iOS capsules; 44px tall on touch screens) ----------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
const variants: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900',
  secondary: 'bg-white text-ink border border-line-strong hover:bg-zinc-50',
  ghost: 'text-ink-2 hover:bg-zinc-900/5 hover:text-ink',
  danger: 'bg-white text-red-700 border border-line-strong hover:border-red-300 hover:bg-red-50',
  success: 'bg-emerald-700 text-white hover:bg-emerald-800',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md' | 'lg'
  icon?: LucideIcon
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon: Icon, loading, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  const sizes = {
    sm: 'h-8 px-3 text-[13px] gap-1.5 pointer-coarse:h-11 pointer-coarse:px-4',
    md: 'h-9 px-4 text-[14px] gap-2 pointer-coarse:h-11',
    lg: 'h-11 px-5 text-[15px] gap-2',
  }
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cx(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap',
        'transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97]',
        'disabled:pointer-events-none disabled:opacity-50',
        sizes[size],
        variants[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon && <Icon className="size-4" aria-hidden />}
      {children}
    </button>
  )
})

export function IconButton({
  icon: Icon,
  label,
  className,
  tone = 'default',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; tone?: 'default' | 'danger' }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 pointer-coarse:size-11',
        'disabled:pointer-events-none disabled:opacity-35',
        tone === 'danger' ? 'text-red-700 hover:bg-red-50 hover:text-red-800' : 'text-zinc-500 hover:bg-zinc-900/5 hover:text-ink',
        className,
      )}
      {...rest}
    >
      <Icon className="size-[18px]" aria-hidden />
    </button>
  )
}

// ---------- Form fields ----------

/**
 * Label + control + help/error text. When `htmlFor` is set, the control receives
 * `aria-describedby` (error or hint) and `aria-required` automatically.
 */
export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
  htmlFor,
}: {
  label: string
  hint?: ReactNode
  error?: string
  required?: boolean
  children: ReactNode
  className?: string
  htmlFor?: string
}) {
  const msgId = htmlFor ? `${htmlFor}-msg` : undefined
  const hasMsg = Boolean(error || hint)
  const control =
    htmlFor && isValidElement(children)
      ? cloneElement(children as ReactElement<Record<string, unknown>>, {
          'aria-describedby': hasMsg ? msgId : undefined,
          'aria-required': required || undefined,
        })
      : children
  return (
    <div className={cx('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-[13px] font-semibold text-ink-2">
        {label}
        {required && <span className="ml-0.5 text-red-700" aria-hidden>*</span>}
      </label>
      {control}
      {error ? (
        <p id={msgId} className="text-[12.5px] font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="text-[12.5px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...rest }, ref) {
    return <input ref={ref} aria-invalid={invalid || undefined} className={cx('field-input', className)} {...rest} />
  },
)

// Chevron drawn in the `muted` token color (#66666e).
const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2366666e' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")"

export function Select({ className, invalid, children, style, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={cx('field-input cursor-pointer appearance-none pr-9', className)}
      style={{ backgroundImage: CHEVRON, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', backgroundSize: '16px', ...style }}
      {...rest}
    >
      {children}
    </select>
  )
}

export function Textarea({ className, invalid, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea aria-invalid={invalid || undefined} className={cx('field-input py-2 leading-relaxed', className)} {...rest} />
}

/** Field + input wired with an id, label, required state and error in one line. */
export function TextField({
  label,
  error,
  hint,
  required,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: ReactNode }) {
  const id = useId()
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id} className={className}>
      <Input id={id} invalid={Boolean(error)} {...rest} />
    </Field>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className,
  label = 'Search',
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
  label?: string
}) {
  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="field-input pl-9"
      />
    </div>
  )
}

// ---------- Display ----------

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'
const tones: Record<Tone, string> = {
  neutral: 'bg-zinc-100 text-zinc-700',
  brand: 'bg-brand-50 text-brand-800',
  success: 'bg-emerald-50 text-emerald-800',
  warning: 'bg-amber-50 text-amber-800',
  danger: 'bg-red-50 text-red-700',
  info: 'bg-sky-50 text-sky-800',
}
const dots: Record<Tone, string> = {
  neutral: 'bg-zinc-400',
  brand: 'bg-brand-500',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  info: 'bg-sky-500',
}

export function Badge({ tone = 'neutral', children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex h-[22px] items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold whitespace-nowrap', tones[tone], className)}>
      {dot && <span className={cx('size-1.5 rounded-full', dots[tone])} aria-hidden />}
      {children}
    </span>
  )
}

const STATUS_TONE: Record<string, Tone> = {
  active: 'success',
  available: 'success',
  approved: 'success',
  registered: 'brand',
  present: 'success',
  completed: 'info',
  pending: 'warning',
  late: 'warning',
  maintenance: 'warning',
  draft: 'neutral',
  inactive: 'neutral',
  cancelled: 'neutral',
  rejected: 'danger',
  suspended: 'danger',
  unavailable: 'danger',
  absent: 'danger',
}
const STATUS_LABEL: Record<string, string> = { pending: 'Pending approval', maintenance: 'Under maintenance' }

export function StatusBadge({ status, short }: { status: string; short?: boolean }) {
  const label = (!short && STATUS_LABEL[status]) || status.charAt(0).toUpperCase() + status.slice(1)
  return (
    <Badge tone={STATUS_TONE[status] ?? 'neutral'} dot>
      {label}
    </Badge>
  )
}

/** Solid iOS grouped surface. */
export function Card({ children, className, as: As = 'section' }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' }) {
  return <As className={cx('card', className)}>{children}</As>
}

/** iOS large-title header with the module's icon square (derived from the route). */
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  const mod = moduleFor(useLocation().pathname)
  const tone = mod ? TONES[mod.tone] : null
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-3.5">
        {mod && tone && (
          <span className={cx('grid size-11 shrink-0 place-items-center rounded-[12px] shadow-[0_2px_6px_rgb(17_17_20/0.12)]', tone.solid)}>
            <mod.icon className="size-[22px]" aria-hidden />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-[28px] leading-[1.1] font-bold tracking-tight">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-[14px] text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <span className="mb-3 grid size-10 place-items-center rounded-full bg-zinc-100 text-zinc-500">
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {body && <p className="mt-0.5 max-w-sm text-[13.5px] text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-[12px] bg-red-50 px-3.5 py-2.5 text-[13.5px] text-red-800">
      {children}
    </div>
  )
}

export function InfoNote({ children, tone = 'info', icon: Icon }: { children: ReactNode; tone?: 'info' | 'warning' | 'success'; icon?: LucideIcon }) {
  const t = {
    info: 'bg-brand-50 text-brand-900',
    warning: 'bg-amber-50 text-amber-900',
    success: 'bg-emerald-50 text-emerald-900',
  }[tone]
  return (
    <div className={cx('flex gap-2.5 rounded-[12px] px-3.5 py-2.5 text-[13.5px]', t)}>
      {Icon && <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function SkeletonRows({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-line" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5">
          {Array.from({ length: cols }).map((__, j) => (
            <div key={j} className="skeleton h-3" style={{ width: j === 0 ? '28%' : `${12 + ((i + j) % 3) * 6}%` }} />
          ))}
        </div>
      ))}
    </div>
  )
}

// ---------- Tables ----------

export function Table({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-[14px]" aria-label={label}>
        {children}
      </table>
    </div>
  )
}
export const Th = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <th scope="col" className={cx('border-b border-line px-4 py-2.5 text-[12.5px] font-semibold text-muted', className)}>
    {children}
  </th>
)
export const Td = ({ children, className, colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) => (
  <td colSpan={colSpan} className={cx('border-b border-line px-4 py-3 align-middle', className)}>
    {children}
  </td>
)

// ---------- Segmented filter (iOS segmented control; toggle buttons, wraps on phones) ----------

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; count?: number }[]
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-0.5 rounded-[12px] bg-zinc-900/[0.06] p-[3px]">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            aria-pressed={on}
            type="button"
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] px-3 text-[13px] font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-200 pointer-coarse:h-11',
              on ? 'bg-white text-ink shadow-[0_1px_3px_rgb(17_17_20/0.12),0_0_0_0.5px_rgb(17_17_20/0.04)]' : 'text-ink-2 hover:text-ink',
            )}
          >
            {o.label}
            {o.count !== undefined && <span className="tnum text-[12px] font-medium text-muted">{o.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

// ---------- Modal (native <dialog> with a glass sheet: focus trap, Esc, inert background) ----------

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  const width = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' }[size]
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className={cx('glass-thick m-auto w-[calc(100%-1.5rem)] rounded-[24px] p-0 text-ink', width)}
      aria-labelledby={titleId}
    >
      {open && (
        <div className="flex max-h-[min(88dvh,860px)] flex-col">
          <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
            <div>
              <h2 id={titleId} className="text-[19px] font-bold tracking-tight">
                {title}
              </h2>
              {description && <p className="mt-0.5 text-[13.5px] text-muted">{description}</p>}
            </div>
            <IconButton icon={X} label="Close" onClick={onClose} className="-mt-1 -mr-2 bg-zinc-900/5" />
          </div>
          <div className="overflow-y-auto px-6 pt-2 pb-5">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-900/[0.08] px-6 py-3.5">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
  const tints = [
    'bg-teal-100 text-teal-800',
    'bg-orange-100 text-orange-800',
    'bg-blue-100 text-blue-800',
    'bg-rose-100 text-rose-800',
    'bg-amber-100 text-amber-900',
    'bg-emerald-100 text-emerald-800',
  ]
  const bg = tints[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % tints.length]
  return (
    <span
      aria-hidden
      className={cx('inline-grid shrink-0 place-items-center rounded-full font-semibold', bg)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {letters || '?'}
    </span>
  )
}
