import { expect, test } from 'bun:test'
import { boneRows, type ClothCollider, type SecondaryFigure } from '@automataframework/3d'
import { compose } from '@automataframework/3d/scene'
import { springbone } from '../src/chains/springbone.ts'
import { poseBodyColliders, resolveCollider } from '../src/colliders.ts'

const origin = { x: 0, y: 0, z: 0 }
const bind = compose(origin)
const joint = {
  name: 'tail',
  parent: -1,
  bind,
  inverseBind: bind,
  position3D: origin,
  rotation3D: { ...origin, w: 1 },
  scale3D: { x: 1, y: 1, z: 1 },
}
function strand(changes: Partial<SecondaryFigure> = {}): SecondaryFigure {
  const root: SecondaryFigure['springs'][number] = {
    kind: 'spring',
    region: 'hair',
    pinned: true,
    parent: -1,
    position: [0, 0, 0],
    weights: [1, 0, 0, 0],
    joints: [0, 0, 0, 0],
  }
  return {
    owner: 1,
    order: [0],
    rig: { joints: [joint] },
    springs: [root, { ...root, pinned: false, parent: 0, position: [0, -0.2, 0] }],
    chains: [],
    colliders: [],
    lessMotion: false,
    ...changes,
  }
}
function run(changes: Partial<SecondaryFigure> = {}, wind: (tick: number) => number = () => 0) {
  const figure = strand(changes)
  const provider = springbone(wind, () => {})
  const sample = (tick: number, angle = 0) => {
    const bones = boneRows([0], [...compose(origin, { x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) })])
    const offsets = new Float32Array(6)
    provider.step(figure, bones, tick, offsets)
    expect(Array.from(offsets.subarray(0, 3))).toEqual([0, 0, 0])
    return { offsets, bones, x: offsets[3]!, y: offsets[4]! }
  }
  sample(0)
  return { sample, provider, figure }
}
function capture() {
  const { sample } = run()
  return Array.from({ length: 90 }, (_, tick) => sample(tick + 1, 0.6).x)
}
test('hair swings after a turn, settles and repeats at equal ticks', () => {
  const first = capture()
  expect(first[0]!).toBeLessThan(-0.05)
  expect(Math.max(...first)).toBeGreaterThan(0)
  expect(Math.abs(first.at(-1)!)).toBeLessThan(0.005)
  expect(capture()).toEqual(first)
})
test('a repeated tick holds, eight ticks catch up and larger gaps or rewinds reset', () => {
  const { sample } = run()
  const single = run().sample
  for (let tick = 1; tick < 8; tick++) single(tick, 0.5)
  const expected = single(8, 0.5)
  expect(sample(8, 0.5)).toEqual(expected)
  expect(sample(8, 0.5)).toEqual(expected)
  expect(sample(17).offsets).toEqual(new Float32Array(6))
  expect(sample(2, 0.6).offsets).toEqual(new Float32Array(6))
})
for (const mode of ['lessMotion', 'cloth:motion off'])
  test(mode + ' settles within four ticks', () => {
    const { sample, provider } = run({ lessMotion: mode === 'lessMotion' }, () => 3)
    provider.prepare([], mode === 'lessMotion')
    const fourth = sample(4, 0.7)
    expect(Math.abs(fourth.x - sample(5, 0.7).x)).toBeLessThan(0.00001)
    expect(Math.abs(fourth.x)).toBeLessThan(0.001)
    expect(fourth.x).not.toBe(0)
  })
const center = { x: -0.026, y: -0.2, z: 0 }
const obstacles: ClothCollider[] = [
  { shape: 'ball', offset3D: center, radius: 0.045 },
  { shape: 'capsule', offset3D: { ...center, z: -0.1 }, tail3D: { ...center, z: 0.1 }, radius: 0.045 },
  { shape: 'plane', offset3D: { ...origin, x: 0.019 }, normal3D: { ...origin, x: 1 } },
]
for (const obstacle of obstacles)
  test(obstacle.shape + ' clears a swinging tip', () => {
    const { sample } = run({ colliders: [obstacle] })
    for (let tick = 1; tick <= 12; tick++) {
      const { x, y } = sample(tick)
      const clearance = obstacle.shape === 'plane' ? x - 0.019 : Math.hypot(x - center.x, y) - obstacle.radius
      expect(clearance).toBeGreaterThan(-0.0001)
    }
  })
test('body capsules rotate with the current bone row and use the largest column scale', () => {
  const figure = strand({
    bodyColliders: [
      {
        shape: 'capsule',
        joint: 1,
        radius: 0.125,
        offset3D: [1, 0, 0],
        tail3D: [1, 1, 0],
      },
    ],
  })
  const rows = boneRows([0, 1], [...bind, ...bind])
  expect(poseBodyColliders(figure, rows)[0]).toMatchObject({ radius: 0.125, offset3D: { x: 1, y: 0, z: 0 } })
  rows.set([3, -2, 0, 2, 4, 1.5, 0, 3, 0, 0, 2, 4], 12)
  expect(poseBodyColliders(figure, rows)).toEqual([
    {
      shape: 'capsule',
      radius: 0.625,
      offset3D: { x: 5, y: 7, z: 4 },
      tail3D: { x: 3, y: 8.5, z: 4 },
    },
  ])
})

test('a tip on the capsule axis has a finite escape direction', () => {
  const { sample } = run({
    bodyColliders: [{ shape: 'capsule', joint: 0, radius: 0.045, offset3D: [0, -0.2, -0.1], tail3D: [0, -0.2, 0.1] }],
  })
  const { x, y } = sample(1)
  expect(Math.hypot(x, y)).toBeGreaterThanOrEqual(0.045)
})

for (const radius of [NaN, Infinity])
  test('a ball with radius ' + radius + ' leaves the spring tip unchanged', () => {
    const { sample } = run({ colliders: [{ shape: 'ball', offset3D: center, radius }] })
    expect(sample(1).offsets).toEqual(run().sample(1).offsets)
  })

test('an undefined contact distance leaves the spring tip unchanged', () => {
  const { sample } = run({ colliders: [{ shape: 'ball', offset3D: { ...center, x: NaN }, radius: 0.045 }] })
  expect(sample(1).offsets).toEqual(run().sample(1).offsets)
})

test('a tip at the center of a ball escapes with finite offsets', () => {
  const { sample } = run({ colliders: [{ shape: 'ball', offset3D: { ...origin, y: -0.2 }, radius: 0.045 }] })
  const { offsets } = sample(1)
  expect(offsets.every(Number.isFinite)).toBe(true)
  expect(Math.hypot(...offsets.subarray(3))).toBeGreaterThanOrEqual(0.045)
})

test.each([1, 2])('a body joint moved after tick 1 clears the hair tip at tick %i', (tick) => {
  const figure = strand({
    bodyColliders: [
      {
        shape: 'capsule',
        joint: 1,
        radius: 0.045,
        offset3D: [-0.2, 0.026, -0.1],
        tail3D: [-0.2, 0.026, 0.1],
      },
    ],
  })
  const motion = springbone(
    () => 0,
    () => {},
  )
  const offsets = new Float32Array(6)
  const rows = boneRows([0, 1], [...bind, ...bind])
  motion.step(figure, rows, 0, offsets)
  motion.step(figure, rows, 1, offsets)
  expect(offsets[3]).toBe(0)
  rows.set([0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0], 12)
  motion.step(figure, rows, tick, offsets)
  expect(Math.hypot(offsets[3]! - center.x, offsets[4]!)).toBeGreaterThanOrEqual(0.045)
})

test('socket poses transform capsule ends and rotate plane normals without translating them', () => {
  const root = [...compose({ x: 2, y: 3, z: 4 }, { x: 0, y: 0, z: 1, w: 0 })]
  const result = resolveCollider(obstacles[1]!, root)
  expect(result).toMatchObject({ offset3D: { x: 2.026, y: 3.2, z: 3.9 }, tail3D: { x: 2.026, y: 3.2, z: 4.1 } })
  expect(resolveCollider(obstacles[2]!, root)).toMatchObject({ normal3D: { x: -1, y: 0, z: 0 } })
})
test('socket scale uses the largest axis for a round collider', () => {
  const root = [...compose(origin, joint.rotation3D, { x: 2, y: 4, z: 3 })]
  expect(resolveCollider({ shape: 'ball', radius: 0.125 }, root)).toMatchObject({ radius: 0.5 })
})
test('a springBone modifier rotates only the drawn rows, even without a garment', () => {
  const { sample } = run({ springs: [], chains: [{ joints: ['tail'], stiffness: 1, damping: 0.3, gravity: 0 }] })
  const { bones, offsets } = sample(1, 0.6)
  expect(Math.abs(bones[1]!)).toBeLessThan(0.4)
  expect(offsets).toEqual(new Float32Array(6))
})
test('spring weights stay between the original pose and full rotation', () => {
  const chain = { joints: ['tail'], stiffness: 1, damping: 0.3, gravity: 0 }
  const draw = (weight: number) => run({ springs: [], chains: [{ ...chain, weight }] }).sample(1, 0.6).bones
  expect(draw(0)).not.toEqual(draw(1))
  expect(draw(2)).toEqual(draw(1))
  expect(draw(-1)).toEqual(draw(0))
})
