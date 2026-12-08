import { ArrowDown, ArrowUp, CalendarDays, Pencil, Plus, Trash2, Users, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { parseNames, type Staff } from './schedule'

type Props = {
  roster: Staff[]
  onAdd: (names: string[]) => void
  onRename: (id: string, name: string) => void
  onMove: (id: string, direction: -1 | 1) => void
  onRemove: (id: string) => void
}

export function StaffPage({ roster, onAdd, onRename, onMove, onRemove }: Props) {
  const [input, setInput] = useState('')
  const [editing, setEditing] = useState<Staff | null>(null)
  const [notice, setNotice] = useState('')
  const [pendingRemoval, setPendingRemoval] = useState<Staff | null>(null)
  const confirmation = useRef<HTMLDialogElement>(null)
  const rosterHeading = useRef<HTMLHeadingElement>(null)
  const names = parseNames(input)

  useLayoutEffect(() => {
    const dialog = confirmation.current
    if (pendingRemoval && dialog && !dialog.open) dialog.showModal()
  }, [pendingRemoval])

  function add(event: FormEvent) {
    event.preventDefault()
    if (!names.length) return
    onAdd(names)
    setInput('')
    setNotice(`${names.length} ${names.length === 1 ? 'name' : 'names'} added.`)
  }

  function rename(event: FormEvent) {
    event.preventDefault()
    if (!editing?.name.trim()) return
    onRename(editing.id, editing.name.trim())
    setEditing(null)
    setNotice('Name updated.')
  }

  function confirmRemoval() {
    if (!pendingRemoval) return
    confirmation.current?.close()
    onRemove(pendingRemoval.id)
    if (editing?.id === pendingRemoval.id) setEditing(null)
    setNotice(`${pendingRemoval.name} removed.`)
    rosterHeading.current?.focus()
  }

  return <>
    <div className="page-heading">
      <h1>Staff roster</h1>
      <p>Manage the names and column order used across all schedule dates.</p>
    </div>
    <div className="roster-layout">
      <section className="panel add-panel" aria-labelledby="add-heading">
        <h2 id="add-heading">Add staff</h2>
        <form onSubmit={add}>
          <label htmlFor="names">Staff names</label>
          <p className="field-note" id="names-hint">Enter one name or paste several, one per line.</p>
          <textarea id="names" aria-describedby="names-hint" rows={5} placeholder={'Staff 4\nStaff 7\nStaff 9'}
            value={input} onChange={event => setInput(event.target.value)} />
          <button className="primary" disabled={!names.length}><Plus size={18} aria-hidden="true" /> Add to roster</button>
          <span className="notice" role="status">{notice}</span>
        </form>
      </section>
      <section className="panel roster-panel" aria-labelledby="roster-heading">
        <div className="roster-heading">
          <h2 id="roster-heading" ref={rosterHeading} tabIndex={-1}>Roster order</h2><span className="badge">{roster.length} {roster.length === 1 ? 'person' : 'people'}</span>
        </div>
        {roster.length === 0 ? <div className="roster-empty">
          <span className="empty-icon"><Users size={22} aria-hidden="true" /></span>
          <h3>No staff yet</h3><p>Add names to create columns in the matrix.</p>
        </div> : <ol className="roster-list">
          {roster.map((person, index) => <li key={person.id}>
            <span className="row-index">{index + 1}</span>
            {editing?.id === person.id ? <form className="rename-form" onSubmit={rename}
              onKeyDown={event => { if (event.key === 'Escape') setEditing(null) }}>
              <input autoFocus aria-label="New staff name" value={editing.name}
                onChange={event => setEditing({ ...editing, name: event.target.value })} />
              <button className="secondary" disabled={!editing.name.trim()}>Save</button>
              <button className="icon-button" type="button" aria-label="Cancel rename" onClick={() => setEditing(null)}><X size={18} aria-hidden="true" /></button>
            </form> : <>
              <span className="person-name">{person.name}</span>
              <button className="icon-button" title="Rename" aria-label={`Rename ${person.name}`} onClick={() => setEditing(person)}><Pencil size={16} aria-hidden="true" /></button>
            </>}
            <a className="icon-button" href={`/staff/${encodeURIComponent(person.id)}/master`} title="Master schedule"
              aria-label={`Master schedule for ${person.name}`}><CalendarDays size={17} aria-hidden="true" /></a>
            <button className="icon-button" title="Move up" aria-label={`Move ${person.name} up`}
              disabled={index === 0} onClick={() => onMove(person.id, -1)}><ArrowUp size={16} aria-hidden="true" /></button>
            <button className="icon-button" title="Move down" aria-label={`Move ${person.name} down`}
              disabled={index === roster.length - 1} onClick={() => onMove(person.id, 1)}><ArrowDown size={16} aria-hidden="true" /></button>
            <button className="icon-button remove-staff" title="Remove staff member" aria-label={`Remove ${person.name}`}
              onClick={() => setPendingRemoval(person)}><Trash2 size={16} aria-hidden="true" /></button>
          </li>)}
        </ol>}
      </section>
    </div>
    <dialog className="panel confirmation-dialog" ref={confirmation} role="alertdialog"
      aria-labelledby="delete-staff-heading" aria-describedby="delete-staff-description"
      onClose={() => setPendingRemoval(null)}>
      <h2 id="delete-staff-heading">Delete {pendingRemoval?.name}?</h2>
      <p id="delete-staff-description">This removes the staff member from the roster and deletes their master schedule and saved assignments across all dates.</p>
      <div className="confirmation-actions">
        <button type="button" className="secondary" onClick={() => confirmation.current?.close()}>Cancel</button>
        <button type="button" className="primary delete-confirm" onClick={confirmRemoval}>Delete staff member</button>
      </div>
    </dialog>
  </>
}
