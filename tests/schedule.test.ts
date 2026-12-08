import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyRange, formatTime, getBlocks, getCoverage, moveStaff, parseNames, rows, scheduleText, shiftDate } from '../src/schedule.ts'

const roster = [
  { id: 'four', name: 'Staff 4' },
  { id: 'seven', name: 'Staff 7' },
  { id: 'nine', name: 'Staff 9' },
]

test('roster order follows input and moving or renaming a person preserves their assignments', () => {
  assert.deepEqual(parseNames(' Staff 4\r\n\r\nStaff 7\nStaff 9 '), roster.map(person => person.name))
  const draft = applyRange({}, 'four', 0, 1, 'front')
  const renamed = [{ ...roster[0], name: 'Staff 14' }, ...roster.slice(1)]
  const moved = moveStaff(renamed, 'four', 1)
  assert.deepEqual(moved.map(person => person.name), ['Staff 7', 'Staff 14', 'Staff 9'])
  assert.equal(draft[moved[1].id][1], 'front')
  assert.equal(getCoverage(draft, moved)[1].front, 1)
})

test('replacing a range updates coverage and preserves exact time boundaries', () => {
  let draft = applyRange({}, 'four', 4, 0, 'front')
  draft = applyRange(draft, 'four', 2, 3, 'lab')
  draft = applyRange(draft, 'seven', 2, 2, 'lab')
  draft = applyRange(draft, 'four', 5, 5, 'lunch')
  draft = applyRange(draft, 'four', 7, 7, 'front')
  const counts = getCoverage(draft, roster)
  assert.deepEqual(counts.slice(0, 6), [
    { front: 1, lab: 0, lobby: 0 }, { front: 1, lab: 0, lobby: 0 },
    { front: 0, lab: 2, lobby: 0 }, { front: 0, lab: 1, lobby: 0 },
    { front: 1, lab: 0, lobby: 0 }, { front: 0, lab: 0, lobby: 0 },
  ])
  assert.deepEqual(scheduleText(roster[0], '2026-12-07', getBlocks(draft.four)).split('\n').slice(1), [
    '8:00 AM–9:00 AM — Front Counter', '9:00 AM–10:00 AM — Lab',
    '10:00 AM–10:30 AM — Front Counter', '10:30 AM–11:00 AM — Lunch',
    '11:30 AM–12:00 PM — Front Counter',
  ])
  const cleared = applyRange(draft, 'four', 4, 0, 'clear')
  assert.equal(getBlocks(cleared.four)[0].start, 5)
  assert.equal(getCoverage(cleared, roster)[2].lab, 1)
  assert.equal(draft.four[2], 'lab')
})

test('the final slot starts at 5:30 PM and ends at 6:00 PM', () => {
  assert.equal(rows.length, 20)
  const draft = applyRange({}, 'nine', 19, 19, 'lobby')
  const [block] = getBlocks(draft.nine)
  assert.equal(formatTime(block.start), '5:30 PM')
  assert.equal(formatTime(block.end), '6:00 PM')
  assert.equal(shiftDate('2026-12-31', 1), '2027-01-01')
})
