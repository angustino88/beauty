// This helper runs in Chromium through Vite. The production application does not import it.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { findModel } from '../src/features/interactive-dashboard/cabinets/catalog.ts'
import { exportCabinet } from '../src/features/interactive-dashboard/cabinets/exportCabinet.ts'
import { validateGlb } from '../src/features/interactive-dashboard/models/validateGlb.ts'

let renderer
function thumbnail(group, center, device, lab) {
  renderer ??= new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(lab ? 504 : 252, lab ? 288 : device ? 144 : 294)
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
  if (lab) {
    camera.position.set(3,lab.family==='Development boards' ? 10 : lab.family==='Laptops' ? 4.4 : 3.1,8)
    const bounds = new T.Box3().setFromObject(group).getSize(new T.Vector3())
    camera.zoom = Math.min(1.06/(bounds.x+.36*bounds.z),.628/(bounds.y+bounds.z*(lab.family==='Development boards' ? .96 : .42)))
    camera.updateProjectionMatrix()
  }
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

export async function inspectFile(file, thumbs, device = false, lab) {
  await validateGlb(file)
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), '')
  // Measure transformed bounds, since the faceplate is centered in local space.
  const box = new T.Box3().setFromObject(scene)
  const image = thumbs ? thumbnail(scene, box.getCenter(new T.Vector3()), device, lab) : undefined
  let size
  let meshes = 0
  const nodes = []
  const widths = []
  const images = new Set()
  scene.traverse(node => {
    nodes.push(node.name)
    if (!node.isMesh) return
    meshes++
    const map = node.material.map
    if (map) {
      size = [map.image.width, map.image.height]
      widths.push(map.image.width)
      images.add(map.image)
      map.dispose()
    }
    node.geometry.dispose()
    node.material.dispose()
  })
  // Repeated mounts share an ImageBitmap. Closing it resets both dimensions to zero.
  for (const bitmap of images) bitmap.close?.()
  return {
    name: file.name, bytes: file.size, image, size, meshes, nodes, widths, extras: scene.children[0].userData,
    min: box.min.toArray(), max: box.max.toArray(),
  }
}
