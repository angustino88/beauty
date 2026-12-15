import { getStationStatus } from '../../config/stationThresholds.ts'
import { getSlotAnchorPosition } from '../../utils/slotGrid.ts'
import { cabinets } from '../catalog.ts'

// Keep the original 15 slot IDs stable for previously saved demo preferences.
function sampleRoom(name: string, models: typeof cabinets, start: number, empty: number[] = []) {
  const cols = 5, rows = Math.ceil((models.length + empty.length) / cols)
  const slots = Array.from({ length: rows * cols }, (_, i) => ({
    id: start + i,
    slotCode: 'ABC'[Math.floor(i / cols)] + '0' + (i % cols + 1),
    position: getSlotAnchorPosition(Math.floor(i / cols), i % cols, rows, cols),
    occupied: !empty.includes(i),
  }))
  const racks = slots.filter(s => s.occupied).map((slot, i) => {
    const temperature = [25,32,24,23,21,23,29,22,20,22,24,21][i]
    const humidity = 42 + i % 5
    const powerUsage = +(2.7 + (i % 7)*.64).toFixed(2)
    return {
      ...slot, temperature, humidity, powerUsage,
      name: models[i].name + ' 01',
      model: models[i].name,
      status: getStationStatus(temperature, powerUsage, humidity),
    }
  })
  return { name, racks, slots, rows, cols }
}

export const rooms = [
  sampleRoom('Data Hall 01', cabinets.slice(0,12), 1, [3,5,12]),
  sampleRoom('Data Hall 02', cabinets.slice(12,22), 16),
  sampleRoom('Data Hall 03', cabinets.slice(22,32), 26),
]
export type RackData = typeof rooms[number]['racks'][number]
