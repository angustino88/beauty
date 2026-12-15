// Width and depth are in cabinet coordinates. Units include tray clearance.
export const labFamilies = ['Development boards', 'Interfaces', 'Measurement', 'Power & I/O'] as const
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
]
