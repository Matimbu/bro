import { useId } from 'react'
import { ALL_PROGRAMS, PROGRAM_GROUPS, programValue, yearsFor } from '../lib/campus'
import { Field, Select, cx } from './ui'

/** Program / strand picked from the school's list (grouped like the official page). */
export function ProgramField({ value, onChange, className, required }: { value: string; onChange: (v: string) => void; className?: string; required?: boolean }) {
  const id = useId()
  const legacy = value && !ALL_PROGRAMS.includes(value) ? value : ''
  return (
    <Field label="Program / strand" htmlFor={id} className={className} required={required}>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select your program</option>
        {legacy && <option value={legacy}>{legacy}</option>}
        {PROGRAM_GROUPS.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.programs.map((p) => (
              <option key={p.code} value={programValue(p)}>
                {p.code === 'Staff' ? p.name : `${p.name} (${p.code})`}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
    </Field>
  )
}

/** Year level as one-tap chips; only the levels that fit the chosen program are shown. */
export function YearLevelField({ value, program, onChange, className }: { value: string; program: string; onChange: (v: string) => void; className?: string }) {
  const labelId = useId()
  const options = yearsFor(program)
  if (value && !options.includes(value)) options.push(value)
  return (
    <div className={cx('space-y-1.5', className)}>
      <p id={labelId} className="text-[13px] font-semibold text-ink-2">
        Year level
      </p>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-1.5">
        {options.map((y) => {
          const on = value === y
          return (
            <button
              key={y}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? '' : y)}
              className={cx(
                'inline-flex h-9 cursor-pointer items-center rounded-full border px-3.5 text-[13.5px] font-semibold transition-colors duration-150 pointer-coarse:h-11',
                on ? 'border-brand-700 bg-brand-700 text-white' : 'border-line-strong bg-white text-ink-2 hover:bg-zinc-50',
              )}
            >
              {y}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** When the program changes, drop a year level that no longer fits (e.g. Grade 11 after picking BSIT). */
export function fitYear(program: string, year: string) {
  return year && !yearsFor(program).includes(year) ? '' : year
}
