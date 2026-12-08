import { CalendarDays, Table2, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MatrixPage } from './MatrixPage'
import { StaffPage } from './StaffPage'
import { applyRange, dateKey, moveStaff, type Drafts, type Staff } from './schedule'
import './styles.css'

type Planner = { roster: Staff[]; drafts: Drafts; date: string }
const storageKey = 'staff-planner.v1'

function loadPlanner(): Planner {
  const defaults: Planner = { roster: [], drafts: {}, date: dateKey() }
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) return { ...defaults, ...JSON.parse(saved) }
  } catch {
    // A fresh planner is usable even if browser storage is unavailable.
  }
  return defaults
}

function App() {
  const [planner, setPlanner] = useState(loadPlanner)
  const [saved, setSaved] = useState(true)
  const { roster, drafts, date } = planner
  const isStaffPage = location.pathname.replace(/\/$/, '') === '/staff'

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(planner))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [planner])

  function removeStaff(person: Staff) {
    const hasAssignments = Object.values(drafts).some(draft => draft[person.id]?.some(Boolean))
    if (hasAssignments && !window.confirm(`Remove ${person.name} and their assignments from all schedule dates?`)) return false

    setPlanner(current => ({
      ...current,
      roster: current.roster.filter(member => member.id !== person.id),
      drafts: Object.fromEntries(Object.entries(current.drafts).map(([key, draft]) => {
        if (!Object.hasOwn(draft, person.id)) return [key, draft]
        const remaining = { ...draft }
        delete remaining[person.id]
        return [key, remaining]
      })),
    }))
    return true
  }

  return <>
    <header className="app-header">
      <div className="header-inner">
        <a href="/" className="brand"><span className="brand-icon"><CalendarDays size={21} aria-hidden="true" /></span> Staff Planner</a>
        <nav aria-label="Main navigation">
          <a href="/" aria-current={!isStaffPage ? 'page' : undefined}><Table2 size={18} aria-hidden="true" /> Matrix</a>
          <a href="/staff" aria-current={isStaffPage ? 'page' : undefined}><Users size={18} aria-hidden="true" /> Staff</a>
        </nav>
        <div className={`save-status${saved ? '' : ' save-error'}`} role="status"><span />{saved ? 'Saved on this browser' : 'Browser storage unavailable'}</div>
      </div>
    </header>
    <main>
      {isStaffPage ? <StaffPage roster={roster}
        onRemove={removeStaff}
        onAdd={names => {
          const additions = names.map(name => ({ id: crypto.randomUUID(), name }))
          setPlanner(current => ({ ...current, roster: [...current.roster, ...additions] }))
        }}
        onRename={(id, name) => setPlanner(current => ({
          ...current, roster: current.roster.map(person => person.id === id ? { ...person, name } : person),
        }))}
        onMove={(id, direction) => setPlanner(current => ({ ...current, roster: moveStaff(current.roster, id, direction) }))}
      /> : <MatrixPage roster={roster} date={date} draft={drafts[date] ?? {}}
        onDate={newDate => setPlanner(current => ({ ...current, date: newDate }))}
        onAssign={({ id, first, last, tool }) => setPlanner(current => ({
          ...current, drafts: { ...current.drafts, [date]: applyRange(current.drafts[date] ?? {}, id, first, last, tool) },
        }))}
      />}
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
