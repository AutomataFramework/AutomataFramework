// Car paint, chrome and glass. The stock moving-model light has no highlight and no reflection, so cars bring their own.
import type { Renderer, Vector3D } from '@automataframework/core'
import type { ShaderSource } from '@automataframework/core/render'
import { drawContactPool, drawModel, setGlobalUniform, type Shot } from '@automataframework/3d'
import { DataTexture, FloatType, RGBAFormat } from 'three/webgpu'
import {
  attribute,
  cross,
  dot,
  float,
  int,
  ivec2,
  mix,
  normalize,
  reflect,
  smoothstep,
  step,
  textureLoad,
  varying,
  vec3,
  vec4,
} from 'three/tsl'
import type { Node } from 'three/webgpu'
import { finish } from './finish.ts'
import { patchPoints } from './car-surfaces.ts'
import { clip, openSky } from './sky.ts'
import { toSun } from './sun.ts'

type Vec3 = Node<'vec3'>
type Number = Node<'float'>
const sunlight = () => vec3(1.75, 1.16, 0.68)

/** What a polished panel sees: sky above, the block's sunlit fronts at eye level, the road below. */
function around(ray: Vec3): Vec3 {
  const sky = openSky(ray)
  const seaward = smoothstep(-0.1, 0.45, ray.z)
  const skyline = float(0.34).add(ray.x.mul(9).sin().mul(0.05)).add(ray.x.mul(23).sin().mul(0.025))
  const walls = mix(vec3(0.62, 0.36, 0.25), vec3(0.3, 0.2, 0.2), ray.x.mul(5).sin().mul(0.5).add(0.5))
  const built = smoothstep(skyline.sub(0.05), skyline, ray.y).oneMinus().mul(seaward.oneMinus())
  const above = mix(sky, walls, built)
  const road = mix(vec3(0.17, 0.13, 0.13), vec3(0.4, 0.27, 0.19), smoothstep(-0.5, -0.02, ray.y))
  return mix(road, above, smoothstep(-0.02, 0.03, ray.y)) as unknown as Vec3
}

const rowPoints = 256
/** Where every point of the cars is, kept on the graphics card. */
export function carShapes(bytes: ArrayBuffer) {
  const patches = [...new Uint32Array(bytes, 0, 3)] as [number, number, number]
  const list = new Float32Array(bytes, 16)
  const width = rowPoints * 2
  const height = Math.ceil(list.length / 4 / width)
  const filled = new Float32Array(width * height * 4)
  filled.set(list)
  const shapes = new DataTexture(filled, width, height, RGBAFormat, FloatType)
  shapes.needsUpdate = true
  return { shapes, patches }
}
export type CarShapes = ReturnType<typeof carShapes>

export const carLook = ({ shapes }: CarShapes): ShaderSource => ({
  name: 'car paint',
  features: [],
  parameters: [],
  inputs: [
    { name: 'right', type: 'vec3' },
    { name: 'up', type: 'vec3' },
    { name: 'place', type: 'vec3' },
    { name: 'hue', type: 'vec3' },
    { name: 'glow', type: 'f32' },
    { name: 'motion', type: 'vec2' },
    { name: 'first', type: 'f32' },
  ],
  build({ input, globals }) {
    const index = int(
      attribute<'vec3'>('position', 'vec3')
        .x.add(input('first') as Number)
        .add(0.5),
    )
    const texel = (half: number) =>
      textureLoad(shapes, ivec2(index.mod(rowPoints).mul(2).add(half), index.div(rowPoints))) as unknown as Node<'vec4'>
    const at = texel(0).xyz as unknown as Vec3,
      flat = texel(1).xyz as unknown as Vec3
    const mark = varying(vec3(texel(0).w, texel(1).w, 0))
    const right = input('right') as Vec3,
      up = input('up') as Vec3
    const ahead = cross(right, up)
    const turn = (value: Vec3) => right.mul(value.x).add(up.mul(value.y)).add(ahead.mul(value.z))
    const normal = normalize(varying(turn(flat)).add(vec3(0, 0.00001, 0))) as unknown as Vec3
    const point = varying((input('place') as Vec3).add(turn(at)))
    const hue = varying(input('hue') as Vec3)
    // A material may carry sixteen numbers, so two of them share one: tenths of lamp in the twos, sun in the rest.
    const level = input('glow') as Number
    const lamps = varying(level.div(2).floor().div(10))
    const sunlit = varying(level.mod(2))
    const view = normalize((globals('carEye') as Vec3).sub(point)) as unknown as Vec3
    const kind = mark.x.round()
    const is = (number: number) => step(kind.sub(number).abs(), 0.4)
    const open = mark.y.mul(0.92).add(0.08)
    const pick = (values: readonly (readonly [number, number, number])[], first: Vec3) =>
      values.reduce(
        (sum, value, order) => sum.add(vec3(...value).mul(is(order + 1))) as unknown as Vec3,
        first.mul(is(0)) as unknown as Vec3,
      )
    const base = pick(
      [
        [0, 0, 0],
        [0.012, 0.016, 0.018],
        [0.022, 0.021, 0.022],
        [0.76, 0.6, 0.42],
        [0.74, 0.7, 0.62],
        [0.5, 0.46, 0.4],
        [0.42, 0.012, 0.008],
        [0.008, 0.008, 0.009],
        [0.75, 0.42, 0.05],
        [0.42, 0.25, 0.15],
        [0.3, 0.3, 0.32],
      ],
      hue,
    )
    const sun = vec3(toSun.x, toSun.y, toSun.z)
    const facing = dot(normal, sun).max(0)
    const sky = mix(vec3(0.34, 0.22, 0.16), vec3(0.43, 0.38, 0.46), normal.y.mul(0.5).add(0.5)).mul(open)
    const diffuse = base.mul(0.8).mul(sunlight().mul(facing).mul(sunlit).add(sky))
    const mirror = normalize(reflect(view.negate(), normal)) as unknown as Vec3
    const wide = around(mirror)
    // Aged chrome loses some of the sky's blue.
    const seen = mix(
      wide,
      vec3(dot(wide, vec3(0.3, 0.5, 0.2))).mul(vec3(1.12, 1.02, 0.94)),
      is(1).mul(0.55),
    ) as unknown as Vec3
    const grazing = dot(normal, view).clamp(0, 0.98).oneMinus().pow(5)
    const chrome = is(1),
      glass = is(2),
      coat = is(0)
    const floor = chrome
      .mul(0.72)
      .add(glass.mul(0.07))
      .add(coat.mul(0.055))
      .add(is(6).mul(0.08))
      .add(is(7).mul(0.06))
      .add(is(11).mul(0.25))
      .add(is(9).mul(0.03))
      .add(is(4).mul(0.008))
    const shine = floor.add(
      grazing.mul(floor.oneMinus()).mul(coat.add(chrome).add(glass).add(is(6)).add(is(7)).min(1).mul(0.85)),
    )
    const hidden = smoothstep(0.05, 0.6, mark.y)
    const spark = dot(mirror, sun).clamp(0.02, 1)
    const glint = spark.pow(900).mul(22).add(spark.pow(70).mul(0.5)).mul(sunlit).mul(coat.add(chrome).add(glass).min(1))
    // Metal flake widens the highlight in the paint's own colour.
    const flake = hue.mul(spark.pow(9)).mul(0.42).mul(sunlit).mul(coat)
    const glow = vec3(9, 6.6, 3.8)
      .mul(is(6))
      .mul(lamps.clamp(0, 1).mul(0.8))
      .add(vec3(5.5, 0.2, 0.08).mul(is(7)).mul(lamps.clamp(0, 2).mul(0.45)))
    const colour = diffuse
      .mul(chrome.mul(0.9).oneMinus())
      .add(seen.mul(shine).mul(hidden))
      .add(sunlight().mul(glint))
      .add(flake)
      .add(glow)
    return {
      position: clip().mul(vec4((input('place') as Vec3).add(turn(at)), 1)),
      colour: vec4(finish(colour.clamp(0, 40) as unknown as Vec3), 1),
      outputs: {
        velocity: vec4(varying(input('motion') as Node<'vec2'>), 0, 1),
        normal: vec4(normal.mul(0.5).add(0.5).clamp(0, 1).mul(255).round(), 0),
      },
    }
  },
})

export type CarView = {
  body: 'coupe' | 'sedan'
  position3D: Vector3D
  yaw: number
  /** Nose up is positive. */
  pitch: number
  /** Right side down is positive. */
  roll: number
  steer: number
  spin: number
  hue: readonly [number, number, number]
  sunlit: number
  lamps: number
}
type Turn = { right: Vector3D; up: Vector3D; ahead: Vector3D }
function turnOf(yaw: number, pitch: number, roll: number): Turn {
  const sine = Math.sin(yaw),
    cosine = Math.cos(yaw)
  const ahead = { x: sine * Math.cos(pitch), y: Math.sin(pitch), z: cosine * Math.cos(pitch) }
  const level = { x: cosine, y: 0, z: -sine }
  const over = {
    x: ahead.y * level.z - ahead.z * level.y,
    y: ahead.z * level.x - ahead.x * level.z,
    z: ahead.x * level.y - ahead.y * level.x,
  }
  const c = Math.cos(roll),
    s = Math.sin(roll)
  const right = { x: level.x * c - over.x * s, y: level.y * c - over.y * s, z: level.z * c - over.z * s }
  const up = { x: over.x * c + level.x * s, y: over.y * c + level.y * s, z: over.z * c + level.z * s }
  return { right, up, ahead }
}
function quaternion({ right, up, ahead }: Turn) {
  const trace = right.x + up.y + ahead.z
  if (trace > 0) {
    const size = Math.sqrt(trace + 1) * 2
    return { w: size / 4, x: (up.z - ahead.y) / size, y: (ahead.x - right.z) / size, z: (right.y - up.x) / size }
  }
  if (right.x > up.y && right.x > ahead.z) {
    const size = Math.sqrt(1 + right.x - up.y - ahead.z) * 2
    return { w: (up.z - ahead.y) / size, x: size / 4, y: (up.x + right.y) / size, z: (ahead.x + right.z) / size }
  }
  if (up.y > ahead.z) {
    const size = Math.sqrt(1 + up.y - right.x - ahead.z) * 2
    return { w: (ahead.x - right.z) / size, x: (up.x + right.y) / size, y: size / 4, z: (ahead.y + up.z) / size }
  }
  const size = Math.sqrt(1 + ahead.z - right.x - up.y) * 2
  return { w: (right.y - up.x) / size, x: (ahead.x + right.z) / size, y: (ahead.y + up.z) / size, z: size / 4 }
}
const list = ({ x, y, z }: Vector3D) => [x, y, z] as const

const wheels = [
  { x: 0.75, z: 1.36, steers: true },
  { x: -0.75, z: 1.36, steers: true },
  { x: 0.75, z: -1.34, steers: false },
  { x: -0.75, z: -1.34, steers: false },
] as const
const radius = 0.335

function drawPart(
  renderer: Renderer,
  { patches }: CarShapes,
  part: 0 | 1 | 2,
  instanceUniforms: Record<string, number | readonly number[]>,
) {
  const start = patches.slice(0, part).reduce((sum, count) => sum + count, 0)
  for (let patch = 0; patch < patches[part]; patch += 1)
    drawModel(renderer, 'car-patch', {
      position3D: { x: 0, y: 0, z: 0 },
      material: 'car',
      instanceUniforms: { ...instanceUniforms, first: (start + patch) * patchPoints },
    })
}
export function drawCar(
  renderer: Renderer,
  shapes: CarShapes,
  car: CarView,
  shot: Shot,
  motion: readonly [number, number],
) {
  setGlobalUniform(renderer, 'carEye', list(shot.position3D))
  const turn = turnOf(car.yaw, car.pitch, car.roll)
  const { position3D, hue, sunlit, lamps } = car
  const look = { hue, glow: Math.round(lamps * 10) * 2 + Math.min(sunlit, 1), motion }
  const rotation3D = quaternion(turn)
  drawPart(renderer, shapes, car.body === 'coupe' ? 0 : 1, {
    ...look,
    right: list(turn.right),
    up: list(turn.up),
    place: list(position3D),
  })
  drawModel(renderer, car.body + '-shade', {
    position3D: { ...position3D, y: position3D.y + 0.015 },
    rotation3D,
    scale3D: { x: 0.95, y: 0.9, z: 0.97 },
    color: '#0b0b0d',
  })
  // Wheels stay on the road while the body leans over them.
  const level = turnOf(car.yaw, 0, 0)
  for (const { x, z, steers } of wheels) {
    const side = Math.sign(x)
    const heading = car.yaw + (steers ? car.steer : 0) + (side < 0 ? Math.PI : 0)
    const rolled = turnOf(heading, side * -car.spin, 0)
    const centre = {
      x: position3D.x + level.right.x * x + level.ahead.x * z,
      y: position3D.y + radius,
      z: position3D.z + level.right.z * x + level.ahead.z * z,
    }
    drawPart(renderer, shapes, 2, { ...look, right: list(rolled.right), up: list(rolled.up), place: list(centre) })
  }
  for (const along of [-1.2, 0, 1.2])
    drawContactPool(renderer, {
      position3D: {
        x: position3D.x + level.ahead.x * along,
        y: position3D.y + 0.01,
        z: position3D.z + level.ahead.z * along,
      },
      radius: 1.15,
      strength: 0.62,
    })
}
