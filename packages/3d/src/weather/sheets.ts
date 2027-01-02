import { programGeometry, setInputs, type RenderOwner } from '@automataframework/core/render'
import { clipTransform, type meshPool } from '../figure-draw/render/geometry.ts'
import type { BuiltMesh } from '../draw/list.ts'
import { dispose, own, type Lifetime } from '../geometry/lifetime.ts'
import type { WeatherLayers, Sectors } from '../look/weather/layers.ts'
import type { FrameView3D } from '../render-graph/types.ts'
import type { Surface, surfaceCache } from '../render-graph/surfaces/cache.ts'
import { lateState } from '../render-graph/late.ts'
import { precipitation } from '../shaders/surface/snow/particles.ts'
import { roofBounds } from './roofs.ts'
import { surfaceWeather } from './uniforms.ts'

const presets = {
  rain: { count: 3100, seed: 12851, features: ['RAIN'] },
  snow: { count: 2400, seed: 3119, features: [] },
  spindrift: { count: 1400, seed: 7741, features: ['SPINDRIFT'] },
}
type Kind = keyof typeof presets
export function seeds(kind: Kind) {
  const { count, seed } = presets[kind]
  let state = seed
  return Array.from({ length: count * 4 }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  })
}

export function weatherSheets(
  owner: RenderOwner,
  meshes: readonly BuiltMesh[],
  settings: { sectors?: Sectors; weatherLayers?: WeatherLayers },
  cache: ReturnType<typeof surfaceCache>,
  cards: ReturnType<typeof meshPool>,
) {
  const uniforms = surfaceWeather(owner)
  const geometry = new Map<Kind, ReturnType<typeof programGeometry>>()
  const lifetime: Lifetime = new Set()
  let roofs: Float32Array | undefined
  function shelter() {
    if (!roofs) {
      const bounds = roofBounds(meshes, settings.sectors)
      roofs = own(lifetime, new Float32Array([0, 0, 0, 0, 0, 2, bounds.length, 0, ...bounds.flat()]))
    }
    return cache.records(roofs)
  }
  function update(
    frame: FrameView3D,
    air: Parameters<typeof uniforms>[0],
    seconds?: number,
    grown?: number,
    still?: boolean,
  ) {
    const layers = settings.weatherLayers
    const { rain, wetness, snow, legacy } = uniforms(air, seconds, grown, still, layers)
    const fall = layers?.sheets !== false && !legacy
    const drift = snow > 0 && layers?.spindrift !== false && !!air?.wind.speed
    function emit(kind: Kind) {
      const { count, features } = presets[kind]
      let buffer = geometry.get(kind)
      if (!buffer) {
        buffer = programGeometry('splat', { centre: Array(count * 3).fill(0), tint: seeds(kind) })
        geometry.set(kind, buffer)
      }
      const program = owner.programs.program(precipitation, { features }, lateState)
      const mesh = cards.add(buffer, program.material)
      const { x, y, z } = frame.camera.position3D
      setInputs(mesh, {
        clip: clipTransform(frame.draws.projection, owner.renderer.coordinateSystem),
        eye: [x, y, z, 0],
        roofs: shelter(),
      })
    }
    const drops = fall && rain > 0
    if (lifetime.size && !drops && !snow && !wetness) dispose(lifetime)
    if (drops) emit('rain')
    if (fall && snow > 0) emit('snow')
    if (drift) emit('spindrift')
    return { snow: snow > 0, wet: wetness > 0, legacyRain: legacy && rain > 0 }
  }
  return {
    update,
    bindShelter(surface: Surface, snow: boolean) {
      if (!surface.source.features.includes('SHELTER')) return
      surface.features?.push('SHELTER')
      if (snow) surface.features?.push('SNOW')
      surface.inputs.roofs = shelter()
    },
    destroy() {
      for (const buffer of geometry.values()) buffer.dispose()
      dispose(lifetime)
    },
  }
}
