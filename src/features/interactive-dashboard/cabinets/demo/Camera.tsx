import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import type { OrbitControls as Controls } from 'three-stdlib'

export type View = 'Orbit' | 'Top' | 'Front' | 'Rear'

export function Camera({ view, width, depth, disabled, studio, reset }: {
  view: View, width: number, depth: number, disabled: boolean, studio: boolean, reset: number
}) {
  const { size, invalidate } = useThree()
  const ref = useRef<Controls>(null)
  useLayoutEffect(() => {
    const controls = ref.current
    if (!controls) return
    const camera = controls.object
    const top = view === 'Top'
    const angle = view === 'Orbit' ? (studio ? .47 : -.46) : view === 'Rear' ? Math.PI : 0
    const tilt = top ? Math.PI/2 - .001 : view === 'Orbit' ? (studio ? .22 : .56) : 0
    const span = width * Math.abs(Math.cos(angle)) + depth * Math.abs(Math.sin(angle))
    const rise = (depth * Math.abs(Math.cos(angle)) + width * Math.abs(Math.sin(angle))) * Math.sin(tilt) + 3.6 * Math.cos(tilt)
    const zoom = studio ? Math.min(size.width / 2.5, size.height / 3.96) :
      Math.min(size.width * .92 / span, size.height * .81 / rise)
    controls.target.set(0, 0, studio ? 0 : .5)
    const distance = Math.max(30, width + depth)
    camera.position.set(Math.sin(angle)*Math.cos(tilt), Math.sin(tilt), Math.cos(angle)*Math.cos(tilt))
      .multiplyScalar(distance).add(controls.target)
    controls.minZoom = zoom * .6
    controls.maxZoom = Math.max(zoom * 6, 600)
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    controls.update()
    invalidate()
  }, [depth, width, size.width, size.height, studio, view, reset, invalidate])
  return <OrbitControls makeDefault ref={ref} enabled={!disabled} maxPolarAngle={Math.PI/2} enableDamping={false} />
}
