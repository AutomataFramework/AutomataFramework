import type { RenderOwner } from '@automataframework/core/render'
import { ticksPerSecond, type Emitter, type Vector3D } from '@automataframework/core'
import { Vector4 } from 'three/webgpu'
import { collide, type Floor } from './collide.ts'
import { pull } from './pull.ts'
import { Fn, Loop, int, instanceIndex, storage, uniform, vec3, vec4 } from 'three/tsl'

export function particleBuffers(owner: RenderOwner, count: number, points = 1) {
  const allocate = (name: string, copies = points) =>
    owner.buffer(name, 'storage', new Float32Array(count * copies * 4), 4)
  const position = allocate('position and age', 1)
  const velocity = allocate('velocity', 1)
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

type Buffers = ReturnType<typeof particleBuffers>
export function move(
  { count, columns, position, velocity }: Buffers,
  file?: Pick<Emitter, 'gravity' | 'gpu'>,
  floor?: Floor,
  parent?: Buffers,
) {
  const origin = uniform(new Vector4())
  const gravity = uniform(0)
  const size = uniform(0)
  const x = storage(columns.columnX.attribute, 'vec4')
  const y = storage(columns.columnY.attribute, 'vec4')
  const z = storage(columns.columnZ.attribute, 'vec4')
  const delta = uniform(0),
    reset = uniform(0)
  const step = Fn(() => {
    const age = origin.w
    const speed = velocity.element(instanceIndex)
    const start = parent ? parent.position.element(int(instanceIndex).mod(parent.count)).xyz : origin.xyz
    const drift = vec3(0, gravity.mul(age).mul(age).mul(0.5), 0)
    const point = start.add(speed.xyz.mul(age)).add(drift).toVar()
    if (file && (floor || file.gpu?.pulls?.length)) {
      point.assign(reset.greaterThan(0).select(start, position.element(instanceIndex).xyz))
      const running = speed.xyz.toVar()
      const rate = file.gpu?.collide === 'depth' ? running.length().mul(20).max(ticksPerSecond) : ticksPerSecond
      const steps = delta.mul(rate).ceil().min(2048).toVar()
      const dt = delta.div(steps.max(1))
      Loop(int(steps), () => {
        const bottom = point.y.sub(size.mul(0.5)).toVar()
        const force = pull(point, file.gravity, file.gpu?.pulls)
        point.addAssign(running.add(force.mul(dt).mul(0.5)).mul(dt))
        running.addAssign(force.mul(dt))
        if (floor) collide(floor, point, running, bottom, size.mul(0.5), file.gpu!.bounce)
      })
      speed.assign(vec4(running, 0))
    }
    position.element(instanceIndex).assign(vec4(point, age))
    x.element(instanceIndex).assign(vec4(size, 0, 0, point.x))
    y.element(instanceIndex).assign(vec4(0, size, 0, point.y))
    z.element(instanceIndex).assign(vec4(0, 0, size, point.z))
  })()
    .compute(count)
    .setName(
      parent
        ? 'particle child'
        : floor
          ? 'particle ' + file!.gpu!.collide
          : file?.gpu?.pulls?.length
            ? 'particle pull'
            : 'particle move',
    )
  return {
    step,
    update(point: Vector3D, age: number, acceleration: number, extent: number, previous = -1) {
      delta.value = age - Math.max(previous, 0)
      reset.value = Number(previous < 0)
      origin.value.set(point.x, point.y, point.z, age)
      gravity.value = acceleration
      size.value = extent
    },
  }
}
