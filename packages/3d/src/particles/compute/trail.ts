import type { RenderOwner } from '@automataframework/core/render'
import { Vector3 } from 'three/webgpu'
import { Fn, Loop, cross, instanceIndex, int, storage, uniform, vec4 } from 'three/tsl'
import type { Vector3D } from '@automataframework/core'
import type { Effects } from './pull.ts'
import type { particleBuffers } from './move.ts'

export function trail(
  owner: RenderOwner,
  { position, columns, pigment, count }: ReturnType<typeof particleBuffers>,
  { points, width }: NonNullable<Effects['trail']>,
) {
  const buffer = owner.buffer('trail history', 'storage', new Float32Array(count * points * 4), 4)
  const history = storage(buffer.attribute, 'vec4')
  const head = uniform(0, 'int'),
    length = uniform(0, 'int'),
    eye = uniform(new Vector3())
  const x = storage(columns.columnX.attribute, 'vec4')
  const y = storage(columns.columnY.attribute, 'vec4')
  const z = storage(columns.columnZ.attribute, 'vec4')
  const step = Fn(() => {
    const index = int(instanceIndex)
    const base = index.mul(points)
    const current = position.element(index)
    history.element(base.add(head)).assign(current)
    const last = current.xyz.toVar()
    Loop(points - 1, ({ i }) => {
      const row = index.add(i.add(1).mul(count))
      const slot = head
        .add(points - 1)
        .sub(i)
        .mod(points)
      const next = i
        .lessThan(length)
        .select(history.element(base.add(slot)).xyz, last)
        .toVar()
      const middle = next.add(last).mul(0.5)
      const span = last.sub(next)
      const side = cross(span, eye.sub(middle)).toVar()
      side.mulAssign(side.length().max(0.000001).reciprocal().mul(width))
      x.element(row).assign(vec4(span, middle.x))
      y.element(row).assign(vec4(side, middle.y))
      z.element(row).assign(vec4(cross(span, side).mul(0.0001), middle.z))
      pigment.element(row).assign(pigment.element(index))
      last.assign(next)
    })
  })()
    .compute(count)
    .setName('particle trail')
  return {
    step,
    update(frame: number, camera: Vector3D) {
      eye.value.copy(camera)
      head.value = frame % points
      length.value = Math.min(frame, points - 1)
    },
    destroy() {
      step.dispose()
      buffer.destroy()
    },
  }
}
