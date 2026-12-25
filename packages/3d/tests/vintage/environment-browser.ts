import { atmospherePresets3D as air } from '../../src/scene.ts'
import { vintageCorePipeline3D } from '../../src/vintage/look/pipeline.ts'
import { meshSurface3D, openBackend3D } from '@automataframework/3d/gpu'
import { type PointLight3D } from '../../src/vintage.ts'
import { slab3D } from './hall.ts'

async function environment() {
  const canvas = document.createElement('canvas')
  const backend = await openBackend3D(canvas)
  const errors: string[] = []
  const native = backend.native()
  if (native.kind === 'webgpu')
    native.device.addEventListener('uncapturederror', (event) => errors.push(event.error.message))
  const lights: PointLight3D[] = []
  const door = { min3D: { x: -0.1, y: 0, z: 0 }, max3D: { x: 0.1, y: 3, z: 4 } }
  let closed = false,
    time = 0
  const floor = slab3D(-8, -0.1, -5, 11, 0.1, 10, 'concrete', 1)
  const paving = slab3D(3, -0.1, -5, 5, 0.1, 10, 'asphalt', 3)
  const partition = { ...slab3D(-0.1, 0, -4, 0.2, 3, 4, 'brick', 2), lightmapRegion: 'room' }
  function create(right: number) {
    return vintageCorePipeline3D({
      atmosphere: air['vintage-rain']!,
      pointLights: lights,
      doors: () => (closed ? [door] : []),
      time: () => time,
      sectors: [
        {
          use: 'roofed',
          loop2D: [
            [-20, -20],
            [right, -20],
            [right, 20],
            [-20, 20],
          ],
          ceiling: 10,
        },
      ],
      sun: { sunKey: 'cloud', direction3D: { x: 0, y: 1, z: 0 }, strength: 0, colour: [1, 1, 1] },
    })
  }
  let look = create(3)
  look.open(backend, { meshes: [floor, paving, partition] }, 1)
  look.resize(640, 360)
  const projection = new Float32Array([1 / 8, 0, 0, 0, 0, 0.08, -0.08, 0, 0, -1 / 4.5, 0, 0, 0, 0, 0.55, 1])
  const solid = { background: [0, 0, 0, 1], draws: [], program: meshSurface3D(backend).program }
  async function draw() {
    look.draw(
      { projection, solid, faded: [] },
      { position3D: { x: 0, y: 4, z: 2 }, target3D: { x: 0, y: 0, z: 0 } },
      { postSolid() {}, beforePresent() {} },
    )
    const image = canvas.toDataURL()
    const { colour, owner } = await look.targets().read()
    function sample(z: number) {
      const index = 640 * (180 + 40 * z) + 360
      if (owner[index] !== 1) throw Error('Expected floor')
      return colour[index * 4]!
    }
    return { wall: sample(-2), gate: sample(2), image, colour }
  }
  const dark = await draw()
  for (const z of [-2, 2])
    lights.push({ position3D: { x: -1, y: 1, z }, radius: 4, strength: 1, colour: [1, 0.4, 0.1] })
  const open = await draw()
  const initialBytes = backend.gpuBytes()
  closed = true
  const shut = await draw()
  const growth = backend.gpuBytes() - initialBytes
  time = 0.3
  const later = await draw()
  let indoor = 0,
    outdoor = 0
  for (let i = 0; i < 640 * 360; i++)
    if (shut.colour[i * 4] !== later.colour[i * 4]) {
      if (i % 640 < 430) indoor++
      if (i % 640 > 450) outdoor++
    }
  look.close()
  const released = backend.gpuBytes()
  // Extend the roof over the same floor without changing light, camera or weather.
  look = create(20)
  look.open(backend, { meshes: [floor, paving, partition] }, 1)
  look.resize(640, 360)
  const dry = await draw()
  let reflections = 0,
    dryChanges = 0,
    darkened = 0
  for (let index = 0; index < 640 * 360; index++) {
    const blue = index * 4 + 2
    if (index % 640 < 430 && later.colour[blue] !== dry.colour[blue]) dryChanges++
    if (index % 640 < 460 || later.colour[blue] !== shut.colour[blue]) continue
    const difference = later.colour[blue]! - dry.colour[blue]!
    if (difference > 5) reflections++
    if (difference < -3) darkened++
  }
  look.close()
  if (native.kind === 'webgl2' && native.gl.getError()) errors.push('WebGL error')
  backend.release()
  return {
    backend: native.kind,
    errors,
    released,
    growth,
    reflections,
    dryChanges,
    darkened,
    indoor,
    outdoor,
    wall: open.wall - dark.wall,
    gate: open.gate - dark.gate,
    closed: shut.gate - dark.gate,
    open: open.image,
    shut: shut.image,
  }
}
Object.assign(window, { environment })
export type Environment = typeof environment

// A sky-only frame isolates display modulation from geometry and texture detail.
export async function skyScreen(width: number, height: number) {
  const canvas = document.createElement('canvas')
  const backend = await openBackend3D(canvas)
  const copy = document.createElement('canvas')
  copy.width = width
  copy.height = height
  const context = copy.getContext('2d')!
  function render(hybridScreen: boolean) {
    const look = vintageCorePipeline3D({ hybridScreen, bloom: false })
    look.open(backend, { meshes: [] }, 1)
    look.resize(width, height)
    const projection = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
    const solid = { background: [0, 0, 0, 1], draws: [], program: meshSurface3D(backend).program }
    look.draw(
      { projection, solid, faded: [] },
      { position3D: { x: 0, y: 0, z: 1 }, target3D: { x: 0, y: 0, z: 0 } },
      { postSolid() {}, beforePresent() {} },
    )
    context.drawImage(canvas, 0, 0)
    look.close()
    return context.getImageData(0, 0, width, height).data
  }
  const plain = render(false)
  const hybrid = render(true)
  const kind = backend.native().kind
  backend.release()
  // Compare local averages over whole three-pixel periods along the top border.
  let tint = 0,
    change = 0,
    drift = 0
  for (let x = 0; x + 24 <= width; x += 24) {
    const sums = [0, 0, 0]
    for (let y = 0; y < 12; y++)
      for (let column = x; column < x + 24; column++)
        for (let channel = 0; channel < 3; channel++) {
          const index = (y * width + column) * 4 + channel
          const difference = hybrid[index]! - plain[index]!
          change += Math.abs(difference)
          sums[channel]! += difference
        }
    tint = Math.max(tint, Math.abs(sums[1]! - (sums[0]! + sums[2]!) / 2) / 288)
    drift = Math.max(drift, ...sums.map((value) => Math.abs(value) / 288))
  }
  return { kind, tint, drift, change: change / (width * 36) }
}
Object.assign(window, { skyScreen })
