import { dot, float, mix, normalize, smoothstep, vec2, vec3 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import type { Pair, Row, Scalar, Triple } from '../../shared/records.ts'
import { bandLimit, footprintOf, hashCell, noiseAt } from '../band-limit.ts'
import { bumpNormal } from '../bump.ts'

function height(point: Pair) {
  return noiseAt(point.mul(1.7))
    .mul(0.72)
    .add(noiseAt(point.mul(6.3)).mul(0.28))
}

export function snowCover(
  context: ShaderContext,
  point: Triple,
  normal: Triple,
  exposure: Scalar,
  view: Triple,
  sun: Triple,
) {
  const strength = context.globals('snowStrength') as Scalar
  const layers = context.globals('snowLayers') as Row
  const ground = vec2(point.x, point.z.negate())
  const pixel = footprintOf(ground).toVar()
  const depth = height(ground).toVar()
  const up = smoothstep(0.38, 0.93, normal.y).mul(exposure)
  const cover = smoothstep(0.8, 1.15, depth.mul(0.65).add(strength)).mul(up).toVar()
  const amount = cover.mul(layers.x)
  const bent = bumpNormal(height, 0.32)(normal, vec3(1, 0, 0), ground, pixel, amount.mul(4))
  const cell = ground.mul(42).floor()
  const facets = vec2(hashCell(cell), hashCell(cell.add(37))).sub(0.5)
  const crystal = normalize(normal.add(vec3(facets.x, 0, facets.y).mul(1.45)))
  const glint = dot(crystal, normalize(view.add(sun)))
    .max(0)
    .pow(240)
  const backlight = dot(view.negate(), sun).max(0).pow(9)
  const halo = backlight.mul(hashCell(cell.add(73)).pow(4)).mul(1.8)
  const shine = glint.mul(2.6).add(halo).mul(cover).mul(layers.y).mul(bandLimit(pixel, 0.16))
  return {
    normal: bent,
    colour: (base: Triple) => mix(base, vec3(0.73, 0.85, 0.99).mul(depth.mul(0.2).add(0.82)), amount),
    roughness: (rough: Scalar) => mix(rough, float(0.76), amount),
    shine: shine.mul(smoothstep(0, 0.12, sun.y)),
  }
}
