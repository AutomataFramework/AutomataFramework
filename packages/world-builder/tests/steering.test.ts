import { expect, test } from 'bun:test'
import { add3D, distance3D, scale3D, secondsFromTicks, type Vector3D } from '@automataframework/core'
import { steer } from '../../worlds/src/index.ts'
import { DEFAULT_QUERY_FILTER, type NavMesh } from 'navcat'
import { crowd } from 'navcat/blocks'
import yard from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import { compileSectors, type SectorsPlan } from '../src/index.ts'
import { bakeNavigationMesh3D } from '../src/navigation/mesh.ts'

const seconds = secondsFromTicks(1)
const radius = 0.3
const starts = [1, -1].map((direction) => ({
  id: String(direction),
  position3D: { x: 4 - 2 * direction, y: 0, z: 3 + 0.05 * direction },
  velocity3D: { x: 0, y: 0, z: 0 },
  wish3D: { x: direction, y: 0, z: 0 },
  radius,
  most: 1,
}))

function runtime() {
  const actors = structuredClone(starts)
  return () => {
    const velocities = steer(actors, [], seconds)
    for (const [index, actor] of actors.entries()) {
      actor.velocity3D = velocities[index]!
      actor.position3D = add3D(actor.position3D, scale3D(actor.velocity3D, seconds))
    }
    return actors.map((actor) => actor.position3D)
  }
}

function reference(mesh: NavMesh) {
  const group = crowd.create(radius)
  const agents = starts.map(({ position3D, wish3D, most }) => {
    const id = crowd.addAgent(group, mesh, [position3D.x, 0, position3D.z], {
      radius,
      height: 1.7,
      maxAcceleration: 2 / seconds,
      maxSpeed: most,
      collisionQueryRange: 4,
      separationWeight: 0,
      updateFlags: crowd.CrowdUpdateFlags.OBSTACLE_AVOIDANCE,
      queryFilter: DEFAULT_QUERY_FILTER,
    })
    if (!crowd.requestMoveVelocity(group, id, [wish3D.x, 0, wish3D.z])) throw Error('Missing crowd agent')
    return group.agents[id]!
  })
  return () => {
    crowd.update(group, mesh, seconds)
    return agents.map(({ position }) => ({ x: position[0], y: 0, z: position[2] }))
  }
}

function measure(update: () => Vector3D[]) {
  const previous = starts.map(({ position3D }) => position3D)
  const velocities = starts.map(({ velocity3D }) => velocity3D)
  let change = 0
  let milliseconds = 0
  for (let tick = 0; tick < 240; tick++) {
    const start = performance.now()
    const positions = update()
    milliseconds += performance.now() - start
    for (const [index, position] of positions.entries()) {
      const last = previous[index]!
      const velocity = { x: (position.x - last.x) / seconds, y: 0, z: (position.z - last.z) / seconds }
      change += distance3D(velocity, velocities[index]!)
      velocities[index] = velocity
      previous[index] = position
    }
  }
  expect(previous[0]!.x).toBeGreaterThan(4)
  expect(previous[1]!.x).toBeLessThan(4)
  expect(Number.isFinite(change)).toBe(true)
  return { milliseconds, meanVelocityChange: change / (240 * starts.length) }
}

test('compare crowd update time and smoothness as two walkers pass in the yard', () => {
  const plan = compileSectors(yard as SectorsPlan)
  if (!plan.ok) throw Error('Invalid yard')
  const { mesh } = bakeNavigationMesh3D(plan.value)
  const runs = Array.from({ length: 5 }, () => ({ steer: measure(runtime()), navcat: measure(reference(mesh)) }))
  console.log('Two walkers, 240 ticks, mean velocity change in m/s per tick', JSON.stringify(runs))
})
