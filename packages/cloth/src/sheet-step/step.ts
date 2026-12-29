import {
  Break,
  Fn,
  If,
  Loop,
  cross,
  dot,
  float,
  instanceIndex,
  int,
  length,
  select,
  storage,
  uniform,
  uniformArray,
  vec3,
  vec4,
} from 'three/tsl'
import { Vector4, type Node } from 'three/webgpu'
import { rowResponse } from './grade.ts'
import { secondsFromTicks } from '@automataframework/core'
import type { ClothCollider } from '@automataframework/3d'
import type { GpuBuffer, RenderOwner } from '@automataframework/core/render'
import { velocity, type Wind } from '../components/wind.ts'
import { sheetColliderLimit } from '../components/pose.ts'
import type { ClothSheet } from '../components/sheet.ts'

const seconds = secondsFromTicks(1)
const gravity = 9.81
export const windAcceleration = seconds * gravity
const epsilon = 0.000001
const colours = [0, 1] as const

export function sheetStep(owner: RenderOwner, sheet: ClothSheet, offsets: GpuBuffer) {
  const { columns, rows } = sheet
  const count = columns * rows
  const vertical = sheet.pinned === 'top' || sheet.pinned === 'bottom'
  const reversed = sheet.pinned === 'right' || sheet.pinned === 'bottom'
  const depth = vertical ? rows : columns
  const responses = Array.from({ length: depth }, (_, index) => {
    const row = reversed ? depth - 1 - index : index
    const { stiffness, damping } = rowResponse(sheet, row, depth)
    return new Vector4(stiffness, 1 - damping, 0, 0)
  })
  const grades = uniformArray(responses, 'vec4' as const)
  const grade = (index: Node<'int'>) => grades.element(vertical ? index.div(columns) : index.mod(columns))
  const buffer = (name: string) => owner.buffer('cloth.' + name, 'storage', new Float32Array(count * 4), 4)
  const rest = buffer('rest'),
    places = buffer('places'),
    oldPlaces = buffer('oldPlaces'),
    scratch = buffer('scratch')
  const anchors = storage(rest.attribute, 'vec4').toReadOnly()
  const output = storage(offsets.attribute, 'vec4')
  const wind = owner.globalUniforms.node('clothWind') as Node<'vec3'>
  const time = uniform(0),
    motion = uniform(1),
    windX = uniform(0),
    windY = uniform(0),
    windZ = uniform(0)
  const shapes = Array.from({ length: sheetColliderLimit * 2 }, () => new Vector4())
  const surfaces = uniformArray(shapes, 'vec4' as const)
  const size = uniform(0, 'int')
  function project(point: Node<'vec3'>) {
    Loop({ start: int(0), end: size }, ({ i }) => {
      const start = surfaces.element(i.mul(2))
      const end = surfaces.element(i.mul(2).add(1))
      const delta = point.sub(start.xyz).toVar()
      If(start.w.lessThan(0), () => {
        point.subAssign(end.xyz.mul(dot(delta, end.xyz).min(0)))
      }).Else(() => {
        const axis = end.xyz.sub(start.xyz)
        const nearest = delta.sub(axis.mul(dot(delta, axis).div(dot(axis, axis).max(epsilon)).clamp(0, 1))).toVar()
        const distance = length(nearest)
        If(distance.lessThan(start.w), () => {
          const radial = cross(axis, vec3(0, 1, 0))
          const normal = select(length(radial).greaterThan(epsilon), radial.normalize(), vec3(1, 0, 0))
          point.addAssign(
            select(distance.greaterThan(epsilon), nearest.div(distance.max(epsilon)), normal).mul(
              start.w.add(epsilon).sub(distance),
            ),
          )
        })
      })
    })
  }

  const dispatch = (run: (index: Node<'int'>) => void) =>
    Fn(() => {
      run(int(instanceIndex))
    })()
      .compute(count)
      .setName('cloth.sheet-step')
  function passes(current: GpuBuffer, previous: GpuBuffer) {
    const from = storage(current.attribute, 'vec4').toReadOnly()
    const next = storage(previous.attribute, 'vec4')
    const temp = storage(scratch.attribute, 'vec4')
    const integrate = dispatch((index) => {
      const anchor = anchors.element(index)
      const position = from.element(index).xyz
      const momentum = position.sub(next.element(index).xyz).mul(grade(index).y.mul(motion))
      const force = wind
        .add(vec3(windX, windY, windZ))
        .mul(sheet.wind)
        .mul(time.sin().mul(0.1).add(1))
        .add(vec3(0, -gravity, 0))
      const advanced = position.add(momentum).add(force.mul(seconds * seconds))
      temp.element(index).assign(vec4(select(anchor.w.lessThan(0), anchor.xyz, advanced), 1))
    })
    const constraints = colours.map((colour) =>
      dispatch((index) => {
        const source = colour ? next : temp
        const target = colour ? temp : next
        const anchor = anchors.element(index)
        const column = index.mod(columns),
          row = index.div(columns)
        const position = source.element(index).xyz
        const result = position.toVar()
        If(column.add(row).mod(2).equal(colour).and(anchor.w.greaterThanEqual(0)), () => {
          const correction = vec3(0).toVar()
          const degree = float(0).toVar()
          function pull(other: Node<'int'>) {
            const delta = source.element(other).xyz.sub(position)
            const span = length(delta).max(epsilon)
            const initial = length(anchors.element(other).xyz.sub(anchor.xyz))
            correction.addAssign(delta.mul(span.sub(initial).div(span)))
            degree.addAssign(1)
          }
          If(column.greaterThan(0), () => pull(index.sub(1)))
          If(column.lessThan(columns - 1), () => pull(index.add(1)))
          If(row.greaterThan(0), () => pull(index.sub(columns)))
          If(row.lessThan(rows - 1), () => pull(index.add(columns)))
          const strength = grade(index).x.sub(1).mul(motion).add(1)
          result.addAssign(correction.mul(strength.div(degree)))
        })
        target.element(index).assign(vec4(result, 1))
      }),
    )
    const finish = dispatch((index) => {
      const anchor = anchors.element(index)
      const point = temp.element(index).xyz.toVar()
      If(anchor.w.greaterThanEqual(0), () => {
        Loop({ start: int(0), end: int(8) }, () => {
          const before = point.add(vec3(0)).toVar()
          project(point)
          If(length(point.sub(before)).lessThan(epsilon), () => Break())
        })
        output.element(int(anchor.w)).assign(vec4(point.sub(anchor.xyz), 0))
      })
      next.element(index).assign(vec4(point, 1))
    })
    return [integrate, ...Array.from({ length: 4 }, () => constraints).flat(), finish]
  }
  const steps = [passes(places, oldPlaces), passes(oldPlaces, places)]
  let side = 0
  return {
    prepare(data: Float32Array<ArrayBuffer>, objects: readonly ClothCollider[], quiet: boolean, reset: boolean) {
      rest.write(data)
      if (reset) {
        places.write(data)
        oldPlaces.write(data)
        offsets.write(new Float32Array(offsets.bytes / 4))
      }
      motion.value = quiet ? 0 : 1
      size.value = 0
      for (const value of objects) {
        if (size.value === sheetColliderLimit) break
        const a = value.offset3D ?? { x: 0, y: 0, z: 0 }
        const b = value.shape === 'plane' ? value.normal3D : value.shape === 'ball' ? a : value.tail3D
        const radius = value.shape === 'plane' ? -1 : Math.max(0, value.radius)
        if (![a.x, a.y, a.z, b.x, b.y, b.z, radius].every(Number.isFinite)) continue
        const index = size.value++ * 2
        shapes[index]!.set(a.x, a.y, a.z, radius)
        const end = shapes[index + 1]!.set(b.x, b.y, b.z, 0)
        if (value.shape === 'plane') end.normalize()
      }
    },
    run(tick: number, extra: ReturnType<Wind>) {
      time.value = secondsFromTicks(tick)
      const air = velocity(extra)
      windX.value = air.x * windAcceleration
      windY.value = air.y * windAcceleration
      windZ.value = air.z * windAcceleration
      owner.renderer.compute(steps[side]!)
      side = 1 - side
    },
    destroy() {
      for (const pass of new Set(steps.flat())) pass.dispose()
      for (const data of [places, oldPlaces, scratch, rest]) data.destroy()
    },
  }
}
