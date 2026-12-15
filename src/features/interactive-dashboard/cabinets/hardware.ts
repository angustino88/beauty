import type { Panel } from './catalog.ts'

type Draw = {
  box: (color: string, x: number, y: number, z: number, w: number, height: number, depth: number, radius?: number) => void
  disc: (color: string, x: number, y: number, z: number, radius: number, depth: number) => void
  cable: (color: string, radius: number, points: number[][]) => void
  fan: (x: number, y: number, radius: number, z: number) => void
  ring: (color: string, x: number, y: number, z: number, radius: number, thickness: number) => void
}

const aluminum = '#aab7c3'
const black = '#111820'
const graphite = '#394956'
const red = '#e95340'
const blue = '#279ce8'

// Centered on the bank. Z is the cabinet face, directly behind the print.
export function panelHardware(kind: Panel, y: number, dy: number, z: number, accent: string, draw: Draw) {
  const { box, disc, cable, ring, fan } = draw
  const top = y + dy / 2
  function handle(x: number, width: number, cy = y) {
    for (const side of [-1, 1]) box(aluminum, x + side * width / 2, cy, z+.04, .026, .035, .08)
    box(black, x, cy, z+.083, width+.022, .036, .038, .007)
  }
  function port(x: number, cy: number, c: string, radius: number) {
    disc(aluminum, x, cy, z+.024, radius, .045)
    disc(c, x, cy, z+.055, radius*.82, .026)
    disc(black, x, cy, z+.072, radius*.51, .016)
  }
  switch (kind) {
    case 'sled':
      for (const x of [-.34,-.053,.053,.34]) {
        box(graphite,x,y,z+.023,.04,dy*.84,.042)
        box(accent,x,y-.1,z+.048,.022,.046,.01)
      }
      break
    case 'coldplate':
      for (const side of [-1,1]) {
        const x = side*.32, c = side === 1 ? red : blue
        for (const offset of [-.12,.12]) port(x,y+offset,c,.044)
        cable(c,.019,[[x,y+.12,z+.065],[x,y+.11,z+.124],[side*.26,y,z+.152],[x,y-.11,z+.124],[x,y-.12,z+.065]])
      }
      break
    case 'node':
    case 'rectifier':
      for (let i=0; i<(kind==='node' ? 5 : 4); i++) {
        const x = (i+.5)*.784/(kind==='node' ? 5 : 4)-.392
        if (kind==='node') {
          disc(aluminum,x,y+.01,z+.02,.032,.032)
          disc(black,x,y+.01,z+.04,.022,.01)
          disc(accent,x,y+.01,z+.046,.011,.005)
          box(black,x,y-.06,z+.022,.078,.019,.03)
        } else {
          fan(x,y-.01,.071,z+.01)
        }
      }
      break
    case 'flash':
    case 'linecard':
    case 'plc': {
      const n = kind==='flash' ? 16 : kind==='plc' ? 10 : 8
      for (let i=0; i<n; i++) {
        const w=.784/n, x=(i+.5)*w-.392
        box(graphite,x-w*.47,y,z+.022,.008,dy-.02,.033)
        box(kind==='plc' ? '#398c78' : aluminum,x,y-dy/2+.036,z+.036,w*.72,.021,.053)
        if (kind==='linecard') box(accent,x,top-.067,z+.036,w*.65,.019,.054)
      }
      break
    }
    case 'tape':
      for (const s of [-1,1]) {
        box(graphite,.392*s,y,z+.027,.036,dy-.024,.048)
        box(aluminum,.38*s,y,z+.056,.008,dy-.036,.012)
        box(black,0,y+s*(dy/2-.024),z+.021,.81,.028,.038)
      }
      box(graphite,0,y+.08,z+.08,.79,.04,.055)
      box(aluminum,-.16,y+.08,z+.119,.14,.134,.036,.01)
      box(black,-.16,y+.08,z+.145,.105,.077,.021)
      box(accent,-.16,y+.08,z+.159,.078,.013,.009)
      break
    case 'drawer':
      handle(-.25,.18)
      handle(.25,.18)
      for (const side of [-1,1]) box(accent,side*.39,y,z+.014,.009,dy*.79,.018)
      break
    case 'optic':
      for (let i=0; i<12; i++) {
        const x = (i-5.5)*.0648
        box(graphite,x,y-.009,z+.019,.054,.032,.031)
        box(i%3 ? accent : blue,x,y-.009,z+.038,.033,.016,.012)
      }
      break
    case 'patch':
      box(graphite,0,y,z+.045,.78,.112,.071)
      for (let i=0;i<16;i++) {
        const x = (i-7.5)*.0486
        const color=[accent,'#f4b944','#c1d9e8','#16b49a'][Math.floor(i/4)]
        for (const s of [-1,1]) box(color,x,y+s*.113,z+.04,.024,.028,.074)
        cable(color,.009,[[x,y+.113,z+.056],[x,y+.084,z+.126],[x+.016,y,z+.145],[x,y-.084,z+.126],[x,y-.113,z+.056]])
      }
      for (let i=0;i<4;i++) box(black,(i-1.5)*.1944,y,z+.154,.194,.033,.018)
      break
    case 'cells':
      for (let i=0;i<4;i++) {
        const x=(i-1.5)*.193
        for (const s of [-1,1]) disc(s===1 ? red : blue,x+s*.058,y-.081,z+.033,.024,.052)
        if (i<3) box('#ca8451',x+.0965,y-.081,z+.066,.101,.028,.018)
        box(black,x,y+.112,z+.027,.09,.024,.05)
      }
      break
    case 'transfer':
      for (const s of [-1,1]) {
        const x=s*.234
        disc(aluminum,x,y+.088,z+.044,.102,.08)
        disc(black,x,y+.088,z+.093,.084,.036)
        box(s===1 ? blue : red,x,y+.088,z+.128,.048,.154,.054,.01)
      }
      break
    case 'breaker':
      for (let j=0; j<3; j++) for (let i=0;i<12;i++) {
        const x=-.340+i*.06163, cy=top-(127+j*208)*dy/700
        box(black,x,cy,z+.019,.047,.032,.027)
        box(accent,x,cy+.007,z+.038,.044,.018,.015)
      }
      break
    case 'gauge':
      for (const x of [-.259,0,.259]) ring(graphite,x,y,z+.025,.111,.012)
      break
    case 'coax':
      for (let j=0;j<8;j++) {
        const x=(j-3.5)*.0955
        port(x,y,'#c89751',.03)
        disc('#ecbd75',x,y,z+.083,.006,.016)
      }
      break
    case 'scope':
      for (const x of [.257,.34]) for (const t of [-1,0,1]) {
        const cy=y+t*dy*.218
        disc(black,x,cy,z+.018,.034,.03)
        disc(aluminum,x,cy,z+.052,.027,.048)
        box(black,x,cy+.014,z+.078,.004,.018,.005)
      }
      break
    case 'clock':
    case 'meter':
    case 'console': {
      const width = kind === 'meter' ? .408 : .78
      const height = kind === 'clock' ? dy-.076 : dy*.69
      const cy = kind === 'clock' ? y : y+.015*dy
      for (const s of [-1,1]) {
        box(black,s*width/2,cy,z+.02,.019,height,.024)
        box(black,0,cy+s*height/2,z+.02,width+.019,.019,.024)
      }
      break
    }
    case 'twinfan':
      for(const x of [-.21,.21]) fan(x,y,.195,z+.015)
      break
    case 'louver':
    case 'coil': {
      const n = Math.floor(dy / (kind==='coil' ? .032 : .056))
      for(let i=0;i<n;i++) box(aluminum,0,top-(i+.5)*dy/n,z+.034,.79,dy/n*.47,.063)
      if (kind==='coil') for (const s of [-1,1]) {
        box(graphite,s*.255,y,z+.074,.027,dy,.036)
        box('#c3855c',s*.366,y,z+.086,.025,dy-.03,.045)
      }
      break
    }
    case 'manifold':
      for (const s of [-1,1]) {
        const x=s*.24, color=s===1 ? red : blue
        box(aluminum,x,y,z+.071,.104,dy-.082,.112,.015)
        box(color,x,y,z+.13,.037,dy-.096,.009)
        for (let j=0; j<12; j++) {
          const cy = top-(j+.5)*dy/12
          disc(graphite,x,cy,z+.154,.04,.047)
          cable(color,.014,[[x,cy,z+.158],[x,cy,z+.219],[s*.165,cy-.026,z+.24],[s*.095,cy-.04,z+.16],[s*.095,cy-.04,z+.01]])
        }
      }
      break
  }
}
