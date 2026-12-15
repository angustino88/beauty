import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { memo, useLayoutEffect } from 'react'

import { heightOf, widthOf, type Cabinet } from '../catalog'
import type { Mount } from '../rack'
import type { RackData } from './fixtures'
import { Equipment } from './Equipment'

function RackBoxComponent({ rack, model, layout, selected, onSelect, labelLayer }: {
  rack: RackData, model: Cabinet, layout?: Mount[], selected: boolean, onSelect: (id: number) => void,
  labelLayer: React.RefObject<HTMLDivElement | null>
}) {
  const h = heightOf(model)
  const point = new Vector3()
  const invalidate = useThree(s => s.invalidate)
  useLayoutEffect(() => invalidate())
  useFrame(({camera,size}) => {
    const node = labelLayer.current?.querySelector<HTMLElement>(`[data-rack-id="${rack.id}"]`)
    if (!node) return
    point.fromArray(rack.position)
    point.setY(point.y + h - 1.4 + .55)
    point.project(camera)
    node.style.visibility = 'visible'
    node.style.transform = `translate(${(point.x+1)*size.width/2}px,${(1-point.y)*size.height/2}px) translate(-50%,-50%)`
  })
  const color = selected ? '#245bfe' : '#172f51'
  return (
    <group position={rack.position}>
      <group position={[0,-1.4,0]}>
        <Equipment model={model} layout={layout} />
        <mesh position={[0,h/2,0]}
          onClick={event => {
            if (event.delta > 4) return
            event.stopPropagation()
            onSelect(rack.id)
          }}>
          <boxGeometry args={[widthOf(model) + .02, h, model.depth]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        <mesh position={[0,.014,0]} rotation={[-Math.PI/2,0,0]}>
          <planeGeometry args={[widthOf(model) + .3,1.88]} />
          <meshBasicMaterial color={color} transparent opacity={selected ? .88 : .17} />
        </mesh>
      </group>
    </group>
  )
}

export const RackBox = memo(RackBoxComponent)
