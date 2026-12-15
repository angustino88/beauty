import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { memo, useLayoutEffect } from 'react'

import type { RackBoxProps } from '../../types'
import { useDragRack } from '../../hooks/useDragRack'
import { heightOf } from '../../models/catalog'
import { Equipment } from './Equipment'

function RackBoxComponent({
  rack, slots, isEditMode, isDeleteMode, onMove, onDragStateChange,
  onNearestSlotChange, model, selected, onSelect, labelLayer,
}: RackBoxProps) {
  const { outerGroupRef, isDragging, handlePointerDown } = useDragRack({
    rack, slots, isEditMode, isDeleteMode, pendingPosition: null,
    onDragStateChange, onNearestSlotChange, onDropped: pos => onMove(rack.id, pos),
  })
  const h = 'banks' in model ? heightOf(model) : 2.66
  const point = new Vector3()
  const invalidate = useThree(s => s.invalidate)
  useLayoutEffect(() => invalidate())
  useFrame(({camera,size}) => {
    const node = labelLayer.current?.querySelector<HTMLElement>(`[data-rack-id="${rack.id}"]`)
    if (!node) return
    point.copy(outerGroupRef.current.position)
    point.setY(point.y + h - 1.4 + .55)
    point.project(camera)
    node.style.visibility = isDragging ? 'hidden' : 'visible'
    node.style.transform = `translate(${(point.x+1)*size.width/2}px,${(1-point.y)*size.height/2}px) translate(-50%,-50%)`
  })
  const color = selected ? '#245bfe' : '#172f51'
  return (
    <group ref={outerGroupRef} position={rack.position ?? [0,0,0]}>
      <group position={[0,-1.4,0]}>
        <Equipment model={model} />
        <mesh position={[0,h/2,0]} onPointerDown={isEditMode ? handlePointerDown : undefined}
          onClick={event => {
            if (isEditMode || event.delta > 4) return
            event.stopPropagation()
            onSelect(rack.id)
          }}>
          <boxGeometry args={['banks' in model ? 1.05 : 1.96, h, 'banks' in model ? model.depth : 1.61]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        <mesh position={[0,.014,0]} rotation={[-Math.PI/2,0,0]}>
          <planeGeometry args={['banks' in model ? 1.38 : 2.17,1.88]} />
          <meshBasicMaterial color={color} transparent opacity={selected ? .88 : .17} />
        </mesh>
      </group>
    </group>
  )
}

export const RackBox = memo(RackBoxComponent)
