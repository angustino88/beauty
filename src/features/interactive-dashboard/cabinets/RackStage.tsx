import { ContactShadows, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { Group, MathUtils } from 'three'
import { disposeCabinet } from './buildCabinet'
import { buildRack, buildTray, placeTray, floorY, pitch, swing, travel } from './buildRack'
import { heightOf, type Cabinet } from './catalog'
import type { Mount } from './rack'

interface StageProps {
  rack: Cabinet
  layout: Mount[]
  unit: number
  units: number
  open: boolean
  extended: boolean
  toggleDoor: () => void
  select: (unit: number) => void
  settled: () => void
}

function Assembly({ rack, layout, unit, units, open, extended, toggleDoor, select, settled }: StageProps) {
  const host = useRef<Group>(null)
  const invalidate = useThree(s => s.invalidate)
  const position = useRef({ angle: 0, slide: 0 })
  useLayoutEffect(() => {
    const parent = host.current!
    const group = buildRack(rack, layout, true)
    parent.add(group)
    return () => {
      parent.remove(group)
      disposeCabinet(group)
    }
  }, [rack, layout])

  useLayoutEffect(() => {
    const parent = host.current!
    const group = parent.children[0]
    const tray = group.getObjectByName('Tray_U' + unit)
    const spare = tray ? undefined : buildTray(rack)
    if (spare) {
      placeTray(spare,rack,unit)
      spare.userData.preview = true
      group.add(spare)
    }
    const door = group.getObjectByName('Rack_door')!
    door.rotation.y = position.current.angle
    const active = tray ?? spare!
    active.position.z = rack.depth/2 - .084 + position.current.slide
    invalidate()
    return () => {
      if (spare) {
        group.remove(spare)
        disposeCabinet(spare)
      }
    }
  }, [rack,layout,unit,invalidate])

  useLayoutEffect(() => {
    invalidate()
  }, [open, extended, invalidate])

  useFrame((state, dt) => {
    const group = host.current!.children[0]
    const door = group.getObjectByName('Rack_door')!
    const tray = group.getObjectByName('Tray_U' + unit)!
    const { angle, slide } = position.current
    const step = Math.min(dt, .05)
    const nextAngle = open ? Math.max(swing, angle - step*4) : Math.min(0, angle + step*4)
    const nextSlide = extended ? Math.min(travel(rack), slide + step*2) : Math.max(0, slide - step*2)
    if (tray.userData.preview) tray.visible = open
    door.rotation.y = nextAngle
    tray.position.z = rack.depth/2 - .084 + nextSlide
    position.current = { angle: nextAngle, slide: nextSlide }
    if (angle !== nextAngle || slide !== nextSlide) {
      state.invalidate()
      if (nextAngle === (open ? swing : 0) && nextSlide === (extended ? travel(rack) : 0)) settled()
    }
  })

  return <group position={[0,-heightOf(rack)/2,0]}>
    <group ref={host} dispose={null} onClick={event => {
      if (event.delta > 4) return
      event.stopPropagation()
      let part = event.object
      while (part.parent && part.parent !== host.current?.children[0]) part = part.parent
      if (part.name === 'Rack_door') toggleDoor()
      else if (open && part.userData.unit) select(part.userData.unit)
    }}/>
    {open && !extended && <>
      <mesh position={[0, floorY(unit)+pitch*units/2,rack.depth/2+.026]}>
        <boxGeometry args={[.86,pitch*units,.006]}/>
        <meshBasicMaterial color="#439eff" transparent opacity={.28} depthWrite={false}/>
      </mesh>
      <mesh position={[0,heightOf(rack)/2,rack.depth/2-.12]} onClick={event => {
        if (event.delta > 4) return
        event.stopPropagation()
        const y = event.point.y + heightOf(rack)/2
        select(Math.floor((y-.14)/pitch)+1)
      }}>
        <planeGeometry args={[.86,heightOf(rack)-.28]}/>
        <meshBasicMaterial visible={false}/>
      </mesh>
    </>}
    <ContactShadows position={[0,-.01,0]} frames={2} scale={5} far={1.7} resolution={512} blur={2} opacity={.45}/>
  </group>
}

function StudioCamera({ rack, reset }: { rack: Cabinet, reset: number }) {
  const { get, size, invalidate } = useThree()
  useLayoutEffect(() => {
    const camera = get().camera
    camera.position.set(5,3.2,10)
    camera.zoom = Math.min(size.width / 3.15, size.height / (heightOf(rack)+1.04))
    camera.updateProjectionMatrix()
    invalidate()
  }, [get, rack, size, reset, invalidate])
  return <OrbitControls key={reset} target={[-.19,0,.28]} enablePan={false} maxPolarAngle={MathUtils.degToRad(92)}
    minZoom={40} maxZoom={950} enableDamping={false}/>
}

export function RackStage(props: StageProps & { reset: number }) {
  return <Canvas orthographic dpr={[1,2]} frameloop="demand" camera={{ near:.01, far:100, position:[5,3.2,10] }}
    fallback={<p>WebGL is unavailable. Use the rack elevation to select a unit.</p>}>
    <hemisphereLight args={['#f2f8ff','#b4c8e4',2]}/>
    <directionalLight color="#fffaff" position={[4,8,6]} intensity={2.3}/>
    <directionalLight color="#dcefff" position={[-4,4,-5]} intensity={2}/>
    <StudioCamera rack={props.rack} reset={props.reset}/>
    <Assembly {...props}/>
  </Canvas>
}
