import { useEffect, useMemo } from 'react'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { computeFloorDimensions } from '../../utils/slotGrid'

export function RoomFloor({ rows, cols }: { rows: number, cols: number }) {
  const { floorWidth: w, floorDepth: d } = computeFloorDimensions(rows, cols)
  const tile = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#a1b2c5'
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(2, 2, 253, 253)
    ctx.fillStyle = '#d4dfeb'
    ctx.fillRect(4, 4, 251, 251)
    for (const x of [12, 244]) for (const y of [12, 244]) {
      ctx.fillStyle = '#a3b1c5'
      ctx.fillRect(x, y, 3, 3)
    }
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.wrapS = map.wrapT = RepeatWrapping
    map.repeat.set(Math.round(w), Math.round(d))
    map.anisotropy = 4
    return map
  }, [w,d])
  useEffect(() => () => tile.dispose(), [tile])
  return (
    <group position={[0,-1.4,.5]}>
      <mesh rotation={[-Math.PI/2,0,0]} receiveShadow>
        <planeGeometry args={[w, d]}/>
        <meshStandardMaterial map={tile} color="#c7d2e1" />
      </mesh>
      <mesh position={[0,-.14,0]}>
        <boxGeometry args={[w,.276,d]}/>
        <meshStandardMaterial color="#8595ad"/>
      </mesh>
      <mesh position={[0,-.31,0]}>
        <boxGeometry args={[w-.18,.08,d-.18]}/>
        <meshStandardMaterial color="#465976"/>
      </mesh>
      {[-1,1].map(s => <group key={s}>
        <mesh position={[s*w/2,.04,0]}>
          <boxGeometry args={[.085,.12,d]}/>
          <meshStandardMaterial color="#b0bfd2"/>
        </mesh>
        <mesh position={[0,.04,s*d/2]}>
          <boxGeometry args={[w,.12,.085]}/>
          <meshStandardMaterial color="#b0bfd2"/>
        </mesh>
      </group>)}
    </group>
  )
}
