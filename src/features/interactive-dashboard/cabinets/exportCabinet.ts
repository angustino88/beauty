import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { buildCabinet, disposeCabinet } from './buildCabinet'
import type { Cabinet } from './catalog'

export async function exportCabinet(model: Cabinet): Promise<File> {
  const group = buildCabinet(model, true)
  try {
    const buffer = await new GLTFExporter().parseAsync(group, { binary: true })
    if (!(buffer instanceof ArrayBuffer)) throw new Error('Expected a binary GLB.')
    return new File([buffer], model.name + '.glb', { type: 'model/gltf-binary' })
  } finally {
    disposeCabinet(group)
  }
}
