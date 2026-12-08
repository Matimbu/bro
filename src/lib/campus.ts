// Campus reference data used to pre-fill choices so nobody has to type them.
// Taken from the school's program list. Edit here and every form picks it up.

export interface ProgramGroup {
  level: 'shs' | 'tertiary' | 'staff'
  label: string
  /** Year levels that make sense for this group. */
  years: readonly string[]
  programs: readonly { code: string; name: string }[]
}

export const PROGRAM_GROUPS: readonly ProgramGroup[] = [
  {
    level: 'shs',
    label: 'Senior High School',
    years: ['Grade 11', 'Grade 12'],
    programs: [
      { code: 'B&E', name: 'Business and Entrepreneurship' },
      { code: 'STEM-ETM', name: 'STEM - Engineering, Technology, and Mathematics' },
      { code: 'ICT-SCPT', name: 'ICT Support and Computer Programming Technologies' },
    ],
  },
  {
    level: 'tertiary',
    label: 'Tertiary programs',
    years: ['1st year', '2nd year', '3rd year', '4th year'],
    programs: [
      { code: 'BSIT', name: 'BS in Information Technology' },
      { code: 'BSCpE', name: 'BS in Computer Engineering' },
      { code: 'BSBA', name: 'BS in Business Administration' },
      { code: 'BSAIS', name: 'BS in Accounting Information System' },
      { code: 'BSA', name: 'BS in Accountancy' },
      { code: 'BSHM', name: 'BS in Hospitality Management' },
      { code: 'BMMA', name: 'Bachelor of Multimedia Arts' },
      { code: 'BACOMM', name: 'BA in Communication' },
      { code: 'BSTM', name: 'BS in Tourism Management' },
    ],
  },
  {
    level: 'staff',
    label: 'Faculty and staff',
    years: ['Faculty / staff'],
    programs: [{ code: 'Staff', name: 'Faculty / staff' }],
  },
]

/** What gets stored in the profile's `department` field, e.g. "BSIT - BS in Information Technology". */
export const programValue = (p: { code: string; name: string }) => (p.code === 'Staff' ? p.name : `${p.code} - ${p.name}`)

export const ALL_PROGRAMS = PROGRAM_GROUPS.flatMap((g) => g.programs.map((p) => programValue(p)))

/** Year levels to offer for a stored program value (all of them when none is chosen yet). */
export function yearsFor(program: string): string[] {
  const g = PROGRAM_GROUPS.find((x) => x.programs.some((p) => programValue(p) === program))
  return g ? [...g.years] : PROGRAM_GROUPS.filter((x) => x.level !== 'staff').flatMap((x) => [...x.years])
}
