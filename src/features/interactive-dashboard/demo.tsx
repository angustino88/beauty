// Standalone Vite development fixture. No authentication, inventory or API imports.
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import '@fontsource-variable/inter/wght.css'
import { Workspace } from './components/Workspace'
import { cabinets } from './models/catalog'
import { toRackData } from './utils/rackMapper'
import { getSlotAnchorPosition } from './utils/slotGrid'
import type { IRack } from '../spaces/station/types'

const slots = Array.from({ length: 15 }, (_, i) => ({
  id: i + 1, rowIndex: Math.floor(i / 5), colIndex: i % 5,
  slotCode: 'ABC'[Math.floor(i / 5)] + '0' + (i % 5 + 1),
  position: getSlotAnchorPosition(Math.floor(i / 5), i % 5, 3, 5),
  occupiedRackId: [3,5,12].includes(i) ? null : i + 1,
}))
const racks = slots.filter(s => s.occupiedRackId).map((slot, i) => toRackData({
  id: slot.id, name: cabinets[i].name + ' 01',
  temperature: [25,32,24,23,21,23,29,22,20,22,24,21][i],
  humidity: 42 + i % 5, power_usage: +(2.7 + (i % 7)*.64).toFixed(2),
} as IRack, slot.position, slot.slotCode))

export function Demo() {
  const [pinned,setPinned] = useState<number[]>([])
  return <Workspace demo room="Data Hall 01" location="North campus · Level 2"
    rows={3} cols={5} slots={slots} racks={racks} pinned={pinned}
    togglePin={id => setPinned(p => p.includes(id) ? p.filter(n => n !== id) : [...p,id])} />
}
createRoot(document.getElementById('root')!).render(<Demo/>)
