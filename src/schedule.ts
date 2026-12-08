export const stations = ['front', 'lab', 'lobby'] as const
export type Station = typeof stations[number]

export const stationNames: Record<Station, string> = { front: 'FC', lab: 'Lab', lobby: 'Lobby' }

export const assignments = {
  front: { name: 'FC', short: 'FC', station: 'front' },
  'front-1': { name: 'FC 1', short: 'FC 1', station: 'front' },
  'front-2': { name: 'FC 2', short: 'FC 2', station: 'front' },
  'front-3': { name: 'FC 3', short: 'FC 3', station: 'front' },
  'front-training': { name: 'FC Training', short: 'Training-FC', station: 'front' },
  lab: { name: 'Lab', short: 'Lab', station: 'lab' },
  'lab-training': { name: 'Lab Training', short: 'Training-Lab', station: 'lab' },
  lobby: { name: 'Lobby', short: 'Lobby', station: 'lobby' },
  'lobby-training': { name: 'Lobby Training', short: 'Training-Lobby', station: 'lobby' },
  lunch: { name: 'Lunch', short: 'Lunch', station: null },
  // Keep the existing key so saved drafts display the renamed break.
  '10-61': { name: '1061', short: '1061', station: null },
} satisfies Record<string, { name: string; short: string; station: Station | null }>

export type Assignment = keyof typeof assignments
export type Tool = Assignment | 'clear'
export type Staff = { id: string; name: string }
export type Slots = (Assignment | null)[]
export type Draft = Record<string, Slots>
type SlotOverrides = Partial<Record<number, Assignment | null>>
type DailyDraft = Record<string, SlotOverrides>
export type Drafts = Record<string, DailyDraft>

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const
export type Weekday = typeof weekdays[number]
type MasterPeriod = {
  startDate: string
  endDate: string
  days: Partial<Record<Weekday, Slots>>
}
export type MasterSchedule = MasterPeriod & {
  createdDate: string
  preservedPeriods?: MasterPeriod[]
}
export type MasterSchedules = Record<string, MasterSchedule>

export const slotCount = 20
export const rows = Array.from({ length: slotCount }, (_, row) => row)

export function formatTime(row: number) {
  const minutes = 8 * 60 + row * 30
  const hour = Math.floor(minutes / 60)
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

export function dateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function shiftDate(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number)
  return dateKey(new Date(year, month - 1, day + days, 12))
}

export function formatDate(key: string) {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'full' }).format(new Date(`${key}T12:00:00`))
}

export function parseNames(input: string) {
  return input.split(/\r?\n/).map(name => name.trim()).filter(Boolean)
}

export function moveStaff(roster: Staff[], id: string, targetId: string, after: boolean) {
  if (id === targetId) return roster
  const from = roster.findIndex(person => person.id === id)
  const target = roster.findIndex(person => person.id === targetId)
  if (from < 0 || target < 0) return roster
  const destination = target - Number(from < target) + Number(after)
  if (from === destination) return roster

  const reordered = [...roster]
  const [person] = reordered.splice(from, 1)
  reordered.splice(destination, 0, person)
  return reordered
}

export function applyRange(draft: Draft, id: string, first: number, last: number, tool: Tool): Draft {
  const start = Math.min(first, last)
  const end = Math.max(first, last)
  const value = tool === 'clear' ? null : tool
  return {
    ...draft,
    [id]: rows.map(row => row >= start && row <= end ? value : draft[id]?.[row] ?? null),
  }
}

export function normalizeDrafts(saved: Record<string, Record<string, Slots | SlotOverrides>> = {}): Drafts {
  return Object.fromEntries(Object.entries(saved).map(([date, draft]) => [date,
    Object.fromEntries(Object.entries(draft).map(([id, slots]) => [id,
      // Older drafts stored null for untouched and cleared cells alike.
      Array.isArray(slots) ? Object.fromEntries(slots.flatMap((slot, row) => slot ? [[row, slot]] : [])) : slots,
    ])),
  ]))
}

export function applyDailyRange(draft: DailyDraft, id: string, first: number, last: number, tool: Tool): DailyDraft {
  const slots = { ...draft[id] }
  for (const row of rows.slice(Math.min(first, last), Math.max(first, last) + 1)) {
    slots[row] = tool === 'clear' ? null : tool
  }
  return { ...draft, [id]: slots }
}

export function reviseMasterSchedule(previous: MasterSchedule | undefined, next: MasterSchedule, today: string, includePast = false): MasterSchedule | undefined {
  const startDate = includePast || next.startDate >= today ? next.startDate : today
  if (next.endDate && next.endDate < startDate) return undefined

  const periods: MasterPeriod[] = previous ? [
    ...(previous.preservedPeriods ?? []),
    { startDate: previous.startDate, endDate: previous.endDate, days: previous.days },
  ] : []
  const dayBefore = shiftDate(startDate, -1)
  const preservedPeriods = periods.filter(period => period.startDate < startDate).map(period => ({
    ...period, endDate: period.endDate && period.endDate < startDate ? period.endDate : dayBefore,
  }))

  // A confirmed edit to a past-only range leaves later dates intact.
  if (next.endDate && next.endDate < today) {
    const dayAfter = shiftDate(next.endDate, 1)
    for (const period of periods) {
      if (period.endDate && period.endDate < dayAfter) continue
      preservedPeriods.push({ ...period, startDate: period.startDate < dayAfter ? dayAfter : period.startDate })
    }
  }
  return { ...next, startDate, preservedPeriods }
}

export function getDailySchedule(date: string, roster: Staff[], masters: MasterSchedules, draft: DailyDraft): Draft {
  const weekday = weekdays[new Date(`${date}T12:00:00`).getDay() - 1]
  const applies = (period: MasterPeriod) => date >= period.startDate && (!period.endDate || date <= period.endDate)
  return Object.fromEntries(roster.map(({ id }) => {
    const master = masters[id]
    const period = master && (applies(master) ? master : master.preservedPeriods?.find(applies))
    const recurring = weekday && period ? period.days[weekday] : undefined
    const overrides = draft[id]
    return [id, rows.map(row => {
      const override = overrides?.[row]
      return override === undefined ? recurring?.[row] ?? null : override
    })]
  }))
}

export function getCoverage(draft: Draft, roster: Staff[]) {
  return rows.map(row => {
    const counts = { front: 0, lab: 0, lobby: 0 }
    for (const { id } of roster) {
      const assignment = draft[id]?.[row]
      const station = assignment && assignments[assignment].station
      if (station) counts[station]++
    }
    return counts
  })
}

export type Block = { start: number; end: number; assignment: Assignment }

export function getBlocks(slots: Slots = []): Block[] {
  const blocks: Block[] = []
  for (const row of rows) {
    const assignment = slots[row]
    if (!assignment) continue
    const previous = blocks.at(-1)
    if (previous?.assignment === assignment && previous.end === row) {
      previous.end++
    } else {
      blocks.push({ start: row, end: row + 1, assignment })
    }
  }
  return blocks
}

export function scheduleText(person: Staff, date: string, blocks: Block[]) {
  const lines = blocks.map(block =>
    `${formatTime(block.start)}–${formatTime(block.end)} — ${assignments[block.assignment].name}`,
  )
  return [`${person.name} · ${formatDate(date)}`, ...(lines.length ? lines : ['No assignments.'])].join('\n')
}
