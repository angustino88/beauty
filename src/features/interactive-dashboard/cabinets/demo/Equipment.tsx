import { useRef, useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import type { Group } from 'three'
import { buildCabinet, disposeCabinet } from '../buildCabinet'
import { buildRack } from '../buildRack'
import type { Mount } from '../rack'
import type { Cabinet } from '../catalog'

// Concurrent room instances share geometry and maps. Only mounted racks own a
// reference, so an aborted render cannot retain a texture or evict another rack.
const cache = new Map<string, { group: Group, users: number }>()

export function Equipment({ model, high = false, layout }: { model: Cabinet, high?: boolean, layout?: Mount[] }) {
  const ref = useRef<Group>(null)
  const invalidate = useThree(state => state.invalidate)
  useLayoutEffect(() => {
    const host = ref.current!

    const key = model.id + (high ? '-hd' : '') + (layout ? JSON.stringify(layout) : '')
    const entry = cache.get(key) ?? { group: layout ? buildRack(model, layout, high) : buildCabinet(model, high), users: 0 }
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
  }, [model, high, layout, invalidate])
  return <group ref={ref} dispose={null} />
}
