import { useState } from 'react'
import { ArrowLeft, Box, Check, ChevronRight, Download, Pin, PinOff, Search } from 'lucide-react'
import { catalog, resolveModel, type Cabinet, type original } from '../../models/catalog'
import type { RackData } from '../../types'
import rackUrl from '../../../../assets/rack.glb?url'
import { buildCabinet, disposeCabinet } from '../../models/buildCabinet'

type Model = Cabinet | typeof original
const images = import.meta.glob<string>('../../models/thumbs/*.webp', { eager: true, import: 'default' })

function Thumbnail({ model }: { model: Model }) {
  return 'banks' in model ? <img alt="" draggable={false} src={images['../../models/thumbs/' + model.id + '.webp']} /> :
    <Box size={26}/>
}

export function Library({ model, station, choose, apply }: {
  model: Model, station?: RackData, choose: (model: Model) => void, apply: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function download() {
    const link = document.createElement('a')
    link.download = model.id + '.glb'
    if (!('banks' in model)) {
      link.href = rackUrl
      link.click()
      return
    }
    setBusy(true)
    setFailed(false)
    try {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
      const group = buildCabinet(model, true)
      try {
        const buffer = await new GLTFExporter().parseAsync(group, { binary: true })
        link.href = URL.createObjectURL(new Blob([buffer as ArrayBuffer], { type: 'model/gltf-binary' }))
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      } finally {
        disposeCabinet(group)
      }
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="dc-section"><h2>Model library</h2><span>{catalog.length} models</span></div>
    <div className="dc-models">
      {catalog.map(item => <button key={item.id} aria-pressed={model.id === item.id} onClick={() => choose(item)}>
        {item.id === model.id && <Check size={15}/>}
        <Thumbnail model={item} />
        {item.name}
      </button>)}
    </div>
    <div className="dc-actions">
      <button className="dc-btn" onClick={download} disabled={busy}><Download size={15}/>{busy ? 'Exporting…' : 'Export GLB'}</button>
      {failed && <span role="alert">Export failed</span>}
      {station && <button className="dc-primary" onClick={apply}>Apply to {station.slotCode || station.name}</button>}
    </div>
  </>
}

export function Sidebar({ racks, selected, select, open, overrides, restore, pinned, togglePin }: {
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
      <p>{[selected.manufacturer,selected.model].filter(Boolean).join(' · ')}</p>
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
