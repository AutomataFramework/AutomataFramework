import { vintageCorePipeline3D } from '../../src/vintage/look/pipeline.ts'
import { meshSurface3D, openBackend3D } from '@automataframework/3d/gpu'
import { type PointLight3D, type ContactPool3D } from '../../src/vintage.ts'
import { slab3D } from './hall.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
async function measure() {
  WebGL2RenderingContext.prototype.getExtension = () => {
    throw Error('Unexpected extension')
  }
  const backend = await openBackend3D(document.createElement('canvas'))
  const native = backend.native()
  const errors: string[] = []
  if (native.kind === 'webgpu')
    native.device.addEventListener('uncapturederror', (event) => errors.push(event.error.message))
  const changes: number[] = []
  const account = backend.account
  backend.account = (bytes) => {
    changes.push(bytes)
    account(bytes)
  }
  const sun = { sunKey: 'day', direction3D: at(-2, 1, -1), strength: 1, colour: [1, 1, 1] as const }
  const pointLights: PointLight3D[] = [],
    contactPools: ContactPool3D[] = []
  const grey = { width: 1, height: 1, bytes: new Uint8Array([128, 128, 128, 255]) }
  const look = vintageCorePipeline3D({ sun, pointLights, contactPools, textures: { grey } })
  const meshes = [slab3D(-8, -0.1, -4.5, 16, 0.1, 9, 'grey', 1), slab3D(-0.2, 0, -0.2, 0.4, 1.5, 0.4, 'grey', 2)]
  look.open(backend, { meshes }, 1)
  const opened = backend.gpuBytes()
  look.resize(640, 360)
  const sized = backend.gpuBytes()
  look.resize(800, 360)
  const wide = backend.gpuBytes()
  look.resize(640, 360)
  const restored = backend.gpuBytes()
  // An overhead orthographic view gives exactly 40 pixels per metre in both axes.
  const projection = new Float32Array([1 / 8, 0, 0, 0, 0, 0, -0.2, 0, 0, -1 / 4.5, 0, 0, 0, 0, 0.5, 1])
  const solid = { background: [0, 0, 0, 1], draws: [], program: meshSurface3D(backend).program }
  async function draw() {
    look.draw(
      { projection, solid, faded: [] },
      { position3D: at(0, 8, 0), target3D: at(0, 0, 0) },
      { postSolid() {}, beforePresent() {} },
    )
    const { colour, owner } = await look.targets().read()
    function red(x: number, z: number) {
      const pixel = 640 * Math.round(180 + 40 * z) + Math.round(320 + 40 * x)
      if (owner[pixel] !== 1) throw Error('Expected floor')
      return colour[pixel * 4]!
    }
    return { red, colour }
  }
  function shadow({ red }: Awaited<ReturnType<typeof draw>>, sign: number) {
    const lit = red(0, 3.5)
    const section = Array.from({ length: 120 }, (_, i) => i).filter((i) => red(sign * 2, i / 40) < lit - 25)
    const tip = Array.from({ length: 100 }, (_, i) => 80 + i).filter((i) => red((sign * i) / 40, 1.5) < lit - 25)
    return {
      centre: (Math.min(...section) + Math.max(...section)) / 2,
      tip: Math.max(...tip),
      opposite: lit - red(-sign * 2, 1),
    }
  }
  const baseline = await draw()
  const east = shadow(baseline, 1)
  sun.direction3D = at(2, 1, -1)
  sun.sunKey = 'dusk'
  const west = shadow(await draw(), -1)
  sun.direction3D = at(-2, 1, -1)
  sun.sunKey = 'day'
  const lamp = (x: number, z: number): PointLight3D => ({
    position3D: at(x, 0.15, z),
    radius: 0.45,
    strength: 0.55,
    colour: [1, 0.4, 0.1],
  })
  const far = lamp(6, 0)
  pointLights.push(far)
  const alone = (await draw()).red(6, 0) - baseline.red(6, 0)
  for (const z of [-3, -2, 2, 3]) for (let x = -3.5; x <= 3.5; x++) pointLights.push(lamp(x, z))
  const contact = { position3D: at(-5, 0, 0), radius: 1, strength: 0.42 }
  contactPools.push(contact)
  const singlePool = await draw()
  contactPools.push({ ...contact, strength: 0.18 })
  const all = await draw()
  const gains = pointLights.map(({ position3D: { x, z } }) => all.red(x, z) - baseline.red(x, z))
  const profile = (sample: typeof all) =>
    Array.from({ length: 45 }, (_, i) => baseline.red(-5 + i / 40, 0) - sample.red(-5 + i / 40, 0))
  pointLights.fill(far)
  const overlap = (await draw()).red(6, 0)
  const used = backend.gpuBytes()
  look.resize(360, 640)
  const portrait = await draw()
  const { width, height } = look.targets()
  look.close()
  const closed = backend.gpuBytes()
  if (native.kind === 'webgl2' && native.gl.getError()) throw Error('WebGL error')
  backend.release()
  return {
    kind: native.kind,
    errors,
    east,
    west,
    alone,
    overlap,
    single: baseline.red(6, 0) + alone,
    gains,
    pool: profile(all),
    singlePool: profile(singlePool),
    opened,
    sized,
    wide,
    restored,
    used,
    closed,
    portrait: [width, height, portrait.colour.some((value) => value > 0)],
    changes,
    colour: all.colour.toBase64(),
  }
}
Object.assign(window, { measure })
export type Measure = typeof measure
