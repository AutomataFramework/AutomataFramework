import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { add3D, distance3D, length3D, scale3D, secondsFromTicks } from '@automataframework/core'
import { steer, type Steered } from '@automataframework/worlds'
import { crossSquare } from './square.ts'

const seconds = secondsFromTicks(1)
const point = (x: number, z = 0) => ({ x, y: 0, z })
function walker(id: string, x = 0, z = 0): Steered {
  return { id, position3D: point(x, z), velocity3D: point(0), radius: 0.25, wish3D: point(2), most: 2 }
}

test('32 walkers swap sides without contact and replay all 1200 ticks on Node and Bun', () => {
  const script = "import { crossSquare } from './square.ts'; console.log(JSON.stringify(crossSquare(false)))"
  const node = execFileSync('node', ['--input-type=module', '-e', script], {
    cwd: import.meta.dirname,
    encoding: 'utf8',
  })
  const replay = crossSquare(true)
  expect(replay).toEqual(JSON.parse(node))
  expect(replay.arrived).toBe(32)
  expect(replay.hashes).toHaveLength(1200)
  expect(replay.hashes[239]).toBe('0fc9ad29b3808dac')
  expect(replay.hashes.at(-1)).toBe('3ca1f34d0f9f45c7')
}, 60000)

test('a single snapshot gives the same velocity per id in either order', () => {
  const group = [walker('one'), walker('two', 1), walker('three', 0, 1)]
  const fixed = [walker('post', 2, 1), walker('tree', -1, 0)]
  const before = structuredClone(group)
  const velocities = steer(group, fixed, seconds)
  expect(velocities).toEqual(steer(group.toReversed(), fixed.toReversed(), seconds).toReversed())
  expect(group).toEqual(before)
  expect(velocities[0]!.x).toBeLessThan(velocities[1]!.x)
})

test('only the nearest eight within four metres count, breaking ties by code unit', () => {
  const behind = Array.from({ length: 7 }, (_, index) => walker(String(index), -0.8, index / 20))
  const first = walker('Z', -1)
  const last = walker('a', 1)
  const subject = walker('subject')
  const move = (others: Steered[]) => steer([subject, ...others], [], seconds)[0]!.x
  expect(move([last, ...behind, first])).toBe(2)
  expect(move([first, ...behind, last])).toBe(2)
  expect(move([last, ...behind, walker('Z', -1.01)])).toBeLessThan(2)
  expect(move([{ ...last, position3D: { x: 4, y: 10, z: 0 }, radius: 3 }])).toBeLessThan(2)
  expect(move([{ ...walker('far', 4.01), radius: 3 }])).toBe(2)
})

test('the closest allowed velocity respects the speed disk and both obstacle planes', () => {
  const subject = { ...walker('guide'), wish3D: point(3, 4) }
  expect(steer([subject], [], seconds)[0]!.x).toBeCloseTo(1.2)
  const post = walker('post', 1)
  const slide = steer([subject], [post], seconds)[0]!
  expect(slide.x).toBeCloseTo(1)
  expect(slide.z).toBeCloseTo(Math.sqrt(3))
  expect(steer([subject], [post, walker('wall', 0, 1)], seconds)).toEqual([point(1, 1)])
})

test('a walker passes a round obstacle directly in its path', () => {
  const actor = { ...walker('guide', -3) }
  const post = { position3D: point(0), radius: 0.75 }
  for (let tick = 0; tick < 240; tick++) {
    const velocity3D = steer([actor], [post], seconds)[0]!
    const position3D = add3D(actor.position3D, scale3D(velocity3D, seconds))
    expect(distance3D(position3D, post.position3D)).toBeGreaterThanOrEqual(0.99)
    actor.position3D = position3D
    actor.velocity3D = velocity3D
  }
  expect(actor.position3D.x).toBeGreaterThan(3)
})

test('invalid ticks and inputs stop safely and impossible constraints stay bounded', () => {
  const actor = walker('guide')
  for (const duration of [0, -1, Infinity, NaN]) expect(steer([actor], [], duration)).toEqual([point(0)])
  for (const invalid of [
    { most: 0 },
    { radius: -1 },
    { wish3D: point(NaN) },
    { velocity3D: point(Infinity) },
    { most: Infinity },
    { position3D: point(NaN) },
  ]) {
    expect(steer([{ ...actor, ...invalid }], [], seconds)).toEqual([point(0)])
  }
  const trapped = [actor, walker('overlap')]
  const [one, two] = steer(trapped, [], seconds)
  expect(one!.x).toBe(-actor.most)
  expect(two!.x).toBe(actor.most)
  for (const velocity of steer(trapped, [walker('left', -0.1), walker('right', 0.1)], seconds)) {
    expect(length3D(velocity)).toBeLessThanOrEqual(actor.most)
  }
})
