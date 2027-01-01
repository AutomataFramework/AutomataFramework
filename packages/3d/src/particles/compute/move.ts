import type { RenderOwner } from '@automataframework/core/render'
import type { Vector3D } from '@automataframework/core'
import { Vector4 } from 'three/webgpu'
import { Fn, instanceIndex, storage, uniform, vec3, vec4 } from 'three/tsl'

export function particleBuffers(owner: RenderOwner, count: number) {
  const allocate = (name: string) => owner.buffer(name, 'storage', new Float32Array(count * 4), 4)
  const position = allocate('position and age')
  const velocity = allocate('velocity')
  const columns = {
    columnX: allocate('x'),
    columnY: allocate('y'),
    columnZ: allocate('z'),
    pigment: allocate('pigment'),
  }
  const rows = (buffer: typeof position) => storage(buffer.attribute, 'vec4')
  return {
    count,
    columns,
    position: rows(position),
    velocity: rows(velocity),
    pigment: rows(columns.pigment),
    destroy() {
      for (const buffer of [position, velocity, ...Object.values(columns)]) buffer.destroy()
    },
  }
}

export function move({ count, columns, position, velocity }: ReturnType<typeof particleBuffers>) {
  const origin = uniform(new Vector4())
  const gravity = uniform(0)
  const size = uniform(0)
  const x = storage(columns.columnX.attribute, 'vec4')
  const y = storage(columns.columnY.attribute, 'vec4')
  const z = storage(columns.columnZ.attribute, 'vec4')
  const step = Fn(() => {
    const age = origin.w
    const drift = vec3(0, gravity.mul(age).mul(age).mul(0.5), 0)
    const point = origin.xyz.add(velocity.element(instanceIndex).xyz.mul(age)).add(drift).toVar()
    position.element(instanceIndex).assign(vec4(point, age))
    x.element(instanceIndex).assign(vec4(size, 0, 0, point.x))
    y.element(instanceIndex).assign(vec4(0, size, 0, point.y))
    z.element(instanceIndex).assign(vec4(0, 0, size, point.z))
  })()
    .compute(count)
    .setName('particle move')
  return {
    step,
    update(point: Vector3D, age: number, acceleration: number, extent: number) {
      origin.value.set(point.x, point.y, point.z, age)
      gravity.value = acceleration
      size.value = extent
    },
  }
}
