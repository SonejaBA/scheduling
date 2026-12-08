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
  'lobby-training': { name: 'Lobby Training', short: 'Lobby Trng', station: 'lobby' },
  lunch: { name: 'Lunch', short: 'Lunch', station: null },
  // Keep the existing key so saved drafts display the renamed break.
  '10-61': { name: '1061', short: '1061', station: null },
} satisfies Record<string, { name: string; short: string; station: Station | null }>

export type Assignment = keyof typeof assignments
export type Tool = Assignment | 'clear'
export type Staff = { id: string; name: string }
export type Slots = (Assignment | null)[]
export type Draft = Record<string, Slots>
export type Drafts = Record<string, Draft>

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

export function moveStaff(roster: Staff[], id: string, direction: -1 | 1) {
  const index = roster.findIndex(person => person.id === id)
  const next = index + direction
  if (index < 0 || next < 0 || next >= roster.length) return roster
  const result = [...roster]
  ;[result[index], result[next]] = [result[next], result[index]]
  return result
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
