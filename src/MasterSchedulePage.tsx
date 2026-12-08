import { ArrowLeft, Save } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { AssignmentPalette } from './AssignmentPalette'
import { applyRange, dateKey, formatDate, formatTime, reviseMasterSchedule, rows, weekdays, type Assignment, type MasterSchedule, type Staff } from './schedule'
import { useAssignmentGrid } from './useAssignmentGrid'

export function MasterSchedulePage({ person, master, onSave }: {
  person: Staff
  master: MasterSchedule | undefined
  onSave: (schedule: MasterSchedule) => void
}) {
  const [draft, setDraft] = useState<MasterSchedule>(() => master ?? { createdDate: '', startDate: '', endDate: '', days: {} })
  const [dirty, setDirty] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState<MasterSchedule>()
  const [tool, setTool] = useState<Assignment>('front-1')
  const gridRef = useRef<HTMLDivElement>(null)
  const confirmation = useRef<HTMLDialogElement>(null)
  const pastOnly = pending?.endDate && pending.endDate < dateKey()

  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    const observer = new ResizeObserver(([entry]) => grid.style.setProperty('--grid-height', `${entry.contentRect.height}px`))
    observer.observe(grid)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const dialog = confirmation.current
    if (pending && dialog && !dialog.open) dialog.showModal()
  }, [pending])

  const renderCell = useAssignmentGrid(draft.days, tool, ({ id, first, last, tool }) => {
    setDraft(current => ({ ...current, days: applyRange(current.days, id, first, last, tool) }))
    setDirty(true)
  })

  function changeDate(field: 'startDate' | 'endDate', value: string) {
    setDraft(current => ({ ...current, [field]: value }))
    setDirty(true)
    setError('')
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const today = dateKey()
    const createdDate = draft.createdDate || today
    const startDate = draft.startDate || createdDate
    if (draft.endDate && draft.endDate < startDate) {
      setError('Choose an end date on or after the start date.')
      return
    }
    const next = { ...draft, createdDate, startDate }
    if (startDate < today) {
      setPending(next)
    } else {
      saveRevision(next)
    }
  }

  function saveRevision(next: MasterSchedule, includePast = false) {
    confirmation.current?.close()
    const revision = reviseMasterSchedule(master, next, dateKey(), includePast)
    if (!revision) {
      setError('Choose an end date on or after today to save without changing past dates.')
      return
    }
    onSave(revision)
    setDraft(revision)
    setDirty(false)
    setError('')
    setNotice(includePast ? 'Master schedule saved, including past dates.' : 'Master schedule saved.')
  }

  return <div className="master-page">
    <section className="panel workspace master-workspace" aria-label="Weekly assignments">
      <form className="matrix-toolbar master-toolbar" onSubmit={save} aria-label="Master schedule settings">
        <div className="matrix-heading master-title">
          <a className="back-link" href="/staff"><ArrowLeft size={13} aria-hidden="true" /> Staff roster</a>
          <h1 title={`${person.name}’s master schedule`}>{person.name}’s master schedule</h1>
        </div>
        <div className="master-date-fields">
          <label>Start date<input type="date" value={draft.startDate} aria-describedby="master-date-hint"
            onChange={event => changeDate('startDate', event.target.value)} /></label>
          <label>End date<input type="date" value={draft.endDate} aria-describedby="master-date-hint"
            aria-invalid={error ? true : undefined} onChange={event => changeDate('endDate', event.target.value)} /></label>
          <button className="primary" disabled={!dirty}><Save size={16} aria-hidden="true" /> Save master schedule</button>
        </div>
        <AssignmentPalette active={tool} onSelect={setTool} />
        {error && <p className="master-error" role="alert">{error}</p>}
      </form>
      <div className="grid-scroll master-scroll" ref={gridRef} tabIndex={0} role="region" aria-label="Scrollable master schedule">
        <table className="matrix master-grid" aria-label="Monday through Friday master schedule" style={{ '--slot-count': rows.length } as CSSProperties}>
          <colgroup><col className="time-col" />{weekdays.map(day => <col key={day} />)}</colgroup>
          <thead><tr><th scope="col" className="time-cell">Time</th>
            {weekdays.map(day => <th scope="col" key={day}>{day}</th>)}
          </tr></thead>
          <tbody>{rows.map(row => <tr key={row} data-slot={row}>
            <th scope="row" className="time-cell">{formatTime(row)}</th>
            {weekdays.map(day => renderCell({ id: day, row, label: `${day}, ${formatTime(row)}` }))}
          </tr>)}</tbody>
        </table>
      </div>
      <div className="workspace-footer">
        <span id="master-date-hint">A blank start uses the first saved date. A blank end repeats indefinitely.</span>
        <span role="status">{dirty ? 'Unsaved changes' : notice || 'Past dates stay as saved unless you confirm an update.'}</span>
      </div>
    </section>
    <dialog className="panel confirmation-dialog" ref={confirmation} role="alertdialog"
      aria-labelledby="past-update-heading" aria-describedby="past-update-description" onClose={() => setPending(undefined)}>
      <h2 id="past-update-heading">Update past dates?</h2>
      <p id="past-update-description">{pending && (pastOnly
        ? 'This range ends before today. Confirm to update that past date range.'
        : `The selected start date is ${formatDate(pending.startDate)}. Choose whether to apply the new pattern from today or from that date.`)}</p>
      <div className="confirmation-actions">
        <button type="button" className="secondary" onClick={() => confirmation.current?.close()}>Cancel</button>
        {!pastOnly && <button type="button" className="primary" onClick={() => pending && saveRevision(pending)}>Save from today</button>}
        <button type="button" className="secondary" onClick={() => pending && saveRevision(pending, true)}>Update past dates</button>
      </div>
    </dialog>
  </div>
}
