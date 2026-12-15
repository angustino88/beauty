import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { panelHardware } from './hardware.ts'
import { heightOf, widthOf, type Cabinet } from './catalog.ts'
import { printWidth } from './printSurface.ts'
import { panelMap } from './panels.ts'

const steel = '#8595a6'
const rubber = '#121922'
const trim = '#303c49'

export function hardwareKit(high: boolean, accent: string) {
  const parts: T.BufferGeometry[] = []
  function add(shape: T.BufferGeometry, color: string, x: number, y: number, z: number) {
    // Weld repeated bevel vertices before assigning colors. Keep normal seams.
    shape.deleteAttribute('uv')
    const geo = shape.index ? shape : mergeVertices(shape, 1e-6)
    geo.translate(x, y, z)
    const rgb = new T.Color(color)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geo)
  }
  function box(c: string, x: number, y: number, z: number, w: number, height: number, d: number, radius = 0) {
    add(radius && high ? new RoundedBoxGeometry(w, height, d, 2, radius) :
      new T.BoxGeometry(w, height, d), c, x, y, z)
  }
  function cable(color: string, r: number, points: number[][]) {
    const path = new T.CatmullRomCurve3(points.map(([x,y,z]) => new T.Vector3(x,y,z)))
    add(new T.TubeGeometry(path, high ? 36 : 12, r, high ? 10 : 5), color, 0, 0, 0)
  }
  function disc(color: string, x: number, y: number, z: number, r: number, d: number) {
    add(new T.CylinderGeometry(r, r, d, high ? 48 : 16).rotateX(Math.PI / 2), color, x, y, z)
  }
  function ring(color: string, x: number, y: number, z: number, radius: number, thickness: number) {
    add(new T.TorusGeometry(radius, thickness, high ? 8 : 5, high ? 48 : 20), color, x, y, z)
  }
  function fan(x: number, y: number, r: number, front: number) {
    disc(steel, x, y, front, r, .02)
    disc(rubber, x, y, front + .013, r * .94, .015)
    for (let i = 0; i < 9; i++) {
      const blade = new T.CircleGeometry(1, high ? 24 : 8)
        .scale(.44 * r, .15 * r, 1).rotateZ(.42).translate(.5 * r, 0, 0).rotateZ(i * Math.PI * 2 / 9)
      add(blade, '#46586a', x, y, front + .024)
    }
    disc(trim, x, y, front + .024, r * .26, .026)
    disc(accent, x, y, front + .04, r * .13, .01)
    const rings = high ? (r < .1 ? 3 : 6) : 2
    for (let i = 1; i <= rings; i++) {
      add(new T.TorusGeometry(r * (.23 + .7 * i / rings), Math.min(.004,r*.024), 5, high ? 48 : 16),
        steel, x, y, front + .049)
    }
    for (const angle of [-.78, .78]) {
      add(new T.BoxGeometry(Math.min(.014,r*.07), r * 2, .015).rotateZ(angle), trim, x, y, front + .056)
    }
  }

  function mesh() {
    return new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .2 }))
  }
  return { add, box, disc, cable, fan, ring, mesh }
}

// Coordinates are local, with the feet at y=0 and front facing +Z.
export function buildCabinet(model: Cabinet, high: boolean, hollow = false) {
  const { depth, accent, finish } = model
  const h = heightOf(model), z = depth / 2
  const draw = hardwareKit(high, accent)
  const { box, disc, cable, fan } = draw
  if (hollow) box(rubber, 0, h/2, -z+.04, .98, h-.16, .065)
  else box(rubber, 0, h/2 + .02, 0, 1, h - .12, depth - .04, .025)
  box(finish, 0, h - .037, 0, 1.04, .074, depth, .014)
  box(trim, 0, .092, 0, 1.04, .085, depth, .01)
  box(rubber, 0, h - .11, 0, .68, hollow ? .058 : .24, depth + .005)
  box(accent, -.25, h - .091, z + .008, .12, .019, .018)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(finish, side * .481, h/2, end * (z - .042), .078, h - .14, .104, .009)
      box(rubber, side * .435, .034, end * (z - .1), .108, .068, .116)
      box(steel, side * .435, .065, end * (z - .1), .12, .026, .13)
      box(steel, side * .44, h/2, end * (z - .008), .018, h - .28, .019)
    }
    const sections = h > 2 ? 2 : 1
    const sy = (h - .24) / sections
    for (let i = 0; i < sections; i++) {
      const y = .13 + sy * (i + .5)
      box(finish, side * .507, y, 0, .03, sy - .013, depth - .218, .009)
      // Rolled panel seams, keyed side latches and recessed corner fixings.
      for (const end of [-1, 1]) {
        const lip = end*(z-.14)
        box(trim,side*.523,y,lip,.006,sy-.045,.009)
        if (high) for (const sign of [-1,1]) {
          const cy = y+sign*(sy/2-.052), cz = lip-end*.02
          draw.add(new T.CylinderGeometry(.012,.012,.008,24).rotateZ(Math.PI/2),
            steel, side*.525, cy, cz)
          box(rubber,side*.529,cy,cz,.002,.003,.014)
          box(rubber,side*.529,cy,cz,.002,.014,.003)
        }
      }
      box(rubber, side * .524, y + sy/2 - .112, 0, .012, .063, .18, .005)
      box(steel, side * .53, y + sy/2 - .123, 0, .009, .012, .14)
      for (let j = 0; j < 6; j++) box(trim, side * .524, y - sy/2 + .09 + j * .026, 0, .007, .012, depth * .62)
    }
    box(rubber, 0, h, side * depth * .213, .71, .008, depth * .337)
    for (let i = -10; i <= 10; i++) box(trim, i * .032, h + .007, side * depth * .213, .017, .012, depth * .33)
    box(accent,side*.526,h-.165,0,.006,.023,depth*.52)
    for (const end of [-1,1]) {
      box(trim,side*.446,h+.005,end*(z-.11),.078,.012,.116,.005)
      box(rubber,side*.446,h+.012,end*(z-.11),.049,.005,.086)
    }
    // Rear power rails and sockets.
    box(trim, side * .38, h/2, -z, .096, h - .3, .08)
    for (let i = .24; i < h - .16; i += .13) {
      box(rubber, side * .38, i, -z - .042, .062, .082, .013)
      box(steel, side * .38, i, -z - .051, .032, .011, .01)
    }
  }


  let cursor = h - .14
  for (const [kind, count, units] of model.banks) {
    const dy = units * .06
    for (let i = 0; i < count; i++) {
      const top = cursor
      cursor -= dy
      const y = top - dy/2
      box(trim, 0, y, -z, .61, dy - .01, .05)
      box(rubber, -.12, y, -z - .026, .31, dy * .56, .014)
      for (let j = 0; j < 4; j++) box(steel, .084 + j * .054, y, -z - .026, .033, .026, .017)
      if (hollow) continue
      box(rubber, 0, top, z, .87, .006, .022)
      panelHardware(kind,y,dy,z,accent,draw)
      if (kind === 'gpu' || kind === 'battery') {
        for (const s of [-1,1]) box(steel,0,y+s*dy*.34,z+.018,.688,.009,.022)
      }
      if (kind === 'server') {
        for (const x of [-.217,-.03,.157]) box(trim,x,y,z+.015,.011,dy-.024,.018)
      }
      if (kind === 'fan') fan(0, y, .324, z + .014)
      if (kind === 'gpu' || kind === 'battery' || kind === 'server') {
        for (const s of [-1, 1]) {
          const x = s * .389
          box(steel, x, y, z + .03, .031, dy * .71, .051)
          box(trim, x, y, z + .057, .028, dy * .56, .026)
          box(accent, x, y + dy * .25, z + .071, .028, .012, .007)
        }
      }
      if (kind === 'disk' && high) {
        for (let j=0;j<4;j++) for (let k=0;k<4;k++) {
          box(accent,-.227+j*.194,top-(k+.65)*dy/4,z+.033,.013,.012,.013)
        }
      }
      if (kind === 'blade') {
        for (let j=0;j<12;j++) box(steel,-.357+j*.065,y-dy*.39,z+.038,.041,.017,.041)
      }
      if (kind === 'disk' || kind === 'blade') {
        const n = kind === 'disk' ? 4 : 12
        for (let j = 1; j <= n; j++) box(trim, -.407 + j * .774/n, y, z + .018, .018, dy - .029, .038)
      }
      if (kind === 'radiator') {
        for (let j = 0; j < 28; j++) box(steel, 0, top - .04 - j * .041, z + .021, .8, .016, .052)
      }
      if (kind === 'console') {
        box(trim, 0, top - dy + .012, z + .137, .83, .04, .34, .01)
        for (let j = 0; j < 5; j++) for (let k = 0; k < 15; k++)
          box(rubber, -.35 + .05 * k, top - dy + .038, z + .067 + .045 * j, .044, .018, .039)
      }
      if (kind === 'fiber' || (kind === 'switch' && model.id === 'network')) {
        for (let j = 0; j < 6; j++) {
          const x = -.36 + .061 * j
          for(const end of [x,x+.41]) box(trim,end,y,z+.03,.034,.026,.054)
          cable([accent,'#439bff','#f6b63d'][j % 3], .008, [
            [x, y, z], [x, y, z + .066], [x + .18, y - .089 + .01 * j, z + .108],
            [x + .41, y, z + .069], [x + .41, y, z],
          ])
        }
      }
      if (kind === 'pump') {
        for (const s of [-1, 1]) {
          disc(steel, s * .22, y, z, .089, .12)
          disc(s === 1 ? '#df623f' : accent, s * .22, y, z + .069, .063, .027)
          if (i === 0) cable(rubber, .042, [[s*.22,y,z+.08],[s*.22,y-.07,z+.18],[s*.22,y-dy+.07,z+.18],[s*.22,y-dy,z+.08]])
        }
      }
    }
  }
  // Keep the service face clear of the rails. Coolant pipes, busbars and
  // network trunks follow different routes and stay inside the same bay.
  const rear = -z - .048
  for (const side of [-1,1]) {
    const lineColor = side === 1 ? '#ed6745' : '#378bf0'
    if (model.family === 'Cooling') {
      const x = side*.217
      box(steel,x,h/2,rear,.063,h-.41,.078)
      box(lineColor,x,h/2,rear-.043,.018,h-.43,.008)
      for(const y of [.28,h-.28]) {
        disc(trim,x,y,rear-.034,.071,.06)
        disc(lineColor,x,y,rear-.074,.049,.03)
        disc(rubber,x,y,rear-.093,.03,.018)
      }
    } else if (model.family === 'Power') {
      box('#bb784a',side*.17,h/2,rear,.053,h-.46,.023)
      for(let y=.29;y<h-.22;y+=.23) {
        box(rubber,side*.17,y,rear-.016,.102,.051,.018)
        disc(steel,side*.17,y,rear-.03,.014,.014)
      }
    } else {
      const count = model.family === 'Network' ? 6 : 3
      for (let i=0;i<count;i++) {
        const x = side*(.049+i*.043), trunk=side*(.324-i*.024)
        const y = h-.215-i*.055, end=.22+i*.039
        const color = model.family==='Network' ? [accent,'#e7b745','#5c96d6'][i%3] : i===0 ? accent : rubber
        box(steel,x,y,-z-.036,.034,.033,.044)
        box(steel,x,end,-z-.036,.034,.033,.044)
        cable(color,.009,[
          [x,y,rear], [x,y-.024,rear-.05], [trunk,y-.16,rear-.069],
          [trunk,h*.5,rear-.074], [trunk,end+.16,rear-.069], [x,end+.024,rear-.05], [x,end,rear],
        ])
      }
      box(trim,side*.262,h/2,rear-.075,.175,.027,.026)
    }
  }
  const scale = widthOf(model)/1.04
  const group = new T.Group()
  group.name = model.name
  const shell = draw.mesh()
  shell.geometry.scale(scale,1,1)
  shell.name = model.id + '-hardware'
  group.add(shell)
  if (hollow) return group
  const face = new T.Mesh(new T.PlaneGeometry(.868*scale, h - .28),
    new T.MeshStandardMaterial({ map: panelMap(model, high ? printWidth.standalone : printWidth.room), roughness: .6 }))
  face.position.set(0, h/2, z + .006)
  face.name = model.id + '-faceplate'
  group.add(face)
  return group
}

export function disposeCabinet(group: T.Group) {
  const seen = new Set<T.BufferGeometry>()
  group.traverse(child => {
    if (child instanceof T.Mesh && !seen.has(child.geometry)) {
      seen.add(child.geometry)
      child.geometry.dispose()
      child.material.map?.dispose()
      child.material.dispose()
    }
  })
}
