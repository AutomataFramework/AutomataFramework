import { packOwner, quadCard, type ShaderContext, type ShaderInput } from '@automataframework/core/render'
import {
  mix,
  vec2,
  element,
  Discard,
  Fn,
  attribute,
  cross,
  dot,
  normalize,
  varying,
  int,
  instanceIndex,
  vec3,
  vec4,
} from 'three/tsl'
import { recordAt } from '../records.ts'
import { LinearFilter, type Node, type TextureNode } from 'three/webgpu'

export const spriteInputs: readonly ShaderInput[] = [
  { name: 'finish', type: 'vec2' },
  { name: 'emission', type: 'vec3' },
  { name: 'spriteView', type: 'mat4' },
  { name: 'facing', type: 'texture' },
  { name: 'picture', type: 'texture' },
  { name: 'normalMap', type: 'texture' },
  { name: 'normalStrength', type: 'f32' },
] as const

const viewColumn = { right: 0, up: 1, back: 2, eye: 3 }
function spriteView(input: ShaderContext['input'], column: keyof typeof viewColumn) {
  return (element(input('spriteView') as never, viewColumn[column]) as unknown as Node<'vec4'>).xyz
}

function facing({ input, choice }: ShaderContext, centre: Node<'vec3'>) {
  const read = recordAt(input('facing') as TextureNode)
  const index = int(instanceIndex).mul(2)
  const right = read(index)
  const up = read(index.add(1))
  const mode = right.w.mod(4)
  const ray = choice.features.includes('ORTHOGRAPHIC')
    ? spriteView(input, 'back')
    : spriteView(input, 'eye').sub(centre)
  const level = vec3(ray.z, 0, ray.x.negate())
  const upright = dot(level, level)
    .greaterThan(0.000001)
    .select(normalize(level), vec3(1, 0, 0))
  const camera = mode.equal(2)
  const free = mode.equal(0)
  const across = free.select(right.xyz, camera.select(spriteView(input, 'right'), upright))
  const vertical = free.select(up.xyz, camera.select(spriteView(input, 'up'), vec3(0, 1, 0)))
  const front = cross(across, vertical)
  const axis = dot(front, ray).lessThan(0).select(front.negate(), front)
  return { across, vertical, axis, alpha: varying(up.w), id: varying(right.w.div(4).floor()).round() }
}

// The highlight is modulated by the same light and visibility as the diffuse face.
export function spriteFinish(
  { input, choice }: ShaderContext,
  point: Node<'vec3'>,
  normal: Node<'vec3'>,
  base: Node<'vec3'>,
  sun: Node<'vec3'>,
) {
  const view = normalize(
    choice.features.includes('ORTHOGRAPHIC') ? spriteView(input, 'back') : spriteView(input, 'eye').sub(point),
  )
  const finish = input('finish') as Node<'vec2'>
  const rough = finish.x
  const metal = finish.y
  const gloss = rough.oneMinus()
  const highlight = dot(normal, normalize(view.add(sun)))
    .max(0)
    .pow(gloss.mul(96).add(4))
  const mirror = mix(vec3(0.04), base, metal)
  const pigment = base.mul(metal.mul(0.6).oneMinus()).add(mirror.mul(highlight).mul(gloss))
  return { pigment, rough, emission: input('emission') as Node<'vec3'> }
}

export function spriteVertex(
  context: ShaderContext & { ink?: Node<'vec4'> },
  project?: (place: Node<'vec3'>, uv: Node<'vec2'>) => Node<'vec2'>,
) {
  const { input } = context
  const corner = attribute<'vec3'>('position', 'vec3').xy
  const centre = attribute<'vec3'>('centre', 'vec3')
  const axes = attribute<'vec4'>('axes', 'vec4')
  const { across, vertical, axis, alpha, id } = facing(context, centre)
  const offset = axes.xy.mul(corner).add(axes.zw)
  const place = centre.add(across.mul(offset.x)).add(vertical.mul(offset.y))
  const threshold = varying(attribute<'float'>('cutout', 'float'))
  const region = attribute<'vec2'>('region', 'vec2')
  const local = corner.add(1).mul(0.5)
  const uv = vec2(region.x.add(local.x.mul(region.y)), local.y)
  const warped = context.choice.features.includes('AFFINE_WARP') && project?.(place, uv)
  const sample = warped
    ? (input('picture') as TextureNode).sample(warped).mul(varying(attribute<'vec4'>('tint', 'vec4')))
    : (quadCard.build({ ...context, input: (key) => input(key === 'transform' ? 'spriteView' : key) })
        .colour as Node<'vec4'>)
  const texel = Fn(() => {
    const ink = (context.ink ? sample.mul(context.ink) : sample).toVar()
    const opacity = ink.a.mul(alpha)
    Discard(opacity.lessThan(threshold))
    return vec4(ink.rgb, threshold.greaterThan(0).select(1, opacity))
  })()
  const basis = varying(axis)
  // The normal uses the same atlas region, without multiplying by the colour tint.
  const map = input('normalMap') as TextureNode
  if (context.choice.features.includes('LINEAR')) map.value.minFilter = map.value.magFilter = LinearFilter
  if (warped && context.choice.features.includes('LINEAR')) {
    const image = input('picture') as TextureNode
    image.value.minFilter = image.value.magFilter = LinearFilter
  }
  const delta = map
    .sample(warped || varying(uv))
    .xy.mul(255)
    .sub(128)
    .div(127)
    .mul(input('normalStrength') as Node<'float'>)
  const normal = normalize(
    basis
      .add(varying(across.mul(axes.x.sign())).mul(delta.x))
      .add(varying(vertical.mul(axes.y.sign().negate())).mul(delta.y)),
  )
  return { place, axis, point: varying(place), normal, texel, outputs: { owner: packOwner(id) } }
}
