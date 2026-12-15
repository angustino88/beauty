import { useGLTF } from '@react-three/drei'
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import type { Group } from 'three'
import rackUrl from '../../../../assets/rack.glb?url'
import { buildCabinet, disposeCabinet } from '../../models/buildCabinet'
import { type Cabinet, type original } from '../../models/catalog'

function OriginalRack() {
  const { scene } = useGLTF(rackUrl)
  const copy = useMemo(() => scene.clone(), [scene])
  return <primitive object={copy} scale={.0014} position={[0, 1.33, -.315]} />
}

// Concurrent room instances share geometry and maps. Only mounted racks own a
// reference, so an aborted render cannot retain a texture or evict another rack.
const cache = new Map<string, { group: Group, users: number }>()

function CabinetMesh({ model, high }: { model: Cabinet, high: boolean }) {
  const ref = useRef<Group>(null)
  const invalidate = useThree(state => state.invalidate)
  useLayoutEffect(() => {
    const host = ref.current!

    const key = model.id + (high ? '-hd' : '')
    const entry = cache.get(key) ?? { group: buildCabinet(model, high), users: 0 }
    cache.set(key, entry)
    entry.users++
    const clone = entry.group.clone()
    host.add(clone)
    invalidate()
    return () => {
      host.remove(clone)
      if (--entry.users === 0) {
        cache.delete(key)
        disposeCabinet(entry.group)
      }
    }
  }, [model, high, invalidate])
  return <group ref={ref} dispose={null} />
}

export function Equipment({ model, high = false }: { model: Cabinet | typeof original, high?: boolean }) {
  return 'banks' in model
    ? <CabinetMesh key={model.id} model={model} high={high} />
    : <Suspense fallback={null}><OriginalRack /></Suspense>
}
