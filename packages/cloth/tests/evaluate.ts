// Run the production TSL callbacks with eager numbers in a separate Bun process.
import { mock } from 'bun:test'
import assert from 'node:assert/strict'
import { clamp, secondsFromTicks } from '@automataframework/core'
import type { ClothCollider, FrameView3D, RenderNode } from '@automataframework/3d'
import type { RenderOwner } from '@automataframework/core/render'
import type { BufferAttribute, Vector4 } from 'three/webgpu'
import { makeBuffer } from '../../core/src/render/pictures/buffers.ts'
import { bones, flag, skirt, figure } from './panels.ts'

type Input = Value | number
const numberOf = (value: Input) => (typeof value === 'number' ? value : value.value)
class Value {
  readonly values: number[]
  constructor(values: number[]) {
    this.values = values
  }
  get value() {
    return this.values[0]!
  }
  set value(next: number) {
    this.values[0] = next
  }
  get x() {
    return scalar(this.values[0]!)
  }
  get y() {
    return scalar(this.values[1]!)
  }
  get w() {
    return scalar(this.values[3]!)
  }
  get xyz() {
    return new Value(this.values.slice(0, 3))
  }
  toVar() {
    return new Value(this.values.slice())
  }
  zip(other: Input, apply: (a: number, b: number) => number) {
    return new Value(
      this.values.map((a, i) => apply(a, typeof other === 'number' ? other : (other.values[i] ?? other.value))),
    )
  }
  add(b: Input) {
    return this.zip(b, (x, y) => x + y)
  }
  sub(b: Input) {
    return this.zip(b, (x, y) => x - y)
  }
  mul(b: Input) {
    return this.zip(b, (x, y) => x * y)
  }
  div(b: Input) {
    return this.zip(b, (x, y) => x / y)
  }
  addAssign(b: Input) {
    this.values.splice(0, this.values.length, ...this.add(b).values)
  }
  subAssign(b: Input) {
    this.addAssign(this.mul(0).sub(b))
  }
  min(b: Input) {
    return this.zip(b, Math.min)
  }
  max(b: Input) {
    return this.zip(b, Math.max)
  }
  mod(b: number) {
    return scalar(this.value % b)
  }
  equal(b: number) {
    return { and: (condition: boolean) => Math.trunc(this.value) === b && condition }
  }
  greaterThan(b: number) {
    return this.value > b
  }
  greaterThanEqual(b: number) {
    return this.value >= b
  }
  lessThan(b: Input) {
    return this.value < numberOf(b)
  }
  clamp(low: number, high: number) {
    return scalar(clamp(this.value, low, high))
  }
  normalize() {
    return this.div(length(this).value || 1)
  }
  sin() {
    return scalar(Math.sin(this.value))
  }
}
const scalar = (value: Input) => new Value([numberOf(value)])
const dot = (a: Value, b: Value) => scalar(a.mul(b).values.reduce((sum, x) => sum + x))
const length = (a: Value) => scalar(Math.sqrt(dot(a, a).value))
const instanceIndex = scalar(0)
const reads = new Set<string>(),
  writes = new Set<string>()
const edges: [number, number, number][] = []
let pass = 0
const stop = Symbol('break')
mock.module('three/tsl', () => ({
  Break: () => {
    throw stop
  },
  instanceIndex,
  dot,
  length,
  uniform: scalar,
  float: scalar,
  int: (input: Input) => Object.assign(scalar(input), { div: (n: number) => scalar(Math.trunc(numberOf(input) / n)) }),
  vec3: (x: Input, y = x, z = x) => new Value([x, y, z].map(numberOf)),
  vec4: (v: Value, w: number) => new Value([...v.values, w]),
  cross: (a: Value, b: Value) =>
    new Value(
      [0, 1, 2].map((i) => {
        const j = (i + 1) % 3,
          k = (i + 2) % 3
        return a.values[j]! * b.values[k]! - a.values[k]! * b.values[j]!
      }),
    ),
  select: (condition: boolean, a: Value, b: Value) => (condition ? a : b),
  If: (condition: boolean, yes: () => void) => {
    if (condition) yes()
    return {
      Else: (no: () => void) => {
        if (!condition) no()
      },
    }
  },
  Loop: ({ start, end }: { start: Value; end: Value }, run: (index: { i: Value }) => void) => {
    try {
      for (let i = start.value; i < end.value; i++) run({ i: scalar(i) })
    } catch (error) {
      if (error !== stop) throw error
    }
  },
  uniformArray: (array: Vector4[]) => ({ element: (i: Value) => new Value(array[i.value]!.toArray()) }),
  storage: (attribute: BufferAttribute) => ({
    toReadOnly() {
      return this
    },
    element(index: Value) {
      const row = index.value,
        at = row * 4,
        name = attribute.name
      assert(row >= 0 && row < attribute.count)
      return {
        get w() {
          reads.add(name)
          return scalar(attribute.array[at + 3]!)
        },
        get xyz() {
          reads.add(name)
          if (pass >= 1 && pass <= 8 && name !== 'cloth.rest' && row !== instanceIndex.value)
            edges.push([pass, instanceIndex.value, row])
          return new Value(Array.from(attribute.array.slice(at, at + 3)))
        },
        assign(value: Value) {
          writes.add(name)
          attribute.array.set(value.values, at)
        },
      }
    },
  }),
  Fn: (run: () => void) => () => ({
    compute: (count: number) => ({
      setName: () => () => {
        reads.clear()
        writes.clear()
        for (instanceIndex.value = 0; instanceIndex.value < count; instanceIndex.value++) run()
        for (const name of writes) assert(!reads.has(name), 'Read and wrote ' + name + ' in pass ' + pass)
        pass++
      },
    }),
  }),
}))
const { rowResponse } = await import('../src/sheet-step/grade.ts')
const { sheetStep } = await import('../src/sheet-step/step.ts')
const owner = {
  buffer: (name: string, use: 'storage', data: Float32Array<ArrayBuffer>, size: number) =>
    makeBuffer(name, use, data, size, () => {}),
  renderer: {
    compute(steps: (() => void)[]) {
      pass = 0
      for (const run of steps) run()
      assert.equal(pass, 10)
    },
  },
  globalUniforms: { node: () => new Value([0, 0, 2]) },
} as unknown as RenderOwner
const { columns, rows } = skirt
const rest = Float32Array.from(figure(skirt).springs.flatMap((s, i) => s.position.concat(i < columns ? -1 : i)))
function simulate(stiffness: number, objects: ClothCollider[] = [], ticks = 1) {
  const offsets = owner.buffer('offsets', 'storage', new Float32Array(rest.length), 4)
  const step = sheetStep(owner, { ...skirt, stiffness }, offsets)
  step.prepare(rest, objects, false, true)
  for (let i = 0; i < ticks; i++) step.run(i, 0)
  return Array.from(offsets.attribute.array)
}
const colour = (i: number) => ((i % columns) + Math.floor(i / columns)) % 2
// Isolate integration and the first constraint so later passes cannot mask a wrong grade.
for (const pinned of ['left', 'right', 'top', 'bottom'] as const) {
  const sheet = { ...skirt, pinned }
  const storage = new Map<string, Float32Array>()
  let constrain!: () => void
  const probe = {
    ...owner,
    buffer(...args: Parameters<RenderOwner['buffer']>) {
      const buffer = owner.buffer(...args)
      storage.set(args[0], buffer.attribute.array as Float32Array)
      return buffer
    },
    renderer: {
      compute(steps: (() => void)[]) {
        steps[0]!()
        constrain = steps[1]!
      },
    },
  } as unknown as RenderOwner
  const step = sheetStep(probe, sheet, owner.buffer('offsets', 'storage', new Float32Array(rest.length), 4))
  const zero = new Float32Array(rest.length)
  step.prepare(zero, [], false, true)
  storage.get('cloth.oldPlaces')!.fill(-1)
  step.run(0, 0)
  const scratch = storage.get('cloth.scratch')!
  const integrated = scratch.slice()
  // Zero rest lengths and unit separation give every active point a unit pull along X.
  scratch.fill(0)
  for (let index = 0; index < columns * rows; index++) scratch[index * 4] = colour(index)
  constrain()
  const constrained = storage.get('cloth.oldPlaces')!
  for (let index = 0; index < columns * rows; index++) {
    const row = Math.floor(index / columns),
      column = index % columns
    const depth = { left: column, right: columns - 1 - column, top: row, bottom: rows - 1 - row }[pinned]
    const count = pinned === 'left' || pinned === 'right' ? columns : rows
    const { damping, stiffness } = rowResponse(sheet, depth, count)
    assert(Math.abs(integrated[index * 4]! - (1 - damping)) < 1e-6)
    if (colour(index) === 0) assert(Math.abs(constrained[index * 4]! - stiffness) < 1e-6, pinned + ' depth ' + depth)
  }
}
edges.length = 0
const free = simulate(0)
for (let round = 1; round <= 8; round++) {
  const neighbours = edges.filter(([p]) => p === round)
  assert(neighbours.length > 0)
  for (const [, self, other] of neighbours) {
    assert.equal(colour(self), (round - 1) % 2)
    assert.notEqual(colour(self), colour(other))
    assert([1, columns].includes(Math.abs(self - other)))
  }
}
assert(free.slice(0, columns * 4).every((n) => n === 0))
assert(Math.abs(free.at(-3)! + 9.81 * secondsFromTicks(1) ** 2) < 1e-6)
assert(free.at(-2)! > 0)
const falling = simulate(0, [], 2)
assert(Math.abs(falling.at(-3)! / free.at(-3)! - (3 - skirt.damping)) < 0.001)
assert(Math.abs(simulate(1)[4 * columns + 1]!) < Math.abs(free[4 * columns + 1]!))
const centre = { x: 0, y: -0.3, z: 0.32 }
for (const shape of ['ball', 'capsule', 'plane'] as const) {
  const surface: ClothCollider =
    shape === 'plane'
      ? { shape, normal3D: { x: 0, y: 1, z: 0 }, offset3D: centre }
      : { shape, radius: 0.08, offset3D: centre, tail3D: { ...centre, z: 0.6 } }
  const offsets = simulate(1, [surface])
  for (let i = 0; i < rows * columns; i++) {
    const [x, y, z] = [0, 1, 2].map((axis) => rest[i * 4 + axis]! + offsets[i * 4 + axis]!) as [number, number, number]
    const dz = z - (shape === 'capsule' ? clamp(z, centre.z, 0.6) : centre.z)
    assert(shape === 'plane' ? y >= centre.y - 1e-6 : x * x + (y - centre.y) ** 2 + dz * dz >= 0.08 ** 2 - 1e-7)
  }
}

for (const shape of ['ball', 'capsule'] as const) {
  for (const radius of [-1, Infinity, NaN]) {
    const offset3D = { x: 0, y: 1, z: 0 }
    const collider: ClothCollider = { shape, radius, offset3D, tail3D: { ...offset3D, z: 1 } }
    assert.deepEqual(simulate(0, [collider]), free)
  }
}
assert.deepEqual(simulate(0, [{ shape: 'plane', normal3D: { x: 0, y: Infinity, z: 0 } }]), free)

const floor: ClothCollider = { shape: 'plane', normal3D: { x: 0, y: 1, z: 0 } }
const distant: ClothCollider = { shape: 'ball', radius: 0.1, offset3D: { x: 10, y: 10, z: 10 } }
const sixteen = Array.from({ length: 16 }, () => distant)
assert.deepEqual(simulate(0, [...sixteen, floor]), free)
assert.notDeepEqual(simulate(0, [floor, ...sixteen]), free)

const ground: ClothCollider = { shape: 'plane', normal3D: { x: 0, y: 1, z: 0 }, offset3D: centre }
const ball: ClothCollider = { shape: 'ball', radius: 0.08, offset3D: { ...centre, x: 0.04, y: -0.28 } }
const contact = simulate(1, [ground, ball])
const hem = ((rows - 1) * columns + 2) * 4
const y = rest[hem + 1]! + contact[hem + 1]!
assert(y >= centre.y - 0.00001, 'a later contact pushed the hem through the ground')

const { sheetNode } = await import('../src/sheet/node.ts')
function drape(
  api: 'webgpu' | 'webgl2',
  wind: number | import('@automataframework/core').Vector3D,
  speed: number,
  sceneCount?: number,
) {
  const sheet = { ...flag, pinned: 'top' } as const
  const copy = figure(sheet)
  const posed = new Float32Array([...bones, ...bones])
  posed[15] = 1
  if (sceneCount !== undefined)
    Object.assign(copy, {
      order: [0, 1],
      colliders: [distant],
      bodyColliders: [
        { shape: 'capsule', joint: 1, radius: 0.045, offset3D: [-0.98, -0.3, -0.1], tail3D: [-0.98, -0.3, 0.1] },
      ],
    })
  const scene = sixteen.slice(0, sceneCount ?? 0)
  const air = new Value([0, 0, 0])
  let node!: RenderNode
  const sheets = sheetNode({
    addFigureNode(renderNode) {
      node = renderNode
      const globalUniforms = {
        declare() {},
        node: () => air,
        set: (_name: string, values: number[]) => air.values.splice(0, 3, ...values),
      }
      return {
        owner: { ...owner, gpu: { api }, globalUniforms } as unknown as RenderOwner,
        quality: () => 'medium',
        wind: () => ({ direction: 0, speed }),
      }
    },
  })
  const panel = sheets.panel(copy, sheet)
  const offsets = new Float32Array(copy.springs.length * 3)
  for (let tick = 0; tick < 30; tick++) {
    sheets.begin()
    panel(posed, tick, offsets, () => wind, false, scene)
    posed[15] = 2
    node.update!({ quality: 'medium' } as FrameView3D)
    posed[15] = 1
  }
  const storage = sheets.storage(copy)
  assert.equal(!!storage, api === 'webgpu')
  const data = storage?.attribute.array ?? offsets
  const stride = storage ? 4 : 3
  return copy.springs.map(({ position }, i) => ({
    x: position[0] + data[i * stride]!,
    y: position[1] + data[i * stride + 1]!,
    z: position[2] + data[i * stride + 2]!,
  }))
}

const gap = (point: { x: number; y: number }) => Math.hypot(point.x - 0.02, point.y + 0.3) - 0.045
const corner = (rows - 1) * columns
for (const api of ['webgpu', 'webgl2'] as const) {
  assert.deepEqual(drape(api, 12, 0), drape(api, { x: 12, y: 0, z: 0 }, 0))
  assert(drape(api, { x: 0, y: 0, z: -12 }, 0)[corner]!.z < -0.01)
  assert(gap(drape(api, 0, 0, 14)[corner]!) >= 0, api + ' missed the sixteenth collider')
  assert(gap(drape(api, 0, 0, 15)[corner]!) < 0, api + ' used more than sixteen colliders')
}

for (const [wind, speed] of [
  [12, 0],
  [0, 2],
] as const) {
  const compute = drape('webgpu', wind, speed)
  const chains = drape('webgl2', wind, speed)
  for (let i = columns; i < compute.length; i++) {
    const angles = [compute, chains].map((points) => {
      const point = points[i]!,
        parent = points[i - columns]!,
        pin = points[i % columns]!
      assert(point.x > parent.x && point.y < parent.y, 'each row hangs downwind')
      return (Math.atan2(point.x - pin.x, pin.y - point.y) * 180) / Math.PI
    })
    if (i >= (rows - 1) * columns) {
      for (const angle of angles) assert(angle > 5 && angle < 35, 'hem deflection in degrees: ' + angle)
    }
    assert(Math.abs(angles[0]! - angles[1]!) < 6, 'row deflections in degrees: ' + angles)
  }
}
