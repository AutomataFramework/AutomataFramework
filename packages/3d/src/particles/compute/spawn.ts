import { Fn, cross, float, instanceIndex, int, mix, normalize, uniform, uniformArray, vec3, vec4 } from 'three/tsl'
import { Vector3, Vector4 } from 'three/webgpu'
import type { Emitter } from '@automataframework/core'
import { cellNoise } from '../../shaders/shared/hash.ts'
import type { particleBuffers } from './move.ts'

export function particleSeed(seed: number, startTick: number, ordinal = 0) {
  return (seed ^ Math.imul(startTick, 0x9e3779b9) ^ Math.imul(ordinal, 0x85ebca77)) >>> 0
}

export function spawn(buffers: ReturnType<typeof particleBuffers>) {
  const { count, velocity, pigment } = buffers
  const seed = uniform(0, 'uint')
  const direction = uniform(new Vector3())
  const range = uniform(new Vector4())
  const values = Array.from({ length: 8 }, () => new Vector4())
  const colours = uniformArray(values)
  const random = (lane: number) => cellNoise(float(instanceIndex).mul(4).add(lane), seed)
  const step = Fn(() => {
    const angle = random(0).mul(2).sub(1).mul(range.z)
    const turn = random(1).mul(2 * Math.PI)
    const axis = direction.z
      .abs()
      .lessThan(0.9)
      .select(vec3(0, 0, 1), vec3(0, 1, 0))
    const side = normalize(cross(axis, direction)).toVar()
    const around = side.mul(turn.cos()).add(cross(direction, side).mul(turn.sin()))
    const heading = direction.mul(angle.cos()).add(around.mul(angle.sin()))
    velocity.element(instanceIndex).assign(vec4(heading.mul(mix(range.x, range.y, random(2))), 0))
    pigment.element(instanceIndex).assign(colours.element(int(random(3).mul(range.w).floor())))
  })()
    .compute(count)
    .setName('particle spawn')
  return {
    step,
    reset(file: Emitter, startTick: number, palette: number[][], ordinal: number) {
      seed.value = particleSeed(file.seed, startTick, ordinal)
      const maximum = Math.max(...file.direction.map(Math.abs))
      const [x, y, z] = file.direction
      direction.value.set(x / maximum, y / maximum, z / maximum).normalize()
      range.value.set(file.speed.least, file.speed.most, (file.spread * Math.PI) / 180, palette.length)
      for (const [index, colour] of palette.entries()) values[index]!.fromArray(colour)
    },
  }
}
