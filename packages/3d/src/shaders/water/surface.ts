import {
  Fn,
  If,
  cos,
  distance,
  dot,
  exp,
  float,
  ivec2,
  mix,
  normalize,
  reflect,
  screenUV,
  sin,
  smoothstep,
  textureLoad,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { radiance } from '../shared/radiance.ts'
import { decodeDisplay, decodeShoulder, shoulder } from '../shared/curves.ts'
import { display } from '../encode/encode.ts'
import { gradeFilter, type ShaderContext, type ShaderSource } from '@automataframework/core/render'
import type { Pair, Triple, Scalar } from '../shared/records.ts'
import { filmInput, filmRows, imageAt, pictures, pixelAt, sizeOf } from '../shared/screen.ts'
import { frame } from '../screen/slots.ts'
import { heightFog } from '../fog/height.ts'
import { fogReader } from '../shared/fog.ts'
import { worldPosition } from '../shared/view-position.ts'
import { parallelEye } from '../shared/view-position.ts'
import { lightLimit, shadowData, shadowInputs } from '../shared/shadows/filter.ts'
import { displacement, waterLight } from './waves.ts'

function intersection(context: ShaderContext, draw: (colour: Triple) => void) {
  const { input, choice } = context
  const film = frame(input)
  const sample = worldPosition(film, screenUV, float(0.5))
  const eye = choice.features.includes('ORTHOGRAPHIC') ? parallelEye(film, sample) : film.eye
  const ray = sample.sub(eye)
  const level = film.waterHeight,
    bounds = film.waterBounds
  const waves = (place: Pair) => displacement(film, place, Number(choice.parameters.waves))
  const edge = (p: Triple) => p.xz.sub(bounds.xy).min(bounds.zw.sub(p.xz))
  If(film.hasWater.notEqual(0).and(ray.y.lessThan(-0.00001)), () => {
    const flat = eye.add(ray.mul(level.sub(eye.y).div(ray.y)))
    const shore = edge(flat)
    If(shore.x.min(shore.y).greaterThanEqual(-0.3), () => {
      const source = flat.xz.sub(waves(flat.xz).xz)
      const wave = waves(source).toVar()
      const fade = smoothstep(-0.045, 0.26, shore.x.min(shore.y))
      const point = eye.add(ray.mul(level.add(wave.y.mul(fade)).sub(eye.y).div(ray.y)))
      const floor = worldPosition(film, screenUV, pixelAt(imageAt(input, 'depth')).r)
      const visible = edge(point)
        .x.min(edge(point).y)
        .greaterThanEqual(-0.09)
        .and(floor.y.lessThanEqual(point.y))
        .and(eye.y.greaterThan(point.y))
      If(visible, () => {
        const slope = vec2(waves(source.add(vec2(0.012, 0))).y, waves(source.add(vec2(0, 0.012))).y).sub(wave.y)
        const normal = normalize(vec3(slope.x.mul(fade).negate(), 0.012, slope.y.mul(fade).negate()))
        const thickness = distance(eye, floor).sub(distance(eye, point)).min(film.waterDepth)
        draw(shadeWater(context, { film, eye, point, ray, wave, normal, thickness }))
      })
    })
  })
}

type Hit = {
  film: ReturnType<typeof frame>
  eye: Triple
  point: Triple
  ray: Triple
  wave: Triple
  normal: Triple
  thickness: Scalar
}
function bottomColour({ input, choice }: ShaderContext, { normal, thickness, film, point, wave }: Hit, sun: Triple) {
  const depth = imageAt(input, 'depth')
  const uv = screenUV.add(normal.xz.mul(thickness.mul(0.22).min(0.06))).clamp(0, 1)
  const size = sizeOf(depth)
  const pixel = ivec2(uv.mul(size).min(size.sub(1)))
  const behind = worldPosition(film, uv, textureLoad(depth, pixel).r)
  const sample = imageAt(input).sample(behind.y.lessThan(point.y).select(uv, screenUV)).level(float(0)).rgb
  const bottom = choice.features.includes('DISPLAY')
    ? choice.features.includes('RETRO_WATER')
      ? decodeShoulder(sample)
      : decodeDisplay(sample, film.exposure)
    : sample
  if (!choice.features.includes('CAUSTICS')) return bottom
  const cell = behind.xz.mul(17).add(wave.xz.mul(28)).add(film.time)
  const focus = sin(cell.x.add(sin(cell.y)))
    .add(cos(cell.y.add(sin(cell.x).mul(0.4))))
    .abs()
  return bottom.add(sun.mul(vec3(0.36, 0.94, 0.83)).mul(exp(focus.mul(-12).sub(thickness.mul(2)))))
}
function shadeWater(context: ShaderContext, hit: Hit) {
  const { eye, film, point, ray, normal, thickness } = hit
  const data = shadowData(
    context.input,
    context.choice.features.includes('ORTHOGRAPHIC'),
    context.choice.features,
    undefined,
    context,
  )
  const { sun, diffuse } = waterLight(data, point)
  const bottom = bottomColour(context, hit, sun)
  const foam = smoothstep(
    0.025,
    0.12,
    thickness.add(sin(point.x.mul(54).add(point.z.mul(40)).add(film.time)).mul(0.016)),
  ).oneMinus()
  const fresnel = dot(normal, normalize(ray.negate())).clamp(0, 1).oneMinus().pow(5).mul(0.85).add(0.025)
  const absorption = exp(thickness.mul(-5)).oneMinus()
  const tint = mix(vec3(0.09, 0.57, 0.53), vec3(0.005, 0.09, 0.18), absorption)
  const colour = mix(bottom, tint.mul(diffuse), absorption)
  const gleam = dot(reflect(normalize(ray), normal), data.lights.sunDirection)
    .max(0)
    .pow(68)
  const reflected = context.choice.features.includes('RETRO_WATER')
    ? radiance(imageAt(context.input, 'sky'), reflect(normalize(ray), normal), float(0))
    : vec3(0.46, 0.71, 0.94).mul(diffuse)
  const water = mix(colour, reflected, fresnel).add(sun.mul(gleam).mul(5))
  return (fogReader(context) ?? heightFog)(film, mix(water, diffuse.mul(0.92), foam), eye, point)
}
export const physicalWater: ShaderSource = {
  name: 'modern clear and water',
  features: ['ORTHOGRAPHIC', 'CAUSTICS', 'DISPLAY', 'SUN_MAP', 'SOFT_SUN', 'NO_SHADOWS', 'RETRO_WATER'],
  parameters: [...lightLimit, { name: 'waves', type: 'u32', default: 4 }],
  inputs: [
    filmInput,
    ...shadowInputs,
    ...pictures('image'),
    { name: 'depth', type: 'depth' },
    { name: 'sky', type: 'cube', feature: 'RETRO_WATER' },
  ],
  build: (context) => ({
    colour: Fn(() => {
      const original = pixelAt(imageAt(context.input)).toVar()
      intersection(context, (colour) => {
        if (context.choice.features.includes('DISPLAY')) {
          const encode = context.choice.features.includes('RETRO_WATER')
            ? shoulder
            : (light: Triple) => gradeFilter.tone(filmRows(context.input), light, screenUV)
          original.assign(display(colour, float(1), encode))
        } else original.assign(vec4(colour, 1))
      })
      return original
    })(),
  }),
}
