import { useRef, useState } from 'react'
import type { DragEvent, PointerEvent, Ref } from 'react'
import { assignmentDragType } from './AssignmentPalette'
import { assignments, type Assignment, type Draft, type Tool } from './schedule'

export type AssignmentRange = { id: string; first: number; last: number; tool: Tool }

type Cell = {
  id: string
  row: number
  label: string
  className?: string
  buttonRef?: Ref<HTMLButtonElement>
  visibleLabels?: ReadonlySet<string>
}

export function useAssignmentGrid(draft: Draft, tool: Assignment, onAssign: (range: AssignmentRange) => void) {
  const [preview, setPreview] = useState<AssignmentRange>()
  const active = useRef<{ pointer: number; button: number; range: AssignmentRange } | null>(null)

  function start(event: PointerEvent<HTMLTableCellElement>, id: string, row: number) {
    if ((event.button !== 0 && event.button !== 2) || active.current) return
    const range: AssignmentRange = { id, first: row, last: row, tool: event.button === 2 ? 'clear' : tool }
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

  return function renderCell({ id, row, label, className, buttonRef, visibleLabels }: Cell) {
    const assignment = draft[id]?.[row]
    const inRange = preview?.id === id && row >= Math.min(preview.first, preview.last) && row <= Math.max(preview.first, preview.last)
    const shown = inRange ? preview.tool : assignment
    const details = shown && shown !== 'clear' ? assignments[shown] : undefined
    const name = assignment ? assignments[assignment].name : undefined
    return <td key={id} className={className}
      onPointerDown={event => start(event, id, row)} onPointerMove={track}
      onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event, false)}
      onLostPointerCapture={event => finish(event, false)}
      onContextMenu={event => {
        event.preventDefault()
        if (event.button === 0 && !active.current && assignment) onAssign({ id, first: row, last: row, tool: 'clear' })
      }}>
      <button type="button" className={`slot ${shown ?? 'blank'}${inRange ? ' range-preview' : ''}`}
        ref={buttonRef} title={name} aria-label={`${label}, ${name ?? 'Unassigned'}`}
        onClick={event => { if (event.button === 0 && event.detail === 0) onAssign({ id, first: row, last: row, tool }) }}
        onDragOver={event => {
          if (!event.dataTransfer.types.includes(assignmentDragType)) return
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
        }} onDrop={event => drop(event, id, row)}>
        {details && (!visibleLabels || visibleLabels.has(details.short)) ? details.short : null}
      </button>
    </td>
  }
}
