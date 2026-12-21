import { meshSurface3D, openBackend3D } from '@automataframework/3d'
import { vintageCorePipeline3D, type PointLight3D } from '../src/index.ts'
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
  const floor = slab3D(-8, -0.1, -5, 16, 0.1, 10, 'concrete', 1)
  const partition = { ...slab3D(-0.1, 0, -4, 0.2, 3, 4, 'brick', 2), lightmapRegion: 'room' }
  const look = vintageCorePipeline3D({
    atmosphere: 'rain',
    pointLights: lights,
    doors: () => (closed ? [door] : []),
    time: () => time,
    sectors: [
      {
        use: 'roofed',
        loop2D: [
          [-20, -20],
          [3, -20],
          [3, 20],
          [-20, 20],
        ],
        ceiling: 10,
      },
    ],
    sun: { sunKey: 'cloud', direction3D: { x: 0, y: 1, z: 0 }, strength: 0, colour: [1, 1, 1] },
  })
  look.open(backend, { meshes: [floor, partition] }, 1)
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
  closed = true
  const shut = await draw()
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
  if (native.kind === 'webgl2' && native.gl.getError()) errors.push('WebGL error')
  backend.release()
  return {
    backend: native.kind,
    errors,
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
