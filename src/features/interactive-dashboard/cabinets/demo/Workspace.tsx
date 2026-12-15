import { Canvas } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { useRef, useState } from 'react'
import { Maximize, PanelRight, Pin, Tags } from 'lucide-react'
import { cabinets, findModel, heightOf, resolveModel, type Cabinet as Model } from '../catalog'
import EmbeddedLab from '../EmbeddedLab'
import RackEditor from '../RackEditor'
import { validLayout, type Mount } from '../rack'
import { rooms } from './fixtures'
import { computeFloorDimensions } from '../../utils/slotGrid'
import { Camera, type View } from './Camera'
import { Equipment } from './Equipment'
import { RackBox } from './RackBox'
import { RoomFloor } from './RoomFloor'
import { Sidebar, Library } from './Sidebar'
import { TopBar, Summary } from './TopBar'
import './workspace.css'

const storageKey = 'dcim:demo:models'


const layoutKey = 'dcim:demo:rack-layouts'

function readLayouts(): Record<string, Mount[]> {
  try {
    const raw = JSON.parse(localStorage.getItem(layoutKey) ?? '{}')
    return Object.fromEntries(Object.entries(raw).filter(([key,value]) => {
      const rack = findModel(key.split('/')[1])
      return rack && validLayout(rack, value)
    })) as Record<string, Mount[]>
  } catch {
    return {}
  }
}

function readPreferences(key: string): Record<number, string> {
  try {
    const values: Record<string, string> = JSON.parse(localStorage.getItem(key) ?? '{}')
    return Object.fromEntries(Object.entries(values).filter(([,v]) => typeof v === 'string' && findModel(v)))
  } catch {
    return {}
  }
}

export function Workspace() {
  const [roomIndex, setRoomIndex] = useState(0)
  const { name, racks, slots, rows, cols } = rooms[roomIndex]
  const labelLayer = useRef<HTMLDivElement>(null)
  const [pinned, setPinned] = useState<number[]>([])
  function togglePin(id: number) {
    setPinned(p => p.includes(id) ? p.filter(n => n !== id) : [...p,id])
  }
  const [overrides, setOverrides] = useState(() => readPreferences(storageKey))
  const [temporary, setTemporary] = useState(false)
  const [selectedId, select] = useState<number | null>(null)
  const selected = racks.find(r => r.id === selectedId)
  const [model, setModel] = useState<Model | null>(null)
  const [showLab, setShowLab] = useState(false)
  const [editing, setEditing] = useState<Model | null>(null)
  const [layouts, setLayouts] = useState(readLayouts)
  const [layoutTemporary, setLayoutTemporary] = useState(false)
  const owner = selected?.id ?? 'library'
  const [panel, showPanel] = useState(() => window.innerWidth > 740)
  const [labels, setLabels] = useState(true)
  const [view, setView] = useState<View>('Orbit')
  const [reset, setReset] = useState(0)
  const { floorWidth, floorDepth } = computeFloorDimensions(rows,cols)
  const h = model ? heightOf(model) : 2.66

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

  if (showLab) return <EmbeddedLab close={() => setShowLab(false)}/>
  if (editing) {
    const key = owner + '/' + editing.id
    return <RackEditor rack={editing} initial={layouts[key]} close={() => setEditing(null)} save={layout => {
      const next = { ...layouts, [key]: layout }
      try {
        localStorage.setItem(layoutKey, JSON.stringify(next))
        setLayoutTemporary(false)
      } catch {
        setLayoutTemporary(true)
      }
      setLayouts(next)
      setEditing(null)
    }}/>
  }
  const layout = model ? layouts[owner + '/' + model.id] : undefined
  return <div className="dc">
    <TopBar openLab={() => setShowLab(true)} library={!!model} room={name} changeRoom={delta => {
      setRoomIndex(index => (index + delta + rooms.length) % rooms.length)
      select(null)
      changeView('Orbit')
    }}
      open={() => open(model ? null : selected ? resolveModel(selected, overrides[selected.id]) : cabinets[0])} />
    <main>
      <section className="dc-stage">
        {!model && <Summary racks={racks} slots={slots.length}/>}
        <div className="dc-viewport">
          <Canvas orthographic camera={{ near: .01, far: 3000, zoom: 55, position: [0,5,20] }}
            dpr={model ? [1.5, 2] : [1, 2]} frameloop="demand"
            fallback={<p>WebGL is unavailable. Use the station list to inspect readings.</p>}>
            <hemisphereLight args={['#f2f8ff','#b4c8e4',2]}/>
            <directionalLight color="#fffaff" position={[4,8,6]} intensity={2.3}/>
            <directionalLight color="#dcefff" position={[-4,4,-5]} intensity={2}/>
            <Camera view={view} reset={reset} disabled={false} studio={!!model}
              width={floorWidth} depth={floorDepth}/>
            {model ? <group position={[0,-h/2,0]}>
              <Equipment model={model} high layout={layout}/>
              <ContactShadows key={model.id} position={[0,-.015,0]} frames={2} resolution={512} scale={5} far={1.6} blur={2} opacity={.48}/>
            </group> : <>
              <RoomFloor rows={rows} cols={cols}/>
              {slots.filter(slot => !slot.occupied).map(slot =>
                <mesh key={slot.id} position={[slot.position[0], -1.39, slot.position[2]]} rotation={[-Math.PI/2,0,0]}>
                  <planeGeometry args={[1.45,1.76]}/>
                  <meshBasicMaterial color="#268afe" transparent opacity={.09}/>
                </mesh>)}
              {racks.map(r => <RackBox key={r.id} rack={r}
                layout={layouts[r.id + '/' + resolveModel(r, overrides[r.id]).id]}
                model={resolveModel(r, overrides[r.id])} selected={r.id === selectedId}
                labelLayer={labelLayer} onSelect={inspect}/>)}
            </>}
          </Canvas>
          {!model && <div className="dc-overlay" ref={labelLayer}>
            {racks.map(rack => {
              const pin = pinned.includes(rack.id)
              const active = rack.id === selectedId
              return <div key={rack.id} hidden={!labels && !pin && !active} data-rack-id={rack.id} style={{ zIndex: active || pin ? 3 : 1 }}>
                  <div className={'dc-label' + (active ? ' selected' : '')}>
                    <button title={rack.name} onClick={() => inspect(rack.id)}>
                      <i data-status={rack.status}/><b>{rack.slotCode || rack.name}</b>
                      {pin && <Pin size={11}/>}
                    </button>
                    {pin && <button onClick={() => togglePin(rack.id)} title="Unpin">
                      {rack.temperature ?? '—'}°C · {rack.humidity ?? '—'}% · {rack.powerUsage ?? '—'} kW
                    </button>}
                  </div>
              </div>
            })}
          </div>}
          {model && <div className="dc-caption">
            <span>{model.family}</span><h1>{model.name}</h1>
            <p>{layout ? layout.length + ' devices installed' : '4,096 × 4,096 px faceplate'}</p>
          </div>}
          {(temporary || layoutTemporary) && <div role="status" className="dc-banner">
            Storage unavailable. Model changes are temporary.
          </div>}
          <div className="dc-toolbar">
            {(model ? ['Orbit','Front','Rear','Top'] as const : ['Orbit','Top'] as const).map(v =>
              <button key={v} aria-pressed={v === view} onClick={() => changeView(v)}>{v}</button>)}
            <button title="Fit view" onClick={() => changeView('Orbit')}><Maximize size={16}/></button>
            {!model && <button title="Slot labels" aria-pressed={labels} onClick={() => setLabels(!labels)}><Tags size={17}/></button>}
            {!model && <button title="Station panel" aria-pressed={panel} onClick={() => showPanel(!panel)}><PanelRight size={17}/></button>}
          </div>
        </div>
        <footer><span>Drag to orbit  ·  Scroll to zoom  ·  Right-drag to pan</span></footer>
      </section>
      {(model || panel) && <aside>
        {model ? <Library model={model} layout={layout} configure={() => setEditing(model)} station={selected} choose={setModel} apply={() => apply(model.id)}/> :
          <Sidebar key={roomIndex} racks={racks} selected={selected} select={select} overrides={overrides}
            open={open} configure={setEditing} pinned={pinned} togglePin={togglePin} restore={() => apply()}/>}
      </aside>}
    </main>
  </div>
}
