import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { SlotAnchor } from '../../types'

export function SlotGridOverlay({ slots, nearest, editing, labelLayer }: {
  slots: SlotAnchor[], nearest: string | null, editing: boolean,
  labelLayer: React.RefObject<HTMLDivElement | null>
}) {
  const point = new Vector3()
  useFrame(({ camera, size }) => {
    if (!editing) return
    for (const slot of slots) {
      const node = labelLayer.current?.querySelector<HTMLElement>(`[data-slot-id="${slot.id}"]`)
      if (!node) continue
      point.fromArray(slot.position).setY(-1.36).project(camera)
      node.style.visibility = 'visible'
      node.style.transform = `translate(${(point.x+1)*size.width/2}px,${(1-point.y)*size.height/2}px) translate(-50%,-50%)`
    }
  })
  return slots.map(slot => {
    if (slot.occupiedRackId !== null && !editing) return null
    const target = slot.slotCode === nearest
    const available = !slot.blocked && slot.occupiedRackId === null
    const color = target ? '#ffae24' : available ? '#268afe' : '#677189'
    return (
      <mesh key={slot.id} position={[slot.position[0], -1.39, slot.position[2]]} rotation={[-Math.PI / 2,0,0]}>
        <planeGeometry args={[1.45,1.76]}/>
        <meshBasicMaterial color={color} transparent opacity={target ? .7 : editing ? .28 : .09} />
      </mesh>
    )
  })
}
