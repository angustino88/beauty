import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import type { Group } from 'three'
import { buildCabinet, disposeCabinet } from './buildCabinet'
import type { Cabinet } from './catalog'

export async function exportGroup(group: Group): Promise<File> {
  try {
    const buffer = await new GLTFExporter().parseAsync(group, { binary: true })
    if (!(buffer instanceof ArrayBuffer)) throw new Error('Expected a binary GLB.')
    return new File([buffer], group.name + '.glb', { type: 'model/gltf-binary' })
  } finally {
    disposeCabinet(group)
  }
}

export function exportCabinet(model: Cabinet) {
  return exportGroup(buildCabinet(model, true))
}
