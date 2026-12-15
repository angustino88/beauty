import { useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Download, Pin, PinOff, Search } from 'lucide-react'
import { cabinets as catalog, resolveModel, type Cabinet as Model } from '../catalog'
import type { RackData } from './fixtures'
import { supportsRack, type Mount } from '../rack'
import { buildRack } from '../buildRack'
import { exportCabinet, exportGroup } from '../exportCabinet'

const images = import.meta.glob<string>('../thumbs/*.webp', { eager: true, import: 'default' })

function Thumbnail({ model }: { model: Model }) {
  return <img alt="" draggable={false} src={images['../thumbs/' + model.id + '.webp']} />
}

export function Library({ model, station, choose, apply, configure, layout }: {
  configure: () => void, layout?: Mount[]
  model: Model, station?: RackData, choose: (model: Model) => void, apply: () => void
}) {
  const [query, setQuery] = useState('')
  const filtered = catalog.filter(item =>
    [item.name, item.family, item.id].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function download() {
    const link = document.createElement('a')
    setBusy(true)
    setFailed(false)
    try {
      const file = layout ? await exportGroup(buildRack(model, layout, true)) : await exportCabinet(model)
      link.download = file.name
      link.href = URL.createObjectURL(file)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="dc-section"><h2>Model library</h2><span>{filtered.length} of {catalog.length}</span></div>
    {supportsRack(model) && <button className="dc-primary dc-configure" onClick={configure}>
      Configure rack{layout && ' · '+layout.length+' installed'}
    </button>}
    <label className="dc-search"><Search size={17}/>
      <input type="search" placeholder="Search models or families" aria-label="Find model"
        value={query} onChange={e => setQuery(e.target.value)} />
    </label>
    <div className="dc-models" key={query}>
      {!filtered.length && <p>No matching models</p>}
      {filtered.map(item => <button key={item.id} aria-pressed={model.id === item.id} onClick={() => choose(item)}>
        {item.id === model.id && <Check size={15}/>}
        <Thumbnail model={item} />
        <span>{item.name}</span>
      </button>)}
    </div>
    <div className="dc-actions">
      <button className="dc-btn" onClick={download} disabled={busy}><Download size={15}/>{busy ? 'Exporting…' : 'Export GLB'}</button>
      {failed && <span role="alert">Export failed</span>}
      {station && <button className="dc-primary" onClick={apply}>Apply to {station.slotCode || station.name}</button>}
    </div>
  </>
}

export function Sidebar({ racks, selected, select, open, overrides, restore, pinned, togglePin, configure }: {
  configure: (model: Model) => void
  racks: RackData[], selected?: RackData, select: (id: number | null) => void,
  open: (model: Model) => void, overrides: Record<number,string>, restore: () => void,
  pinned: number[], togglePin: (id: number) => void
}) {
  const [query, setQuery] = useState('')
  if (selected) {
    const model = resolveModel(selected, overrides[selected.id])
    const pin = pinned.includes(selected.id)
    return <div className="dc-detail">
      <button className="dc-link" onClick={() => select(null)}><ArrowLeft size={15}/> All stations</button>
      <h2>{selected.name}</h2>
      <div className="dc-inline"><i data-status={selected.status}/>{selected.status === 'unknown' ? 'Incomplete readings' : selected.status.toUpperCase()} · Slot {selected.slotCode}</div>
      <dl>
        <div><dt>Temperature</dt><dd>{selected.temperature == null ? '—' : selected.temperature + ' °C'}</dd></div>
        <div><dt>Humidity</dt><dd>{selected.humidity == null ? '—' : selected.humidity + ' %'}</dd></div>
        <div><dt>Power draw</dt><dd>{selected.powerUsage == null ? '—' : selected.powerUsage + ' kW'}</dd></div>
      </dl>
      <button className="dc-btn" onClick={() => togglePin(selected.id)}>
        {pin ? <PinOff size={15}/> : <Pin size={15}/>}{pin ? 'Unpin readings' : 'Pin readings'}
      </button>
      <h3>3D representation</h3>
      <button className="dc-row" onClick={() => open(model)}>
        <Thumbnail model={model}/><span><b>{model.name}</b>Change model</span><ChevronRight size={17}/>
      </button>
      {supportsRack(model) && <button className="dc-primary" onClick={() => configure(model)}>Configure rack</button>}
      <p>Model choices are local to this browser. They do not change station specifications.</p>
      {overrides[selected.id] && <button className="dc-link" onClick={restore}>Restore automatic model</button>}
    </div>
  }

  const filtered = racks.filter(rack =>
    [rack.name, rack.slotCode, rack.model, resolveModel(rack, overrides[rack.id]).name, rack.status]
      .join(' ').toLowerCase().includes(query.toLowerCase().trim()))
  return <>
    <div className="dc-section"><h2>Stations</h2><span>{filtered.length} of {racks.length}</span></div>
    <label className="dc-search"><Search size={17}/><input type="search" placeholder="Find a station, slot or model" aria-label="Find station"
      value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="dc-list">
      {filtered.map(rack => {
        const model = resolveModel(rack, overrides[rack.id])
        return <button className="dc-row" key={rack.id} onClick={() => select(rack.id)}>
          <Thumbnail model={model}/>
          <span><b>{rack.name}</b>{rack.slotCode} · {model.name}</span>
          <i data-status={rack.status} title={rack.status}/><ChevronRight size={15}/>
        </button>
      })}
      {!filtered.length && <p>{racks.length ? 'No matching stations' : 'No stations placed'}</p>}
    </div>
  </>
}
