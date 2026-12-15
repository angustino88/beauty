// This helper runs in Chromium through Vite. The production application does not import it.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { findModel } from '../src/features/interactive-dashboard/cabinets/catalog.ts'
import { exportCabinet } from '../src/features/interactive-dashboard/cabinets/exportCabinet.ts'
import { validateGlb } from '../src/features/interactive-dashboard/models/validateGlb.ts'

let renderer
function thumbnail(group, center, device) {
  renderer ??= new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(252, device ? 144 : 294)
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1.45, 1.45, 1.69, -1.69, .01, 100)
  if (device) {
    camera.left = -.65
    camera.right = .65
    camera.top = .65 * 144/252
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
  }
  camera.position.set(device ? 2.3 : 3.2, 2.45, 8)
  camera.lookAt(0, 0, 0)
  const key = new T.DirectionalLight(0xfffaff, 2.3)
  key.position.set(4, 8, 6)
  const rim = new T.DirectionalLight(0xdcefff, 2)
  rim.position.set(-4, 4, -5)
  group.position.sub(center)
  scene.add(new T.HemisphereLight(0xf2f8ff, 0xb4c8e4, 2), key, rim, group)
  renderer.render(scene, camera)
  return renderer.domElement.toDataURL('image/webp', .94)
}

export async function verifyCabinet(id, thumbs) {
  const file = await exportCabinet(findModel(id))
  return inspectFile(file, thumbs)
}

export async function inspectFile(file, thumbs, device = false) {
  await validateGlb(file)
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), '')
  // Measure transformed bounds, since the faceplate is centered in local space.
  const box = new T.Box3().setFromObject(scene)
  const image = thumbs ? thumbnail(scene, box.getCenter(new T.Vector3()), device) : undefined
  let size
  let meshes = 0
  const nodes = []
  scene.traverse(node => {
    nodes.push(node.name)
    if (!node.isMesh) return
    meshes++
    const map = node.material.map
    if (map) {
      size = [map.image.width, map.image.height]
      map.image.close?.()
      map.dispose()
    }
    node.geometry.dispose()
    node.material.dispose()
  })
  return {
    name: file.name, bytes: file.size, image, size, meshes, nodes, extras: scene.children[0].userData,
    min: box.min.toArray(), max: box.max.toArray(),
  }
}
