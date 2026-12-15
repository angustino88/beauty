import { ArrowLeft, Boxes, ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react'
import type { RackData } from '../../types'
import { deriveNotifications } from '../../utils/rackMapper'

export function TopBar({ room, location, demo, library, editing, back, prev, next, open }: {
  room: string, location?: string, demo?: boolean, library: boolean, editing: boolean,
  back?: () => void, prev?: () => void, next?: () => void, open: () => void
}) {
  return <header>
    {back && <button className="dc-icon" title="Go back" onClick={back}><ArrowLeft size={18}/></button>}
    <div className="dc-brand"><Boxes size={26}/>LabMango <span>DCIM</span></div>
    {demo && <small>Demo data</small>}
    <div className="dc-room">
      {prev && <button title="Previous room" disabled={editing} onClick={prev}><ChevronLeft size={18}/></button>}
      <div><b>{room}</b>{location && <span>{location}</span>}</div>
      {next && <button title="Next room" disabled={editing} onClick={next}><ChevronRight size={18}/></button>}
    </div>
    <button className="dc-primary" disabled={editing} onClick={open}>
      {library ? <ArrowLeft size={16}/> : <LayoutGrid size={16}/>}{library ? 'Room view' : 'Model library'}
    </button>
  </header>
}

export function Summary({ racks, slots }: { racks: RackData[], slots: number }) {
  const counts = deriveNotifications(racks)
  const temps = racks.flatMap(r => r.temperature == null ? [] : [r.temperature])
  const humidity = racks.flatMap(r => r.humidity == null ? [] : [r.humidity])
  const power = racks.flatMap(r => r.powerUsage == null ? [] : [r.powerUsage])
  const sum = (vals: number[]) => vals.reduce((total, n) => total + n, 0)
  return <div className="dc-summary">
    <div><span>Occupied slots</span><b>{racks.length} / {slots}</b></div>
    <div><span>Peak temp.</span><b>{temps.length ? Math.max(...temps).toFixed(1) + ' °C' : '—'}</b><small>{temps.length}/{racks.length} reporting</small></div>
    <div><span>Avg. humidity</span><b>{humidity.length ? (sum(humidity)/humidity.length).toFixed(0) + ' %' : '—'}</b><small>{humidity.length}/{racks.length} reporting</small></div>
    <div><span>Reported power</span><b>{power.length ? sum(power).toFixed(1) + ' kW' : '—'}</b><small>{power.length}/{racks.length} reporting</small></div>
    <div className="dc-legend">
      {(['ok','warning','critical','unknown'] as const).map(status => <span key={status}>
        <i data-status={status}/>{status === 'unknown' ? 'Incomplete' : status === 'ok' ? 'OK' : status} <strong>{counts[status]}</strong>
      </span>)}
    </div>
  </div>
}
