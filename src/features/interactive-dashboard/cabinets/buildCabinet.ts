import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { heightOf, type Cabinet } from './catalog.ts'
import { panelMap } from './panels.ts'

const steel = '#8595a6'
const rubber = '#121922'
const trim = '#303c49'

// A cabinet is two draws: vertex-colored hardware and a continuous faceplate.
// All coordinates are local, with the feet at y=0 and front facing +Z.
export function buildCabinet(model: Cabinet, high: boolean) {
  const { depth, accent, finish } = model
  const h = heightOf(model), z = depth / 2
  const parts: T.BufferGeometry[] = []
  function add(shape: T.BufferGeometry, color: string, x: number, y: number, z: number) {
    const geo = shape.index ? shape.toNonIndexed() : shape
    geo.deleteAttribute('uv')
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
    for (let i = 1; i <= (high ? 6 : 3); i++) {
      add(new T.TorusGeometry(r * (.23 + .7 * i / (high ? 6 : 3)), .004, 5, high ? 64 : 20),
        steel, x, y, front + .049)
    }
    for (const angle of [-.78, .78]) {
      add(new T.BoxGeometry(.014, r * 2, .015).rotateZ(angle), trim, x, y, front + .056)
    }
  }

  box(rubber, 0, h/2 + .02, 0, 1, h - .12, depth - .04, .025)
  box(finish, 0, h - .037, 0, 1.04, .074, depth, .014)
  box(trim, 0, .092, 0, 1.04, .085, depth, .01)
  box(rubber, 0, h - .11, 0, .68, .24, depth + .005)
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
      box(rubber, side * .524, y + sy/2 - .112, 0, .012, .063, .18, .005)
      box(steel, side * .53, y + sy/2 - .123, 0, .009, .012, .14)
      for (let j = 0; j < 6; j++) box(trim, side * .524, y - sy/2 + .09 + j * .026, 0, .007, .012, depth * .62)
    }
    box(rubber, 0, h, side * depth * .213, .71, .008, depth * .337)
    for (let i = -10; i <= 10; i++) box(trim, i * .032, h + .007, side * depth * .213, .017, .012, depth * .33)
    // Rear power rails and sockets.
    box(trim, side * .38, h/2, -z, .096, h - .3, .08)
    for (let i = .24; i < h - .16; i += .13) {
      box(rubber, side * .38, i, -z - .042, .062, .082, .013)
      box(steel, side * .38, i, -z - .051, .032, .011, .01)
    }
  }

  let top = h - .14
  for (const [kind, count, units] of model.banks) {
    const dy = units * .06
    for (let i = 0; i < count; i++) {
      const y = top - dy/2
      box(trim, 0, y, -z, .61, dy - .01, .05)
      box(rubber, -.12, y, -z - .026, .31, dy * .56, .014)
      for (let j = 0; j < 4; j++) box(steel, .084 + j * .054, y, -z - .026, .033, .026, .017)
      box(rubber, 0, top, z, .87, .006, .022)
      if (kind === 'fan') fan(0, y, .324, z + .014)
      if (kind === 'gpu' || kind === 'battery' || kind === 'server') {
        for (const s of [-1, 1]) {
          const x = s * .389
          box(steel, x, y, z + .03, .031, dy * .71, .051)
          box(trim, x, y, z + .057, .028, dy * .56, .026)
          box(accent, x, y + dy * .25, z + .071, .028, .012, .007)
        }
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
          cable([accent,'#439bff','#f6b63d'][j % 3], .008, [
            [x, y, z], [x, y, z + .066], [x + .18, y - .089 + .01 * j, z + .108],
            [x + .41, y, z + .069], [x + .41, y, z],
          ])
        }
      }
      if (kind === 'pump' && model.id === 'liquid') {
        for (const s of [-1, 1]) {
          disc(steel, s * .22, y, z, .089, .12)
          disc(s === 1 ? '#df623f' : accent, s * .22, y, z + .069, .063, .027)
          if (i === 0) cable(rubber, .042, [[s*.22,y,z+.08],[s*.22,y-.07,z+.18],[s*.22,y-dy+.07,z+.18],[s*.22,y-dy,z+.08]])
        }
      }
      top -= dy
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -.24 + i * .13
    cable(i % 2 ? accent : rubber, .013, [
      [x, h - .24, -z], [x, h - .31, -z - .09], [.22 + i*.036, h * .57, -z - .1],
      [.22 + i*.036, .35, -z - .083], [.35, .24, -z],
    ])
  }
  const group = new T.Group()
  group.name = model.name
  const shell = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .2 }))
  const face = new T.Mesh(new T.PlaneGeometry(.868, h - .28),
    new T.MeshStandardMaterial({ map: panelMap(model, high), roughness: .6 }))
  face.position.set(0, h/2, z + .006)
  group.add(shell, face)
  return group
}

export function disposeCabinet(group: T.Group) {
  for (const child of group.children) {
    if (child instanceof T.Mesh) {
      child.geometry.dispose()
      child.material.map?.dispose()
      child.material.dispose()
    }
  }
}
