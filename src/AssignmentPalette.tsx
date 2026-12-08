import { ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { assignments, stationNames, stations, type Assignment, type Station } from './schedule'

export const assignmentDragType = 'application/x-staff-planner-assignment'

const variants: Record<Station, readonly [Assignment, ...Assignment[]]> = {
  front: ['front-1', 'front-2', 'front-3', 'front-training'],
  lab: ['lab', 'lab-training'],
  lobby: ['lobby', 'lobby-training'],
}
const standalone = ['lunch', '10-61'] as const

export function AssignmentPalette({ active, onSelect }: {
  active: Assignment; onSelect: (assignment: Assignment) => void
}) {
  const [open, setOpen] = useState<Station>()
  const dragging = useRef(false)

  function startDrag(event: DragEvent, assignment: Assignment) {
    dragging.current = true
    event.dataTransfer.setData(assignmentDragType, assignment)
    event.dataTransfer.effectAllowed = 'copy'
    onSelect(assignment)
  }

  function endDrag() {
    dragging.current = false
    setOpen(undefined)
  }

  return <div className="palette" role="group" aria-label="Assignment tools">
    <span className="small-label">Assign</span>
    {stations.map(station => {
      const name = stationNames[station]
      const options = variants[station]
      const defaultAssignment = options[0]
      const selected = options.includes(active)
      const detail = selected ? assignments[active].name.slice(name.length).trim() : ''
      const menuId = `variants-${station}`
      return <div className="station-tool" key={station}
        onPointerEnter={event => { if (event.pointerType !== 'touch') setOpen(station) }}
        onPointerLeave={() => { if (!dragging.current) setOpen(current => current === station ? undefined : current) }}
        onBlur={event => {
          if (!dragging.current && !event.currentTarget.contains(event.relatedTarget)) {
            setOpen(current => current === station ? undefined : current)
          }
        }}
        onKeyDown={event => {
          if (event.key !== 'Escape' || open !== station) return
          event.currentTarget.querySelector<HTMLButtonElement>('.variant-toggle')?.focus()
          setOpen(undefined)
        }}>
        <button type="button" className="tool" aria-label={name} aria-pressed={active === defaultAssignment}
          aria-describedby={detail ? `active-${station}` : undefined} data-selected={selected}
          draggable onClick={() => { onSelect(defaultAssignment); setOpen(undefined) }}
          onDragStart={event => startDrag(event, selected ? active : defaultAssignment)} onDragEnd={endDrag}>
          <span className={`swatch ${selected ? active : station}`} />{name}
          {detail && <> <span className="variant-tag" id={`active-${station}`}>{detail}</span></>}
        </button>
        <button type="button" className="variant-toggle" aria-label={`Show ${name} variants`} aria-expanded={open === station}
          aria-controls={menuId} onClick={() => setOpen(station)}>
          <ChevronDown size={12} aria-hidden="true" />
        </button>
        <div className="station-options" id={menuId} role="group" aria-label={`${name} variants`} hidden={open !== station}>
          {options.map(item => <button type="button" key={item} className="variant" aria-pressed={active === item}
            draggable onDragStart={event => startDrag(event, item)} onDragEnd={endDrag}
            onClick={event => {
              if (event.detail === 0) event.currentTarget.closest('.station-tool')?.querySelector<HTMLButtonElement>('.variant-toggle')?.focus()
              onSelect(item)
              setOpen(undefined)
            }}>
            <span className={`swatch ${item}`} />{assignments[item].name}
          </button>)}
        </div>
      </div>
    })}
    {standalone.map(item => <button type="button" className="tool" key={item} aria-pressed={active === item}
      draggable onDragStart={event => startDrag(event, item)} onDragEnd={endDrag}
      onClick={() => { onSelect(item); setOpen(undefined) }}>
      <span className={`swatch ${item}`} />{assignments[item].name}
    </button>)}
  </div>
}
