import { ArrowLeft, Save } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { AssignmentPalette } from './AssignmentPalette'
import { applyRange, dateKey, formatTime, rows, weekdays, type Assignment, type MasterSchedule, type Staff } from './schedule'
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
  const [tool, setTool] = useState<Assignment>('front-1')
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
    const createdDate = draft.createdDate || dateKey()
    const startDate = draft.startDate || createdDate
    if (draft.endDate && draft.endDate < startDate) {
      setError('Choose an end date on or after the start date.')
      return
    }
    const next = { ...draft, createdDate, startDate }
    onSave(next)
    setDraft(next)
    setDirty(false)
    setError('')
    setNotice('Master schedule saved.')
  }

  return <div className="master-page">
    <div className="page-heading">
      <a className="back-link" href="/staff"><ArrowLeft size={15} aria-hidden="true" /> Staff roster</a>
      <h1>{person.name}’s master schedule</h1>
      <p>Set recurring weekday assignments for the Matrix. Edits made on a specific Matrix date take priority.</p>
    </div>
    <form className="panel master-dates" onSubmit={save} aria-labelledby="effective-dates-heading">
      <div className="master-date-fields">
        <div><h2 id="effective-dates-heading">Effective dates</h2>
          <p className="field-note" id="master-date-hint">A blank start uses the first saved date. A blank end repeats indefinitely.</p>
        </div>
        <label>Start date<input type="date" value={draft.startDate} aria-describedby="master-date-hint"
          onChange={event => changeDate('startDate', event.target.value)} /></label>
        <label>End date<input type="date" value={draft.endDate} aria-describedby="master-date-hint"
          aria-invalid={error ? true : undefined} onChange={event => changeDate('endDate', event.target.value)} /></label>
        <button className="primary" disabled={!dirty}><Save size={16} aria-hidden="true" /> Save master schedule</button>
      </div>
      {error && <p className="master-error" role="alert">{error}</p>}
      {(dirty || notice) && <p className="master-notice" role="status">{dirty ? 'Unsaved changes' : notice}</p>}
    </form>
    <section className="panel master-workspace" aria-label="Weekly assignments">
      <div className="matrix-toolbar"><h2>Weekly assignments</h2><AssignmentPalette active={tool} onSelect={setTool} /></div>
      <table className="matrix master-grid" aria-label="Monday through Friday master schedule">
        <colgroup><col className="time-col" />{weekdays.map(day => <col key={day} />)}</colgroup>
        <thead><tr><th scope="col" className="time-cell">Time</th>
          {weekdays.map(day => <th scope="col" key={day}>{day}</th>)}
        </tr></thead>
        <tbody>{rows.map(row => <tr key={row} data-slot={row}>
          <th scope="row" className="time-cell">{formatTime(row)}</th>
          {weekdays.map(day => renderCell({ id: day, row, label: `${day}, ${formatTime(row)}` }))}
        </tr>)}</tbody>
      </table>
      <div className="workspace-footer">Drag to assign a range. Right-click or right-drag to clear.</div>
    </section>
  </div>
}
