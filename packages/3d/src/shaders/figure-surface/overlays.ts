import { bayerThreshold, type ShaderContext, type ShaderInput, type ShaderSource } from '@automataframework/core/render'
import {
  Discard,
  Fn,
  float,
  fwidth,
  instanceIndex,
  int,
  mix,
  screenCoordinate,
  smoothstep,
  varying,
  vec4,
  vertexIndex,
} from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { recordAt, type Row, type Scalar, type Triple } from '../shared/records.ts'
import { indexedSplat } from '../shared/splat-rows.ts'

type Layers = { splat: boolean; atlas: boolean; paint: number[]; wear: number[]; covered: boolean }
const active = Symbol('figure surface')
type Context = ShaderContext & { [active]?: { surface: Row; layers: Layers } }
const image = (context: ShaderContext, name: string) => context.input(name) as TextureNode

/** Compose in slot order in the surface's colour space, before light or grade. */
export function layerOverlays(context: ShaderContext, base: Triple, rough?: Scalar, metal?: Scalar) {
  const state = (context as Context)[active]
  if (!state?.layers.paint.length) return { base, rough, metal }
  const { surface, layers } = state
  const rows = recordAt(image(context, 'overlayRows'))
  let pigment = base
  let finish = rough ?? float(0.52)
  for (const slot of layers.paint) {
    const index = int(surface.z.round())
      .add(slot * 256)
      .mul(2)
    const row = rows(index)
    const strength = rows(index.add(1)).x
    const texel = layers.atlas ? image(context, 'overlay' + slot).sample(surface.xy) : undefined
    const weight = texel ? texel.a.mul(strength) : strength
    if (metal) {
      const value = rows(index.add(1)).y
      metal = mix(metal, value.lessThan(0).select(metal, value), weight)
    }
    const colour = texel ? texel.rgb : pigment
    pigment = mix(pigment, colour.mul(row.rgb), weight)
    finish = mix(finish, row.w.lessThan(0).select(finish, row.w), weight)
  }
  return { base: pigment, rough: finish, metal }
}

function torn(context: ShaderContext, layers: Layers, surface: Row, mask: Row) {
  const blocker = mask.z.round()
  let opacity = blocker.equal(0).select(float(1), float(0))
  for (const layer of layers.wear) {
    const value = image(context, 'tear' + layer).sample(mask.xy).r
    const threshold = context.input('threshold' + layer) as Scalar
    const width = layers.splat ? float(1 / 255) : fwidth(value).max(1 / 255)
    const amount = smoothstep(threshold, threshold.add(width.min(threshold.oneMinus().max(1 / 255))), value)
    opacity = blocker
      .equal(layer)
      .select(amount, surface.w.round().equal(layer).and(blocker.equal(0)).select(amount.oneMinus(), opacity))
  }
  return opacity
}

export function withSurface(source: ShaderSource, layers: Layers): ShaderSource {
  if (!layers.paint.length && !layers.wear.length && !layers.covered) return source
  const key = JSON.stringify(layers)
  const extra: ShaderInput[] = [{ name: 'surfacePoints', type: 'texture' }]
  if (layers.paint.length) extra.push({ name: 'overlayRows', type: 'texture' })
  if (layers.atlas) for (const slot of layers.paint) extra.push({ name: 'overlay' + slot, type: 'texture' })
  for (const layer of layers.wear)
    extra.push({ name: 'tear' + layer, type: 'texture' }, { name: 'threshold' + layer, type: 'f32' })
  const shader: ShaderSource = {
    ...source,
    name: source.name + ' surface ' + key,
    get inputs() {
      return [...source.inputs, ...extra]
    },
    build(context) {
      const point = layers.splat ? (indexedSplat(context)?.order ?? instanceIndex) : vertexIndex
      const index = int(point).mul(2)
      const rows = recordAt(image(context, 'surfacePoints'))
      const surface = varying(rows(index))
      Object.assign(context, { [active]: { surface, layers } })
      const result = source.build(context)
      if (!layers.wear.length && !layers.covered) return result
      const mask = varying(rows(index.add(1)))
      return {
        ...result,
        colour: Fn(() => {
          const opacity = torn(context, layers, surface, mask)
          const colour = result.colour as Row
          if (context.choice.features.includes('SORTED')) {
            Discard(opacity.lessThan(1 / 255))
            return colour.mul(opacity)
          }
          const threshold = bayerThreshold(screenCoordinate.xy)
          // The lining takes exactly the pixels dropped by the garment, including at a tie.
          Discard(
            mask.z.round().equal(0).select(opacity.lessThanEqual(threshold), opacity.oneMinus().greaterThan(threshold)),
          )
          return vec4(colour)
        })(),
      }
    },
  }
  return shader
}
