import { ArrowLeft, Boxes, LayoutGrid } from 'lucide-react'
import type { RackData } from './fixtures'

export function TopBar({ library, open }: { library: boolean, open: () => void }) {
  return <header>
    <div className="dc-brand"><Boxes size={26}/>LabMango <span>DCIM</span></div>
    <small>Demo data</small>
    <div className="dc-room"><div><b>Data Hall 01</b><span>North campus · Level 2</span></div></div>
    <button className="dc-primary" onClick={open}>
      {library ? <ArrowLeft size={16}/> : <LayoutGrid size={16}/>}{library ? 'Room view' : 'Model library'}
    </button>
  </header>
}

export function Summary({ racks, slots }: { racks: RackData[], slots: number }) {
  const counts = { ok: 0, warning: 0, critical: 0, unknown: 0 }
  for (const rack of racks) counts[rack.status]++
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
