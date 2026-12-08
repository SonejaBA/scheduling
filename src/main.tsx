import { CalendarDays, Table2, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MasterSchedulePage } from './MasterSchedulePage'
import { MatrixPage } from './MatrixPage'
import { StaffPage } from './StaffPage'
import { applyDailyRange, dateKey, getDailySchedule, moveStaff, normalizeDrafts, type Drafts, type MasterSchedules, type Staff } from './schedule'
import './styles.css'

type Planner = { roster: Staff[]; drafts: Drafts; masters: MasterSchedules; date: string }
const storageKey = 'staff-planner.v1'

function loadPlanner(): Planner {
  const defaults: Planner = { roster: [], drafts: {}, masters: {}, date: dateKey() }
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) {
      const data = JSON.parse(saved)
      return { ...defaults, ...data, drafts: normalizeDrafts(data.drafts) }
    }
  } catch {
    // A fresh planner is usable even if browser storage is unavailable.
  }
  return defaults
}

function App() {
  const [planner, setPlanner] = useState(loadPlanner)
  const [saved, setSaved] = useState(true)
  const { roster, drafts, masters, date } = planner
  const path = location.pathname.replace(/\/$/, '')
  const isStaffPage = path === '/staff'
  const masterRoute = path.match(/^\/staff\/([^/]+)\/master$/)
  const masterPerson = masterRoute && roster.find(person => encodeURIComponent(person.id) === masterRoute[1])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(planner))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [planner])

  function removeStaff(id: string) {
    setPlanner(current => {
      const remainingMasters = { ...current.masters }
      delete remainingMasters[id]
      return {
        ...current,
        masters: remainingMasters,
        roster: current.roster.filter(member => member.id !== id),
        drafts: Object.fromEntries(Object.entries(current.drafts).map(([key, draft]) => {
          if (!Object.hasOwn(draft, id)) return [key, draft]
          const remaining = { ...draft }
          delete remaining[id]
          return [key, remaining]
        })),
      }
    })
  }

  return <>
    <header className="app-header">
      <div className="header-inner">
        <a href="/" className="brand"><span className="brand-icon"><CalendarDays size={21} aria-hidden="true" /></span> Staff Planner</a>
        <nav aria-label="Main navigation">
          <a href="/" aria-current={!isStaffPage && !masterRoute ? 'page' : undefined}><Table2 size={18} aria-hidden="true" /> Matrix</a>
          <a href="/staff" aria-current={isStaffPage ? 'page' : masterRoute ? 'location' : undefined}><Users size={18} aria-hidden="true" /> Staff</a>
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
        onMove={(id, targetId, after) => setPlanner(current => ({ ...current, roster: moveStaff(current.roster, id, targetId, after) }))}
      /> : masterPerson ? <MasterSchedulePage person={masterPerson} master={masters[masterPerson.id]}
        onSave={schedule => setPlanner(current => ({
          ...current, masters: { ...current.masters, [masterPerson.id]: schedule },
        }))}
      /> : masterRoute ? <div className="page-heading">
        <h1>Staff member unavailable</h1><p><a className="back-link" href="/staff">Return to the staff roster</a></p>
      </div> : <MatrixPage roster={roster} date={date} draft={getDailySchedule(date, roster, masters, drafts[date] ?? {})}
        onDate={newDate => setPlanner(current => ({ ...current, date: newDate }))}
        onAssign={({ id, first, last, tool }) => setPlanner(current => ({
          ...current, drafts: { ...current.drafts, [date]: applyDailyRange(current.drafts[date] ?? {}, id, first, last, tool) },
        }))}
      />}
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
