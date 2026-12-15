import { getStationStatus } from '../../config/stationThresholds'
import { getSlotAnchorPosition } from '../../utils/slotGrid'
import { cabinets } from '../catalog'

export const slots = Array.from({ length: 15 }, (_, i) => ({
  id: i + 1,
  slotCode: 'ABC'[Math.floor(i / 5)] + '0' + (i % 5 + 1),
  position: getSlotAnchorPosition(Math.floor(i / 5), i % 5, 3, 5),
  occupied: ![3,5,12].includes(i),
}))

export const racks = slots.filter(s => s.occupied).map((slot, i) => {
  const temperature = [25,32,24,23,21,23,29,22,20,22,24,21][i]
  const humidity = 42 + i % 5
  const powerUsage = +(2.7 + (i % 7)*.64).toFixed(2)
  return {
    ...slot, temperature, humidity, powerUsage,
    name: cabinets[i].name + ' 01',
    model: cabinets[i].name,
    status: getStationStatus(temperature, powerUsage, humidity),
  }
})
export type RackData = typeof racks[number]
