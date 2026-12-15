import { Canvas } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { useRef, useState } from 'react'
import { Check, Maximize, PanelRight, Pencil, Pin, Plus, Tags, Trash2, X } from 'lucide-react'
import { cabinets, findModel, heightOf, resolveModel, type Cabinet, type original } from '../models/catalog'
import type { RackData, SlotAnchor } from '../types'
import type { useEditMode } from '../hooks/useEditMode'
import { computeFloorDimensions } from '../utils/slotGrid'
import { Camera, type View } from './scene/Camera'
import { Equipment } from './scene/Equipment'
import { RackBox } from './scene/RackBox'
import { RoomFloor } from './scene/RoomFloor'
import { SlotGridOverlay } from './scene/SlotGridOverlay'
import { Sidebar, Library } from './sidebar/Sidebar'
import { TopBar, Summary } from './topbar/TopBar'
import './workspace.css'

interface Props {
  room: string
  location?: string
  rows: number
  cols: number
  racks: RackData[]
  slots: SlotAnchor[]
  loading?: boolean
  error?: boolean
  back?: () => void
  prev?: () => void
  next?: () => void
  pinned: number[]
  togglePin: (id: number) => void
  demo?: boolean
  edit?: ReturnType<typeof useEditMode> & { unplacedCount: number }
}

type Model = Cabinet | typeof original
const skip = () => {}

function readPreferences(key: string): Record<number, string> {
  try {
    const values: Record<string, string> = JSON.parse(localStorage.getItem(key) ?? '{}')
    return Object.fromEntries(Object.entries(values).filter(([,v]) => typeof v === 'string' && findModel(v)))
  } catch {
    return {}
  }
}

export function Workspace({ room, location, rows, cols, racks, slots, loading, error, back, prev, next,
  pinned, togglePin, demo, edit }: Props) {
  const labelLayer = useRef<HTMLDivElement>(null)
  const storageKey = demo ? 'dcim:demo:models' : 'dcim:models'
  const [overrides, setOverrides] = useState(() => readPreferences(storageKey))
  const [temporary, setTemporary] = useState(false)
  const [selectedId, select] = useState<number | null>(null)
  const selected = racks.find(r => r.id === selectedId)
  const [model, setModel] = useState<Model | null>(null)
  const [panel, showPanel] = useState(() => window.innerWidth > 740)
  const [labels, setLabels] = useState(true)
  const [view, setView] = useState<View>('Orbit')
  const [reset, setReset] = useState(0)
  const [drag, setDrag] = useState<number | null>(null)
  const [nearest, setNearest] = useState<string | null>(null)
  const editing = !!edit?.isEditMode
  const { floorWidth, floorDepth } = computeFloorDimensions(rows,cols)
  const h = model && 'banks' in model ? heightOf(model) : 2.66

  function changeView(view: View) {
    setView(view)
    setReset(n => n + 1)
  }
  function open(next: Model | null) {
    setModel(next)
    changeView('Orbit')
    showPanel(next !== null || window.innerWidth > 740)
  }
  function apply(id?: string) {
    if (!selected) return
    const next = readPreferences(storageKey)
    const updated = temporary ? { ...overrides } : next
    if (id) updated[selected.id] = id
    else delete updated[selected.id]
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated))
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
    setOverrides(updated)
    open(null)
  }
  function inspect(id: number) {
    select(id)
    showPanel(true)
  }

  return <div className="dc">
    <TopBar {...{ room, location, back, prev, next, demo, editing }} library={!!model}
      open={() => open(model ? null : selected ? resolveModel(selected, overrides[selected.id]) : cabinets[0])} />
    <main>
      <section className="dc-stage">
        {!model && <Summary racks={racks} slots={slots.filter(s => !s.blocked || s.occupiedRackId !== null).length}/>}
        <div className="dc-viewport">
          <Canvas orthographic camera={{ near: .01, far: 3000, zoom: 55, position: [0,5,20] }}
            dpr={model ? [1.5, 2] : [1, 2]} frameloop={editing ? 'always' : 'demand'}
            fallback={<p>WebGL is unavailable. Use the station list to inspect readings.</p>}>
            <hemisphereLight args={['#f2f8ff','#b4c8e4',2]}/>
            <directionalLight color="#fffaff" position={[4,8,6]} intensity={2.3}/>
            <directionalLight color="#dcefff" position={[-4,4,-5]} intensity={2}/>
            <Camera view={view} reset={reset} disabled={drag !== null && editing} studio={!!model}
              width={floorWidth} depth={floorDepth}/>
            {model ? <group position={[0,-h/2,0]}>
              <Equipment model={model} high/>
              <ContactShadows key={model.id} position={[0,-.015,0]} frames={2} resolution={512} scale={5} far={1.6} blur={2} opacity={.48}/>
            </group> : <>
              <RoomFloor rows={rows} cols={cols}/>
              <SlotGridOverlay labelLayer={labelLayer} slots={slots} editing={editing} nearest={nearest}/>
              {racks.map(r => <RackBox key={[r.id,edit?.resetKey,editing].join('-')} rack={r} slots={slots}
                model={resolveModel(r, overrides[r.id])} selected={!editing && r.id === selectedId} labelLayer={labelLayer}
                onSelect={inspect}
                isEditMode={editing} isDeleteMode={!!edit?.isDeleteMode}
                onMove={edit?.handleMove ?? skip}
                onDragStateChange={(id, active) => setDrag(active ? id : null)} onNearestSlotChange={setNearest}/>)}
            </>}
          </Canvas>
          {!model && <div className="dc-overlay" ref={labelLayer}>
            {editing && slots.filter(s => !s.blocked && !s.occupiedRackId).map(s => (
              <div key={s.id} data-slot-id={s.id} className="dc-slot">{s.slotCode}</div>
            ))}
            {racks.map(rack => {
              const pin = pinned.includes(rack.id)
              const active = rack.id === selectedId
              if (!editing && !labels && !pin && !active) return null
              return <div key={rack.id} data-rack-id={rack.id} style={{ zIndex: active || pin ? 3 : 1 }}>
                {edit?.isDeleteMode ? (
                  <button className="dc-remove" onClick={() => edit.handleDelete(rack.id)} aria-label={'Remove ' + rack.name}>
                    <Trash2 size={15}/>
                  </button>
                ) : editing ? <span className="dc-slot">{rack.name}</span> :
                  <div className={'dc-label' + (active ? ' selected' : '')}>
                    <button title={rack.name} onClick={() => inspect(rack.id)}>
                      <i data-status={rack.status}/><b>{rack.slotCode || rack.name}</b>
                      {pin && <Pin size={11}/>}
                    </button>
                    {pin && <button onClick={() => togglePin(rack.id)} title="Unpin">
                      {rack.temperature ?? '—'}°C · {rack.humidity ?? '—'}% · {rack.powerUsage ?? '—'} kW
                    </button>}
                  </div>}
              </div>
            })}
          </div>}
          {model && <div className="dc-caption">
            <span>{model.family}</span><h1>{model.name}</h1>
            {'banks' in model && <p>2,048 × 4,096 px faceplate</p>}
          </div>}
          {!model && (loading || error || temporary) && <div role="status" className="dc-banner">
            {loading ? 'Loading room…' : error ? 'Room layout unavailable' : 'Storage unavailable. Model changes are temporary.'}
          </div>}
          <div className="dc-toolbar">
            {(model ? ['Orbit','Front','Rear','Top'] as const : ['Orbit','Top'] as const).map(v =>
              <button key={v} aria-pressed={v === view} onClick={() => changeView(v)}>{v}</button>)}
            <button title="Fit view" onClick={() => changeView('Orbit')}><Maximize size={16}/></button>
            {!model && <button title="Slot labels" aria-pressed={labels} onClick={() => setLabels(!labels)}><Tags size={17}/></button>}
            {!model && <button title="Station panel" aria-pressed={panel} onClick={() => showPanel(!panel)}><PanelRight size={17}/></button>}
          </div>
        </div>
        <footer>
          <span>{editing ? 'Drag a station to an available slot' : 'Drag to orbit  ·  Scroll to zoom  ·  Right-drag to pan'}</span>
          {edit && !model && (!editing ?
            <button className="dc-btn" disabled={loading || error} onClick={edit.handleToggleEdit}><Pencil size={14}/>Edit layout</button> :
            <div className="dc-inline">
              <button className="dc-btn" disabled={!edit.unplacedCount || !slots.some(s=>!s.blocked && !racks.some(r=>r.slotCode===s.slotCode))}
                onClick={edit.handleAdd}><Plus size={15}/>Place ({edit.unplacedCount})</button>
              <button className="dc-btn" aria-pressed={edit.isDeleteMode} onClick={edit.handleToggleDeleteMode}><Trash2 size={15}/>Remove</button>
              <button className="dc-btn" onClick={edit.handleToggleEdit}><X size={15}/>Cancel</button>
              <button className="dc-primary" onClick={edit.handleSave}><Check size={15}/>Save</button>
            </div>)}
        </footer>
      </section>
      {(model || panel) && <aside>
        {model ? <Library model={model} station={selected} choose={setModel} apply={() => apply(model.id)}/> :
          <Sidebar racks={racks} selected={selected} select={select} overrides={overrides}
            open={editing ? skip : open} pinned={pinned} togglePin={togglePin} restore={() => apply()}/>}
      </aside>}
    </main>
  </div>
}
