import { CanvasTexture, SRGBColorSpace } from 'three'
import { unitCount, type Cabinet, type Panel } from './catalog.ts'

// Use a single mipmapped print for the entire front. Draw in 1,000 px by
// 70 px/U coordinates so port spacing stays constant on shorter cabinets.
export function panelMap(model: Cabinet, high: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = high ? 2048 : 512
  canvas.height = high ? 4096 : 1024
  const ctx = canvas.getContext('2d')!
  ctx.scale(canvas.width / 1000, canvas.height / (70 * unitCount(model)))
  const dark = '#0b1118'
  const edge = '#81909f'
  const { accent } = model
  const rect = (x: number, y: number, w: number, h: number, color: string | CanvasGradient | CanvasPattern) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function plate(x: number, y: number, w: number, h: number, light = false) {
    const gradient = ctx.createLinearGradient(0, y, 0, y + h)
    gradient.addColorStop(0, light ? '#dce3e9' : '#525f6c')
    gradient.addColorStop(0.25, light ? '#99a9b7' : '#323d49')
    gradient.addColorStop(1, light ? '#738395' : '#202934')
    rect(x, y, w, h, gradient)
    rect(x, y, w, 2, light ? 'white' : edge)
    rect(x, y + h - 4, w, 4, dark)
  }
  function text(label: string, x: number, y: number, size: number, color = '#dbe5ee') {
    ctx.font = 'bold ' + size + 'px monospace'
    ctx.fillStyle = color
    ctx.fillText(label, x, y)
  }
  const tile = document.createElement('canvas')
  tile.width = 24
  tile.height = 20
  const dots = tile.getContext('2d')!
  for (const [x,y] of [[6,5],[18,15]]) {
    dots.beginPath()
    dots.arc(x, y, 4.6, 0, 2 * Math.PI)
    dots.fillStyle = '#060a11'
    dots.fill()
    dots.strokeStyle = '#576371'
    dots.stroke()
  }
  const grille = ctx.createPattern(tile, 'repeat')!

  function panel(kind: Panel, h: number, index: number) {
    rect(0, 0, 1000, h, dark)
    plate(4, 3, 992, h - 7, kind === 'switch' || kind === 'pump')
    for (const x of [20, 980]) {
      for (const y of [16,h - 20]) {
        rect(x - 7, y - 7, 14, 14, edge)
        rect(x - 5, y - 2, 10, 4, dark)
      }
    }
    const tag = model.id.toUpperCase() + ' / ' + String(index + 1).padStart(2, '0')
    switch (kind) {
      case 'disk':
      case 'blade':
      case 'server': {
        const rows = kind === 'disk' ? 4 : 1
        const cols = kind === 'blade' ? 12 : kind === 'disk' ? 4 : 3
        const w = (kind === 'server' ? 648 : 896) / cols
        const dy = (h - 20) / rows
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const x = 52 + i * w, y = 9 + j * dy
          rect(x, y, w, dy, dark)
          plate(x + 4, y + 4, w - 8, dy - 6)
          rect(x + 9, y + 11, w - 22, dy - 26, grille)
          rect(x + 9, y + 9, 13, dy - 24, '#090f17')
          rect(x + 11, y + 11, 9, 9, '#72ffae')
          rect(x + w - 32, y + 10, 17, dy - 25, edge)
          rect(x + w - 32, y + dy - 29, 17, 12, accent)
          if (kind === 'blade') text(String(i + 1).padStart(2, '0'), x + 15, y + 60, 24)
        }
        if (kind === 'server') {
          rect(720, 14, 220, h - 30, grille)
          rect(730, 30, 190, 50, '#16202a')
          text(tag, 744, 61, 19)
          rect(735, 89, 46, 10, accent)
          rect(794, 89, 12, 10, '#75ffbd')
        }
        break
      }
      case 'fiber':
      case 'switch':
        for (let row = 0; row < 2; row++) for (let i = 0; i < 24; i++) {
          const x = 50 + 35 * i + 10 * Math.floor(i / 6), y = h / 2 + (row - 1) * 25 - 2
          rect(x, y, 33, 25, kind === 'fiber' ? '#009caa' : '#394550')
          rect(x + 3, y + 3, 26, 17, dark)
          for (let k = 0; k < 6; k++) rect(x + 6 + k * 4, y + 4, 2, 6, '#d8b36d')
          if ((i + row + index) % 3) rect(x + 3, y + 19, 8, 4, '#84ff93')
          if (!row && h > 100) text(String(i + 1), x + 2, y - 7, 13, dark)
        }
        if (h > 100) text(tag, 48, h - 14, 14, kind === 'fiber' ? 'white' : dark)
        break
      case 'console':
      case 'meter': {
        const large = kind === 'console'
        const w = large ? 850 : 428, x = 500 - w / 2, y = h * .18
        rect(42, 20, 916, h - 48, grille)
        rect(x - 24, y - 28, w + 48, h * .61 + 56, '#050b10')
        rect(x, y, w, h * .61, '#123753')
        text(large ? 'SYSTEM CONSOLE' : tag, x + 24, y + 47, 28, 'white')
        for (let i = 0; i < 7; i++) {
          rect(x + 26, y + 68 + i * h * .057, w - 50, h * .032, '#265374')
          rect(x + 26, y + 68 + i * h * .057, (w - 50) * (.24 + (i * 7 % 5) * .14), h * .032, i % 2 ? '#489bdb' : accent)
        }
        break
      }
      case 'pump':
        if (model.id === 'pdu') {
          for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) {
            const x = 74 + i * 71, y = 56 + j * 208
            plate(x, y, 68, 188, true)
            rect(x + 8, y + 45, 52, 91, dark)
            rect(x + 9, y + 54, 50, 33, accent)
            text(String(i + 1), x + 16, y + 158, 18, dark)
          }
        } else rect(46, 42, 908, h - 90, grille)
        text(tag, 56, 32, 21, dark)
        break
      default:
        rect(44, 16, 912, h - 36, grille)
        if (kind === 'gpu' || kind === 'battery') {
          rect(46, h * .4, 908, h * .2, dark)
          rect(58, h * .45, 202, h * .1, accent)
          text(tag, 396, h * .53, 24)
          for (let i = 0; i < 5; i++) rect(730 + 22 * i, h * .47, 12, 12, '#80ffab')
        }
    }
  }
  let index = 0
  for (const [kind, count, units] of model.banks) {
    for (let i = 0; i < count; i++) {
      panel(kind, units * 70, index++)
      ctx.translate(0, units * 70)
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
