// Width and depth are in cabinet coordinates. Units include tray clearance.
export const labFamilies = ['Development boards', 'Interfaces', 'Measurement', 'Power & I/O', 'Laptops', 'Mini PCs'] as const
export interface LabDevice {
  id: string
  family: typeof labFamilies[number]
  name: string
  units: number
  width: number
  depth: number
  accent: string
}

function device(family: LabDevice['family'], id: string, name: string, units: number, width: number, depth: number, accent: string): LabDevice {
  return { family, id, name, units, width, depth, accent }
}

export const labDevices = [
  device('Development boards', 'mcu', 'MCU dev board', 1, .23, .153, '#006e79'),
  device('Development boards', 'fpga', 'FPGA development kit', 1, .32, .21, '#542f83'),
  device('Development boards', 'sbc', 'Linux dev board', 1, .224, .145, '#107143'),
  device('Development boards', 'drive', 'Motor control dev board', 2, .28, .2, '#9e2332'),
  device('Development boards', 'imu', 'Sensor development kit', 1, .19, .137, '#174a91'),
  device('Interfaces', 'jtag', 'JTAG debugger', 1, .2, .148, '#f98c30'),
  device('Interfaces', 'logic', 'Logic analyzer', 1, .246, .16, '#32d2fb'),
  device('Interfaces', 'can', 'CAN FD interface', 2, .32, .196, '#fcbb34'),
  device('Interfaces', 'usb', 'USB protocol analyzer', 2, .295, .19, '#9778ff'),
  device('Interfaces', 'serial', 'Serial breakout box', 2, .37, .195, '#36d8bb'),
  device('Measurement', 'dso', 'Mixed-signal oscilloscope', 5, .62, .355, '#43dcff'),
  device('Measurement', 'awg', 'Waveform generator', 3, .495, .4, '#60e7bd'),
  device('Measurement', 'dmm', 'Bench multimeter', 3, .467, .37, '#ffc34d'),
  device('Measurement', 'spectrum', 'Spectrum analyzer', 5, .71, .56, '#ffbf48'),
  device('Measurement', 'lcr', 'LCR meter', 3, .52, .425, '#93e371'),
  device('Power & I/O', 'psu', 'Triple DC power supply', 4, .514, .48, '#46c2ff'),
  device('Power & I/O', 'eload', 'Electronic load', 4, .56, .51, '#eb8155'),
  device('Power & I/O', 'smu', 'Source-measure unit', 3, .61, .46, '#76efcf'),
  device('Power & I/O', 'bms', 'Battery simulator', 4, .68, .54, '#b998ff'),
  device('Power & I/O', 'hil', 'HIL I/O module', 4, .745, .485, '#39d6bf'),
  device('Laptops', 'macbook-air', 'MacBook Air 13', 1, .54, .381, '#abbfd2'),
  device('Laptops', 'macbook-pro', 'MacBook Pro 16', 1, .632, .436, '#4a4e57'),
  device('Laptops', 'zbook', 'HP ZBook Fury 16', 1, .645, .449, '#78838e'),
  device('Laptops', 'thinkpad', 'Lenovo ThinkPad P1', 1, .633, .433, '#252831'),
  device('Laptops', 'precision', 'Dell Precision 5680', 1, .636, .426, '#bdc4cb'),
  device('Mini PCs', 'mac-mini', 'Mac mini M4', 2, .224, .224, '#c5cbd1'),
  device('Mini PCs', 'mac-studio', 'Mac Studio', 3, .348, .348, '#c5cbd1'),
  device('Mini PCs', 'z2-mini', 'HP Z2 Mini G9', 3, .372, .386, '#343b46'),
  device('Mini PCs', 'optiplex', 'Dell OptiPlex Micro', 2, .319, .314, '#303743'),
  device('Mini PCs', 'thinkcentre', 'Lenovo ThinkCentre Tiny', 2, .316, .324, '#21252b'),
]

export function isComputer(d: LabDevice) {
  return d.family === 'Laptops' || d.family === 'Mini PCs'
}

export function matchesDevice(d: LabDevice, query: string) {
  const category = isComputer(d) ? 'computer' : 'embedded'
  const brand = d.id.startsWith('mac') ? 'apple' : ''
  const text = [d.name, d.id, brand+' '+d.family, category, brand+' '+d.name].join(' ').toLowerCase()
  return text.includes(query.toLowerCase().trim().replace(/\s+/g, ' '))
}
