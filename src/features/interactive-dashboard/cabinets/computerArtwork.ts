import { printSurface } from './printSurface'
import type { LabDevice } from './embedded'

// Common 1,000-unit drawing grid across all three texture budgets.
function surface(width: number, height: number) {
  const { ctx, texture, canvas } = printSurface(width,width*height/1000)
  ctx.scale(width/1000,canvas.height/height)
  return { ctx, texture }
}

export function badge(device: LabDevice, width: number) {
  const { ctx, texture } = surface(width,270)
  const { id } = device
  ctx.translate(500,135)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillStyle = ['mac-mini','mac-studio','macbook-air','precision'].includes(id) ? '#36414e' : '#d6dee7'
  if (id.startsWith('mac')) {
    // A small polished fruit inlay with a leaf and a cutout.
    ctx.scale(.83,.83)
    ctx.fill(new Path2D('M 0 -53 C 38 -74 61 -56 72 -43 C 38 -22 45 14 78 26 C 41 106 32 65 0 73 C -37 88 -56 75 -75 31 C -104 -38 -65 -80 0 -53 M 0 -63 Q -3 -102 40 -109 Q 37 -69 0 -63'))
  } else if (id==='thinkpad' || id==='thinkcentre') {
    ctx.rotate(-.23)
    ctx.font = 'italic bold 54px sans-serif'
    ctx.fillText(id==='thinkpad' ? 'ThinkPad' : 'ThinkCentre',0,0)
    ctx.fillStyle = '#ff2439'
    ctx.beginPath()
    ctx.arc(id==='thinkpad' ? -43 : -79,-18,5,0,Math.PI*2)
    ctx.fill()
  } else if (id==='zbook' || id==='z2-mini') {
    ctx.transform(1,0,-.35,1,0,0)
    ctx.font = 'bold 155px sans-serif'
    ctx.fillText('Z',0,8)
  } else {
    ctx.strokeStyle = ctx.fillStyle
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(0,0,78,0,Math.PI*2)
    ctx.stroke()
    ctx.font = 'bold 44px sans-serif'
    ctx.fillText('DELL',0,3)
  }
  return texture
}

const palettes: Record<string,string[]> = {
  'macbook-air':['#388bc6','#fee1b1','#4c9eb5','#16396a','#0a1a43'],
  'macbook-pro':['#191549','#f68aca','#9058dd','#423996','#140d35'],
  zbook:['#07305b','#44edff','#0676ac','#103577','#071230'],
  thinkpad:['#340b26','#ffd594','#f44546','#891537','#230e26'],
  precision:['#092b3b','#c8fdc7','#12b999','#056478','#081e3a'],
}

// Original layered landscape. Drawing directly on the display keeps the thin
// horizon, highlights and camera cutout sharp in the exported binary.
export function wallpaper(id: string, width: number) {
  const { ctx, texture } = surface(width,620)
  const [sky,light,mid,shade,ink] = palettes[id]
  const wash = ctx.createLinearGradient(0,0,0,460)
  wash.addColorStop(0,sky)
  wash.addColorStop(1,light)
  ctx.fillStyle = wash
  ctx.fillRect(0,0,1000,620)
  const sun = id==='zbook' || id==='macbook-air' ? 695 : 270
  const halo = ctx.createRadialGradient(sun,250,60,sun,250,290)
  halo.addColorStop(0,'#fff5c656')
  halo.addColorStop(1,'#fff5c600')
  ctx.fillStyle = halo
  ctx.fillRect(0,0,1000,620)
  ctx.fillStyle = '#fff7df'
  ctx.beginPath()
  ctx.arc(sun,250,69,0,Math.PI*2)
  ctx.fill()
  for (let i=0; i<7; i++) {
    const y = 290+i*43
    const gradient = ctx.createLinearGradient(0,y-95,0,y+100)
    gradient.addColorStop(0,i<2 ? light : i<5 ? mid : shade)
    gradient.addColorStop(1,i<2 ? mid : i<4 ? shade : ink)
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(-10,650)
    for (let x=-10; x<=1010; x+=2) {
      const slope = x/180+i*1.7+sun/150
      ctx.lineTo(x,y+Math.sin(slope)*62+Math.cos(x/85-i)*24+Math.sin(x/37+i)*6)
    }
    ctx.lineTo(1010,650)
    ctx.fill()
    ctx.strokeStyle = '#fff6d762'
    ctx.lineWidth = 1.4
    ctx.stroke()
  }
  if (id.startsWith('mac')) {
    ctx.fillStyle = '#080a0e'
    ctx.beginPath()
    ctx.roundRect(450,-10,100,34,8)
    ctx.fill()
    ctx.fillStyle = '#1f3551'
    ctx.beginPath()
    ctx.arc(500,10,5,0,Math.PI*2)
    ctx.fill()
  }
  return texture
}

export function keyboard(id: string, width: number) {
  const { ctx, texture } = surface(width,338)
  const apple = id.startsWith('mac')
  const pad = id==='zbook'
  const rows = [
    'esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 ◉',
    '~ 1 2 3 4 5 6 7 8 9 0 - = delete',
    'tab Q W E R T Y U I O P [ ] |',
    'caps A S D F G H J K L : " return',
    'shift Z X C V B N M , . / shift',
    apple ? 'fn ctrl opt cmd _ cmd opt ◀ ↕ ▶' : 'ctrl fn ◆ alt _ alt ctrl ◀ ↕ ▶',
  ]
  const numeric = ['home end pg↑ pg↓','num / * -','7 8 9 +','4 5 6 +','1 2 3 ↵','0 . ↵']
  ctx.fillStyle = '#090d14'
  ctx.fillRect(0,0,1000,338)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const spans: Record<string,number> = { delete:1.9, tab:1.52, caps:1.84, return:2.2, shift:2.45, _:5.7, cmd:1.4, ctrl:1.3 }
  function draw(line:string, row:number, start:number, extent:number) {
    const labels = line.split(' ')
    const lengths = labels.map(label => spans[label] ?? 1)
    const step = extent / lengths.reduce((a,b)=>a+b)
    const y = 6 + row*55
    let x = start
    labels.forEach((label,i) => {
      const w = step*lengths[i]
      ctx.beginPath()
      ctx.roundRect(x+3,y,w-6,49,6)
      ctx.fillStyle = '#242830'
      ctx.fill()
      ctx.strokeStyle = '#444853'
      ctx.stroke()
      ctx.fillStyle = '#f2f5fa'
      ctx.font = (label.length>1 ? '13' : '19')+'px sans-serif'
      if (label!=='_') ctx.fillText(label,x+w/2,y+24,w-10)
      x+=w
    })
  }
  rows.forEach((line,i) => {
    draw(line,i,4,pad ? 770 : 992)
    if (pad) draw(numeric[i],i,784,212)
  })
  return texture
}
