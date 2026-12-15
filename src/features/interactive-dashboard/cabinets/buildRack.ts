import * as T from 'three'
import { buildLabDevice } from './buildLabDevice'
import { buildCabinet, hardwareKit } from './buildCabinet'
import { heightOf, unitCount, type Cabinet } from './catalog'
import { printWidth } from './printSurface'
import { panelMap } from './panels'
import { panelHardware } from './hardware'
import { deviceById, validLayout, type Device, type Mount } from './rack'

const black = '#121b27', steel = '#899eae', trim = '#37485d'
export const pitch = .06
export const floorY = (unit: number) => .14 + pitch * (unit - 1)
export const swing = -Math.PI * .67
export const travel = (rack: Cabinet) => (rack.depth - .19) * .82

// Origin at the lower front edge. The same chassis can stand alone or ride a tray.
export function buildDevice(device: Device, high: boolean, mounted = false) {
  if ('family' in device) return buildLabDevice(device, high, mounted)
  const width = !high ? printWidth.room : mounted ? printWidth.mounted : printWidth.standalone
  const { id, name, units, depth, accent } = device
  const h = units * pitch - .014
  const kit = hardwareKit(high, accent)
  const { box, disc } = kit
  box(steel, 0, h/2, -depth/2, .79, h, depth, .006)
  box(trim, 0, h/2, -.009, .823, h, .018)
  box(black, 0, h/2, -depth, .74, h*.83, .012)
  // Top intake slots, asset stripe, panel screws, rear sockets and two side runners.
  for (const side of [-1, 1]) {
    box(trim, side*.397, h*.45, -depth/2, .01, .022, depth*.86)
    box(accent, side*.405, h/2, .012, .012, h*.72, .027)
    for (let i=0; i<12; i++) {
      box(trim, side*(.068+i*.024), h, -depth*.72, .012, .003, depth*.25)
    }
    for (const z of [-.05, -depth+.05]) box(trim, side*.37, h, z, .014, .003, .014)
    for (let i=0; i<4; i++) {
      const x = side*(.09+i*.057)
      box(steel, x, h/2, -depth-.009, .039, .02, .012)
      if (high) {
        box(black, x, h/2, -depth-.016, .032, .014, .003)
        box(i%2 ? accent : '#86efb2',x+.012,h/2+.006,-depth-.018,.005,.003,.002)
      }
    }
    if (units > 1) {
      box(black, side*.393, h/2, .021, .024, h*.74, .042)
      box(steel, side*.393, h/2, .043, .015, h*.55, .014)
    }
  }
  box(black, -.21, h, -.12, .22, .003, .078)
  box(accent, -.285, h+.002, -.12, .042, .003, .054)
  for (let i=0; i<9; i++) box(steel, -.24+i*.014, h+.002, -.12, .004, .003, .044)
  if (id === 'disk' || id === 'server') {
    const rows = id === 'disk' ? 4 : 1
    for (let i=0; i<(id === 'disk' ? 4 : 3); i++) for (let j=0; j<rows; j++) {
      const x = -.36 + i*(id === 'disk' ? .185 : .178)
      box(accent, x, (j+.5)*h/rows, .012, .012, .022, .02)
    }
  }
  if (id === 'gpu' || id === 'battery') {
    for (const side of [-1,1]) box(steel, 0, h*(.5+side*.33), .009, .702, .009, .017)
  }
  if (id === 'switch') for (const x of [-.385,.385]) disc(accent,x,h/2,.008,.009,.016)
  panelHardware(id, h/2, h, 0, accent, kit)
  const deviceGroup = new T.Group()
  deviceGroup.name = name
  const map = panelMap({ id, accent, family: name, banks: [[id, 1, units]] }, width, true)
  const face = new T.Mesh(new T.PlaneGeometry(.817, h), new T.MeshStandardMaterial({ map }))
  face.position.set(0, h/2, .004)
  deviceGroup.add(kit.mesh(), face)
  return deviceGroup
}

export function buildTray(rack: Cabinet) {
  const kit = hardwareKit(false, rack.accent)
  const d = rack.depth - .19
  kit.box(steel, 0, .005, -d/2, .84, .009, d)
  kit.box(trim, 0, .011, .007, .85, .017, .02)
  kit.box('#39aaff', 0, .011, .019, .76, .01, .006)
  for (const s of [-1,1]) {
    kit.box(trim, s*.416, .017, -d/2, .012, .031, d)
    kit.box(steel, s*.426, .026, -d/2, .009, .018, d)
    for (let i=0;i<12;i++) kit.box(trim, s*.19, .01, -d*(i+1)/13, .21, .002, .024)
  }
  const tray = new T.Group()
  tray.add(kit.mesh())
  return tray
}

export function placeTray(tray: T.Group, rack: Cabinet, unit: number) {
  tray.name = 'Tray_U' + unit
  tray.userData.unit = unit
  tray.position.set(0, floorY(unit), rack.depth/2 - .084)
}

function buildDoor(rack: Cabinet) {
  const door = new T.Group()
  door.name = 'Rack_door'
  door.position.set(-.49, heightOf(rack)/2, rack.depth/2+.032)
  const h = heightOf(rack)-.14
  const { box, mesh } = hardwareKit(false, rack.accent)
  for (const s of [-1,1]) {
    box(trim,.49+s*.464,0,0,.052,h,.045)
    box(trim,.49,s*(h/2-.032),0,.89,.064,.045)
    box(steel,.49+s*.437,0,0,.006,h-.12,.027)
  }
  for (const y of [-h*.39,0,h*.39]) box(steel,0,y,0,.045,.13,.058)
  box(black,.952,0,.045,.036,.34,.063)
  box(steel,.952,0,.083,.022,.22,.024)
  box(rack.accent,.49,h/2-.03,.024,.28,.012,.006)
  const pane = new T.Mesh(new T.BoxGeometry(.89,h-.12,.009),
    new T.MeshStandardMaterial({ color:'#6597bc', roughness:.24, transparent:true, opacity:.22, depthWrite:false }))
  pane.position.x = .49
  door.add(mesh(),pane)
  return door
}

export function buildRack(rack: Cabinet, layout: Mount[], high: boolean) {
  if (!validLayout(rack, layout)) throw new Error('Invalid rack layout')
  const root = buildCabinet(rack, high, true)
  root.name = rack.name + ' assembly'
  root.userData.rackLayout = { frame: rack.id, mounts: layout }
  const { box, mesh } = hardwareKit(false, rack.accent)
  for (const s of [-1,1]) {
    box(trim,s*.467,heightOf(rack)/2,0,.027,heightOf(rack)-.28,rack.depth-.16)
    box(steel,s*.449,heightOf(rack)/2,rack.depth/2,.034,heightOf(rack)-.28,.022)
    for (let u=1; u<=unitCount(rack); u++) {
      box(black,s*.449,floorY(u)+.03,rack.depth/2+.012,.017,.021,.006)
      if (u%5===0) box(rack.accent,s*.449,floorY(u)+.054,rack.depth/2+.012,.031,.007,.006)
    }
  }
  root.add(mesh(),buildDoor(rack))
  const templates = new Map<string,T.Group>()
  const shelf = layout.length ? buildTray(rack) : null
  for (const mount of layout) {
    const device = deviceById(mount.id)!
    const template = templates.get(device.id) ?? buildDevice(device, high, true)
    templates.set(device.id, template)
    const tray = shelf!.clone()
    placeTray(tray, rack, mount.unit)
    const item = template.clone()
    item.position.y = .01
    if ('family' in device) item.position.z = -.036
    tray.add(item)
    root.add(tray)
  }
  return root
}
