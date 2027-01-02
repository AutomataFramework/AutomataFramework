import type { LightBaker } from './contract.ts'
import { bakeAtlases, layout } from './gather.ts'
import { createHash } from 'node:crypto'
import { reflectionRecord, type ProbeInput } from '../light/probes/record.ts'
import { cornerStream } from '../light/corners/stream.ts'
import { paintStream } from '../light/paint/stream.ts'
import { readBuiltScene, type Scene3D } from '@automataframework/3d/scene'
import { clamp, type Vector3D } from '@automataframework/core'
import { contains2D } from '../plan/polygon-geometry.ts'
import { floorAt, ceilingAt } from '../plan-compile/compile.ts'
import type { buildWorld } from './world.ts'
import { filters } from '../light/tint/tint.ts'
import { bakeOcclusion } from '../light/occlusion.ts'
import type { Window3D } from '../light/portals/portals.ts'
import { bakeSky } from '../light/sky.ts'
import { settings, traceProbe, type LightOptions } from '../light/trace.ts'

const lightBakeMagic = 0x4c495445 // LITE

type World = ReturnType<typeof buildWorld>
type Geometry = ProbeInput & {
  world: World
  shell: Uint8Array
  anatomy?: Uint8Array
  portals?: readonly Window3D[] | undefined
  assets?: readonly Float32Array[]
}
/** Collects world geometry and assets for baking light. */
export type LightInput = Geometry & Pick<Scene3D, 'paintedLight'>
/**
 * Computes a digest of lighting inputs and bake settings.
 * @param input - Geometry, assets, and optional painted light strokes to digest.
 * @param options - Lighting bake configuration.
 * @param baker - Optional implementation and cache identity.
 */
export function lightHash(input: LightInput, options: LightOptions = {}, baker?: LightBaker) {
  const { world, shell, anatomy, assets = [], paintedLight } = input
  const digest = createHash('sha256')
    .update(world.revision)
    .update(shell)
    .update(anatomy ?? new Uint8Array())
    .update(JSON.stringify(settings.parse(options)))
  if (world.bake?.tintedShadows === true) digest.update(JSON.stringify(filters(input.materials)))
  for (const positions of assets) digest.update(positions)
  if (input.portals?.length) digest.update(JSON.stringify(input.portals))
  if (paintedLight?.length) digest.update(JSON.stringify(paintedLight))
  if (input.reflectionProbes?.length) digest.update(JSON.stringify([input.reflectionProbes, input.materials]))
  if (baker && baker.name !== 'typescript') {
    digest.update(JSON.stringify([baker.name, baker.version, baker.settings]))
    if (input.materials) digest.update(JSON.stringify(input.materials))
  }
  return new Uint8Array(digest.digest())
}

function coordinates(values: number[], step: number) {
  const low = Math.min(...values),
    high = Math.max(...values)
  const count = Math.max(1, Math.ceil((high - low) / step))
  if (count > 100000) throw Error('Increase the probe spacing.')
  return Array.from({ length: count }, (_, index) => low + (high - low - step * (count - 1)) / 2 + index * step)
}

function grid(world: World, spacing: number) {
  const positions: Vector3D[] = []
  for (const sector of world.sectors) {
    const start = positions.length
    const openings = world.portals.filter((portal) => portal.from === sector.id || portal.to === sector.id)
    function column(x: number, z: number, step: number) {
      const floor = floorAt(sector, [x, z]),
        ceiling = ceilingAt(sector, [x, z])
      for (const y of coordinates([floor, ceiling], step)) {
        if (positions.length >= 1000000) throw Error('Increase the probe spacing.')
        positions.push({ x, y, z })
      }
    }
    const horizontal = sector.loop2D.map(([x]) => x)
    const depth = sector.loop2D.map(([, z]) => z)
    for (const step of [spacing, spacing / 2]) {
      const xs = coordinates(horizontal, step)
      const zs = coordinates(depth, step)
      if (xs.length * zs.length > 1000000) throw Error('Increase the probe spacing.')
      for (const x of xs)
        for (const z of zs) {
          const near = openings.some(({ a2D: [a, b], b2D: [c, d] }) => {
            const dx = c - a,
              dz = d - b
            const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz))
            return (x - a - t * dx) ** 2 + (z - b - t * dz) ** 2 <= spacing ** 2
          })
          const dense = step < spacing
          if (near === dense && contains2D(sector, [x, z])) column(x, z, step)
        }
    }
    if (start === positions.length) {
      const triangle = sector.triangles[0]!
      const mean = (axis: number) => triangle.reduce((sum, vertex) => sum + vertex.point2D[axis]!, 0) / 3
      column(mean(0), mean(1), spacing)
    }
  }
  return positions
}

export function prepareBake(input: LightInput, options: LightOptions = {}) {
  const config = settings.parse(options)
  const scene = readBuiltScene(input.shell, input.anatomy ? { anatomy: input.anatomy } : {})
  return { input, config, scene, positions: grid(input.world, config.spacing), regions: layout(scene.meshes) }
}
export function traceLight({ input, config: options, scene, positions, regions }: ReturnType<typeof prepareBake>) {
  const tint = input.world.bake?.tintedShadows === true ? filters(input.materials) : undefined
  const { fixed, cast, transmit, rays } = bakeOcclusion(scene, input.assets, input.anatomy, tint)
  const config = { ...options, transmit, portals: input.portals }
  const { sky, bentNormals } = bakeSky(scene, cast, input.portals)
  const paint = paintStream(scene, input.world, input.paintedLight, sky.length)
  const corners = input.world.bake?.cornerOcclusion ? cornerStream(scene, cast, sky.length) : undefined
  const keys = config.sunKeys.map((key) => new TextEncoder().encode(key.name))
  const header = 52 + keys.reduce((sum, key) => sum + 1 + key.length, 0)
  const probeBytes = positions.length * (12 + 108 * keys.length)
  const bytes = new Uint8Array(header + probeBytes + sky.length * 3 + (paint?.length ?? 0) + (corners?.length ?? 0))
  bytes.set(lightHash(input, config))
  const view = new DataView(bytes.buffer)
  view.setUint32(32, lightBakeMagic)
  view.setUint32(36, (corners ? 4 : 2) + Number(!!paint), true)
  view.setUint32(40, sky.length, true)
  view.setUint32(44, positions.length, true)
  view.setUint32(48, keys.length, true)
  let offset = 52
  for (const key of keys) {
    bytes[offset++] = key.length
    bytes.set(key, offset)
    offset += key.length
  }
  function write(value: number) {
    view.setFloat32(offset, value, true)
    offset += 4
  }
  for (const { x, y, z } of positions) {
    write(x)
    write(y)
    write(z)
  }
  const indirect = Buffer.alloc(positions.length * keys.length * 108)
  let cursor = 0
  const sun = new Float64Array(27)
  for (const [index, point] of positions.entries())
    for (const key of config.sunKeys) {
      const coefficients = traceProbe(cast, point, config, key, index, undefined, sun)
      // Sparse preview probes need enough directions to light a whole prop consistently.
      const diffuse =
        config.samples <= 4 && config.spacing >= 8
          ? traceProbe(cast, point, { ...config, samples: 64 }, key, index, undefined, sun)
          : coefficients
      for (const [slot, value] of coefficients.entries()) {
        write(value)
        indirect.writeFloatLE(diffuse[slot]! - sun[slot]!, cursor)
        cursor += 4
      }
    }
  bytes.set(sky, offset)
  bytes.set(new Uint8Array(bentNormals.buffer), offset + sky.length)
  if (paint) bytes.set(paint, offset + sky.length * 3)
  if (corners) bytes.set(corners, offset + sky.length * 3 + (paint?.length ?? 0))
  const atlases = bakeAtlases(regions, cast, config)
  const cubes = reflectionRecord(input, fixed, cast, config)
  return { fields: Buffer.concat([bytes, indirect, cubes]), atlases, rays: rays() }
}
