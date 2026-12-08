import { CalendarDays, Check, ChevronLeft, ChevronRight, Copy, Info, Users, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, DragEvent, PointerEvent } from 'react'
import { AssignmentPalette, assignmentDragType } from './AssignmentPalette'
import {
  assignments, dateKey, formatDate, formatTime, getBlocks, getCoverage, rows, scheduleText,
  shiftDate, stationNames, stations, type Assignment, type Draft, type Staff, type Tool,
} from './schedule'

type Range = { id: string; first: number; last: number; tool: Tool }
type Props = {
  roster: Staff[]
  date: string
  draft: Draft
  onDate: (date: string) => void
  onAssign: (range: Range) => void
}

function StaffSchedule({ person, date, draft, onClose }: {
  person: Staff; date: string; draft: Draft; onClose: () => void
}) {
  const blocks = getBlocks(draft[person.id])
  const text = scheduleText(person, date, blocks)
  const [copy, setCopy] = useState<{ text: string; success: boolean }>()
  const CopyIcon = copy?.text === text && copy.success ? Check : Copy

  async function copySchedule() {
    try {
      await navigator.clipboard.writeText(text)
      setCopy({ text, success: true })
    } catch {
      setCopy({ text, success: false })
    }
  }

  return <aside className="inspector" aria-labelledby="person-heading">
    <div className="inspector-heading">
      <div><span className="small-label">Daily schedule</span><h2 id="person-heading">{person.name}</h2></div>
      <button className="icon-button" aria-label="Close staff schedule" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </div>
    <dl className="schedule-span">
      <div><dt>First start</dt><dd>{blocks.length ? formatTime(blocks[0].start) : '—'}</dd></div>
      <div><dt>Last end</dt><dd>{blocks.length ? formatTime(blocks[blocks.length - 1].end) : '—'}</dd></div>
    </dl>
    {blocks.length ? <ol className="blocks">
      {blocks.map(block => <li key={block.start}>
        <span className={`swatch ${block.assignment}`} />
        <div><strong>{assignments[block.assignment].name}</strong><span>{formatTime(block.start)}–{formatTime(block.end)}</span></div>
      </li>)}
    </ol> : <p className="muted">No assignments for this date.</p>}
    <button className="primary copy-button" onClick={copySchedule}>
      <CopyIcon size={18} aria-hidden="true" /> Copy schedule
    </button>
    <div className="copy-feedback" role="status">{copy?.text === text && (copy.success ? 'Copied to clipboard.' : 'Select and copy the schedule below.')}</div>
    {copy?.text === text && !copy.success && <textarea aria-label="Schedule text" readOnly value={text} rows={5} onFocus={event => event.currentTarget.select()} />}
    <p className="manual-note">Use these times for manual entry in SARS Anywhere.</p>
  </aside>
}

export function MatrixPage({ roster, date, draft, onDate, onAssign }: Props) {
  const [tool, setTool] = useState<Assignment>('front-1')
  const [selectedId, setSelectedId] = useState<string>()
  const [preview, setPreview] = useState<Range>()
  const [visibleLabels, setVisibleLabels] = useState<ReadonlySet<string>>(new Set())
  const active = useRef<{ pointer: number; button: number; range: Range } | null>(null)
  const scrollport = useRef<HTMLDivElement>(null)
  const firstSlot = useRef<HTMLButtonElement>(null)
  const firstStaffId = roster[0]?.id
  const coverage = getCoverage(draft, roster)
  const selected = roster.find(person => person.id === selectedId)

  useLayoutEffect(() => {
    const grid = scrollport.current
    if (!grid) return
    const slot = firstSlot.current
    const context = slot ? document.createElement('canvas').getContext('2d') : null
    const observer = new ResizeObserver(entries => {
      for (const { target, contentRect } of entries) {
        if (target === grid) {
          grid.style.setProperty('--grid-height', `${contentRect.height}px`)
        } else if (slot && context) {
          // Staff columns share a width, so measure each distinct label once.
          const { fontWeight, fontSize, fontFamily } = getComputedStyle(slot)
          context.font = `${fontWeight} ${fontSize} ${fontFamily}`
          const fits = new Set(Object.values(assignments).map(({ short }) => short)
            .filter(label => context.measureText(label).width <= contentRect.width))
          setVisibleLabels(current => current.size === fits.size && [...fits].every(label => current.has(label)) ? current : fits)
        }
      }
    })
    observer.observe(grid)
    if (slot) observer.observe(slot)
    return () => observer.disconnect()
  }, [firstStaffId])

  function start(event: PointerEvent<HTMLTableCellElement>, id: string, row: number) {
    if ((event.button !== 0 && event.button !== 2) || active.current) return
    const range: Range = { id, first: row, last: row, tool: event.button === 2 ? 'clear' : tool }
    active.current = { pointer: event.pointerId, button: event.button, range }
    event.currentTarget.setPointerCapture(event.pointerId)
    setPreview(range)
  }

  function track(event: PointerEvent<HTMLTableCellElement>) {
    const gesture = active.current
    if (!gesture || gesture.pointer !== event.pointerId) return
    const hit = document.elementFromPoint(event.clientX, event.clientY)
    const row = hit?.closest<HTMLTableRowElement>('tr[data-slot]')
    if (!row || row.closest('table') !== event.currentTarget.closest('table')) return
    const last = Number(row.dataset.slot)
    if (last !== gesture.range.last) {
      gesture.range = { ...gesture.range, last }
      setPreview(gesture.range)
    }
  }

  function finish(event: PointerEvent<HTMLTableCellElement>, commit: boolean) {
    const gesture = active.current
    if (gesture?.pointer !== event.pointerId) return
    if (commit && event.button === gesture.button) {
      track(event)
      const range = gesture.range
      const first = Math.min(range.first, range.last)
      const last = Math.max(range.first, range.last)
      if (range.tool !== 'clear' || draft[range.id]?.slice(first, last + 1).some(Boolean)) onAssign(range)
    }
    active.current = null
    setPreview(undefined)
  }

  function drop(event: DragEvent, id: string, row: number) {
    const dropped = event.dataTransfer.getData(assignmentDragType)
    if (!Object.hasOwn(assignments, dropped)) return
    event.preventDefault()
    onAssign({ id, first: row, last: row, tool: dropped as Assignment })
  }

  return <div className="matrix-page">
    <section className="panel workspace" aria-label="Schedule workspace">
      <div className="matrix-toolbar">
        <div className="matrix-heading"><h1>Schedule matrix</h1><p>{formatDate(date)}</p></div>
        <div className="matrix-controls">
          <div className="date-controls" role="group" aria-label="Schedule date controls">
            <button className="icon-button" aria-label="Previous day" onClick={() => onDate(shiftDate(date, -1))}><ChevronLeft size={18} aria-hidden="true" /></button>
            <div className="date-field"><CalendarDays size={18} aria-hidden="true" /><input type="date" aria-label="Schedule date" value={date}
              onChange={event => { if (event.target.value) onDate(event.target.value) }} /></div>
            <button className="icon-button" aria-label="Next day" onClick={() => onDate(shiftDate(date, 1))}><ChevronRight size={18} aria-hidden="true" /></button>
            <button className="today-button" onClick={() => onDate(dateKey())}>Today</button>
          </div>
          <AssignmentPalette active={tool} onSelect={setTool} />
        </div>
      </div>
      <div className={`workspace-body${selected ? ' with-inspector' : ''}`}>
        <div className="grid-scroll" ref={scrollport} tabIndex={0} role="region" aria-label="Scrollable schedule matrix">
          <table className="matrix" aria-label="Daily schedule and station coverage" style={{
            '--slot-count': rows.length,
          } as CSSProperties}>
            <colgroup><col className="time-col" />
              {roster.length ? roster.map(person => <col key={person.id} />) : <col />}
              {stations.map(station => <col className="coverage-col" key={station} />)}
            </colgroup>
            <thead><tr>
              <th scope="col" className="time-cell">Time</th>
              {roster.length ? roster.map(person => <th scope="col" className="staff-head" key={person.id}>
                <button aria-pressed={selectedId === person.id} title={`View ${person.name}’s schedule`}
                  onClick={() => setSelectedId(current => current === person.id ? undefined : person.id)}>{person.name}</button>
              </th>) : <th scope="col" className="empty-head">Staff assignments</th>}
              {stations.map(station => <th scope="col" key={station} className={`coverage-cell cov-${station}`}>
                <span className={`swatch ${station}`} />{stationNames[station]}
              </th>)}
            </tr></thead>
            <tbody>{rows.map(row => <tr key={row} data-slot={row}>
              <th scope="row" className="time-cell">{formatTime(row)}</th>
              {roster.length ? roster.map(person => {
                const assignment = draft[person.id]?.[row]
                const inRange = preview?.id === person.id && row >= Math.min(preview.first, preview.last) && row <= Math.max(preview.first, preview.last)
                const shown = inRange ? preview.tool : assignment
                const details = shown && shown !== 'clear' ? assignments[shown] : undefined
                return <td key={person.id} className={selectedId === person.id ? 'selected-column' : undefined}
                  onPointerDown={event => start(event, person.id, row)} onPointerMove={track}
                  onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event, false)}
                  onLostPointerCapture={event => finish(event, false)}
                  onContextMenu={event => {
                    event.preventDefault()
                    if (event.button === 0 && !active.current && assignment) {
                      onAssign({ id: person.id, first: row, last: row, tool: 'clear' })
                    }
                  }}>
                  <button className={`slot ${shown ?? 'blank'}${inRange ? ' range-preview' : ''}`}
                    ref={row === 0 && person.id === firstStaffId ? firstSlot : undefined}
                    title={assignment ? assignments[assignment].name : undefined}
                    aria-label={`${person.name}, ${formatTime(row)}, ${assignment ? assignments[assignment].name : 'Unassigned'}`}
                    onClick={event => { if (event.button === 0 && event.detail === 0) onAssign({ id: person.id, first: row, last: row, tool }) }}
                    onDragOver={event => {
                      if (!event.dataTransfer.types.includes(assignmentDragType)) return
                      event.preventDefault()
                      event.dataTransfer.dropEffect = 'copy'
                    }} onDrop={event => drop(event, person.id, row)}>
                    {details && visibleLabels.has(details.short) ? details.short : null}
                  </button>
                </td>
              }) : row === 0 && <td rowSpan={rows.length} className="matrix-empty">
                <div><span className="empty-icon"><Users size={22} aria-hidden="true" /></span>
                  <h3>Add your staff to get started</h3>
                  <p>Each person gets a column in roster order.</p>
                  <a className="primary" href="/staff">Go to Staff <ChevronRight size={16} aria-hidden="true" /></a>
                </div>
              </td>}
              {stations.map(station => <td key={station} className={`coverage-cell cov-${station}${coverage[row][station] === 0 ? ' gap' : ''}`}>
                {coverage[row][station]}
              </td>)}
            </tr>)}</tbody>
          </table>
        </div>
        {selected && <StaffSchedule key={`${date}-${selected.id}`} person={selected} date={date} draft={draft} onClose={() => setSelectedId(undefined)} />}
      </div>
      <div className="workspace-footer">
        <span><span className="gap-key">0</span> No coverage <span aria-hidden="true">·</span> {formatTime(0)}–{formatTime(rows.length)}</span>
        <span><Info size={15} aria-hidden="true" /> Drag to assign. Right-click or right-drag to clear. Select a staff header for exact times.</span>
      </div>
    </section>
  </div>
}
