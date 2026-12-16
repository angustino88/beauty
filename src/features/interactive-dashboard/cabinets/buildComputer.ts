import * as T from "three";
import { mm } from "./dimensions.ts";
import type { LabDevice } from "./embedded.ts";
import { hardwareKit } from "./buildCabinet.ts";
import { badge, keyboard, wallpaper } from "./computerArtwork.ts";

type Kit = ReturnType<typeof hardwareKit>
const black = '#0b0d12', graphite = '#282e36', steel = '#a0a9b2'

// Keep the corner radius independent of sheet thickness, e.g. the rounded
// footprint of a thin aluminium lid. The local X/Y plane faces the viewer.
function shell(w:number,h:number,d:number,r:number, fine:boolean) {
  const shape = new T.Shape()
  const x = w/2-r, y = h/2-r
  shape.absarc(x,y,r-1,0,Math.PI/2,false)
  shape.absarc(-x,y,r-1,Math.PI/2,Math.PI,false)
  shape.absarc(-x,-y,r-1,Math.PI,Math.PI*1.5,false)
  shape.absarc(x,-y,r-1,Math.PI*1.5,Math.PI*2,false)
  shape.closePath()
  return new T.ExtrudeGeometry(shape, {
    depth:d-2, bevelSize:1, bevelThickness:1, bevelSegments:fine ? 3 : 1, curveSegments:fine ? 9 : 3,
  }).center()
}

function print(map:T.Texture, w:number, h:number, decal=false) {
  const material = new T.MeshBasicMaterial({ map, alphaTest:decal ? .45 : 0 })
  return new T.Mesh(new T.PlaneGeometry(w,h), material)
}

function mini(group:T.Group, kit:Kit, d:LabDevice, width:number, depth:number, fine:boolean) {
  const { id, accent } = d
  const { add, box, disc } = kit
  const apple = id.startsWith('mac')
  const studio = id==='mac-studio', hp = id==='z2-mini', tiny = id==='thinkcentre'
  const height = studio ? 445 : apple ? 394 : hp ? 327 : 202
  const foot = apple ? 22 : 12
  const y = (height+foot)/2
  add(shell(1000,depth,height-foot,apple ? 132 : 26,fine).rotateX(-Math.PI/2),accent,0,y,-depth/2)
  const logo = print(badge(d,width),960,259,true)
  logo.rotation.x = -Math.PI/2
  logo.position.set(0,height+.5,-depth/2)
  group.add(logo)

  function port(x:number, cy:number, type:'C'|'A'|'HDMI'|'LAN', rear=false) {
    const s = rear ? -1 : 1, z = rear ? -depth : 0
    const w = type==='C' ? 62 : type==='HDMI' ? 106 : 84
    const h = type==='C' ? 23 : type==='LAN' ? 64 : 36
    box(steel,x,cy,z,w+7,h+7,6,3)
    box(black,x,cy,z+s*3,w,h,6,type==='C' ? 3 : 1)
    if (type==='LAN') {
      box('#80ef94',x+31,cy+26,z+s*7,9,5,3)
      for (let i=0;i<8;i++) box('#e5b057',x-25+i*7,cy-22,z+s*7,4,13,3)
    } else box(type==='A' ? '#237bc1' : graphite,x,cy,z+s*7,w*.7,h*.26,3)
  }

  if (apple) {
    add(new T.CylinderGeometry(418,405,foot,fine ? 96 : 32),black,0,foot/2,-depth/2)
    for (const x of [-218,-108]) port(x,y,'C')
    if (studio) {
      box(black,180,y,1,136,14,6,3)
      for (let i=0;i<52;i++) box(graphite,-357+i*14,height*.75,-depth,7,112,5)
    } else {
      disc(graphite,213,y,1,18,4)
      disc(black,213,y,4,13,4)
    }
    disc('#f7fff5',330,y,2,5,5)
    const back = studio ? 135 : y
    for (let i=0;i<(studio ? 4 : 3);i++) port(-300+i*90,back,'C',true)
    port(94,back,'HDMI',true)
    port(218,back,'LAN',true)
    disc(black,327,back,-depth,29,6)
  } else {
    for (const x of [-410,410]) for (const z of [-80,-depth+80]) box(black,x,6,z,85,12,56)
    box(black,0,y,0,962,height-foot-12,10,5)
    const offset = tiny ? 1 : -1
    for (let i=0;i<(hp ? 46 : 31);i++) {
      const x = offset*(457-i*(hp ? 16 : 15))
      box(accent,x,y,7,7,height-50,12)
    }
    if (hp) {
      for (let i=-3;i<=3;i++) box(accent,95,y+i*36,9,730,6,10)
      for (const z of [-106,-200,-294]) box(black,500,129,z,4,35,72)
    } else {
      port(-112*offset,y,'C')
      port(-235*offset,y,'A')
      disc(steel,-331*offset,y,5,19,8)
      disc(black,-331*offset,y,10,14,5)
    }
    if (tiny) box('#dc2639',0,height-14,7,922,7,6)
    disc(graphite,-417*offset,y,6,35,9)
    disc('#79e4ff',-417*offset,y,12,11,5)
    for (const x of [-355,-245,-135]) port(x,y,'A',true)
    port(10,y,'LAN',true)
    port(160,y,'HDMI',true)
    port(294,y,'HDMI',true)
    disc(black,412,y,-depth,26,8)
    for (let i=0;i<30;i++) box(black,500,y,-depth+58+i*15,5,height*.59,7)
  }
}

function laptop(group:T.Group, kit:Kit, d:LabDevice, width:number, depth:number, fine:boolean, open:boolean) {
  const { id, accent } = d
  const apple = id.startsWith('mac'), hp = id==='zbook', think = id==='thinkpad'
  const { add, box } = kit
  const top = id==='macbook-air' ? 25 : hp ? 47 : think ? 37 : 32
  const radius = apple ? 38 : hp ? 15 : 23
  add(shell(1000,depth,top-4,radius,fine).rotateX(-Math.PI/2),accent,0,(top+4)/2,-depth/2)
  for (const side of [-1,1]) {
    for (const z of [-65,-depth+65]) add(new T.CylinderGeometry(24,23,4,24),black,side*419,2,z)
    add(new T.CylinderGeometry(7,7,126,24).rotateZ(Math.PI/2),graphite,side*343,top+3,-depth+10)
    const count = apple ? (side===1 && id==='macbook-air' ? 1 : 3) : hp ? 4 : 2
    for (let i=0;i<count;i++) {
      const z = -depth+94+i*68
      const w = !apple && i===1 ? 45 : i===2 ? 48 : 29
      box(black,side*500,top*.56,z,4,Math.min(15,top*.35),w,2)
      box(!apple && i===1 ? '#306cbb' : steel,side*502,top*.56,z,2,3,w*.65)
    }
    if (hp || think) for (let i=0;i<22;i++)
      box(black,side*(114+i*13),top/2,-depth,7,top*.51,4)
  }
  if (apple) box('#6b7583',0,top-4,0,193,6,4,2)

  // The lid rotates about its lower edge. A closed rack copy can omit all
  // hidden keyboard and display surfaces, including their textures.
  const lid = new T.Group()
  lid.name = 'Display_hinge'
  lid.position.set(0,top+10,-depth+9)
  lid.rotation.x = open ? -.24 : Math.PI/2
  const panel = hardwareKit(fine,accent)
  const h = depth-18
  panel.add(shell(998,h,14,radius,fine),accent,0,h/2,0)
  const logo = print(badge(d,width),900,243,true)
  logo.rotation.y = Math.PI
  logo.position.set(0,h/2,-7.5)
  lid.add(logo)
  if (open) {
    panel.add(shell(985,h-9,4,radius-5,fine),black,0,h/2,7)
    const screen = print(wallpaper(id,width),946,h-64)
    screen.name = 'Display'
    screen.position.set(0,h/2+8,10)
    lid.add(screen)
    if (!apple) {
      panel.disc('#263141',0,h-14,10,7,3)
      panel.disc('#698ebb',0,h-14,12,3,2)
    }
    const keysWidth = hp ? 929 : apple && id==='macbook-air' ? 898 : 805
    const center = -depth+223
    box(black,0,top+1,center,keysWidth+9,5,318,2)
    const keys = print(keyboard(id,width),keysWidth,310)
    keys.name = 'Keyboard'
    keys.rotation.x = -Math.PI/2
    keys.position.set(0,top+4,center)
    group.add(keys)
    const pad = apple ? 416 : 349
    const x = hp ? -78 : 0
    box(graphite,x,top+.5,-143,pad+6,2,220,1)
    box(accent,x,top+1,-143,pad,2,214,1)
    if (think) {
      add(new T.CylinderGeometry(11,12,10,24),'#ee1936',-37,top+9,center+44)
      for (const i of [-1,0,1]) {
        box(black,i*115,top+3,-232,110,4,35)
        if (i) box('#ea2b33',i*115,top+5,-245,108,2,4)
      }
    }
    if (!hp) for (const side of [-1,1]) for (let i=0;i<46;i++)
      box(graphite,side*(keysWidth/4+241),top+.4,center-135+i*6,keysWidth>850 ? 20 : 42,1,2)
  }
  lid.add(panel.mesh())
  group.add(lid)
}

export function buildComputer(device: LabDevice, width: number, fine: boolean, lidOpen: boolean) {
  const group = new T.Group();
  const scale = mm(device.widthMm) / 1000;
  const depth = mm(device.depthMm) / scale;
  const kit = hardwareKit(fine, device.accent);
  group.name = "Reference · " + device.name;
  group.userData.labDevice = device.id;
  if (device.family === "Laptops") {
    group.userData.lidOpen = lidOpen;
    laptop(group, kit, device, width, depth, fine, lidOpen);
  } else mini(group, kit, device, width, depth, fine);
  group.add(kit.mesh());
  group.scale.setScalar(scale);
  return group;
}
