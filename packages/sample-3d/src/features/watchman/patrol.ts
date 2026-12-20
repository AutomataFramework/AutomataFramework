import {
  content,
  length3D,
  createRuleManager,
  hitMark,
  normalize3D,
  playSound,
  subtract3D,
  ticksPerSecond,
  type RuleMemory,
  type Vector3D,
} from '@automataframework/core'
import { createBrainRunner, type BrainFile, type BrainState } from '@automataframework/extensions/brains'
import { createWalk, type Blockers } from '@automataframework/extensions/paths'
import { worldQuery3D, bodyVelocity3D } from '@automataframework/physics'
import { createPathMap3D, registerWalkAction3D, sees3D, hears3D, senseFacts3D } from '@automataframework/worlds'
import type { Harbour } from '../world/harbour.ts'

const points = [
  { id: 'yard', x: -3, z: -21 },
  { id: 'west', x: -3, z: -24 },
  { id: 'gate', x: 3, z: -24 },
  { id: 'east', x: 3, z: -21 },
]
const map = createPathMap3D(
  {
    format: 1,
    kind: 'paths',
    id: 'patrol',
    graph: {
      places: points.map(({ id, x, z }) => ({ id, position2D: { x, y: z } })),
      edges: [
        { from: 'yard', to: 'gate', cost: 7, blocker: 'gate' },
        ...points.map(({ id }, index) => ({
          from: id,
          to: points[(index + 1) % points.length]!.id,
          cost: 4,
          oneWay: true as const,
        })),
      ],
    },
  },
  points.map(({ x, z }) => ({ x, y: 1, z })),
)
export function watchman() {
  const brain: BrainState = { stack: [], path: [], waitUntil: 0 }
  return { brain, walk: createWalk(), position3D: { ...map.positions3D[0]! }, facing3D: { x: 0, y: 0, z: -1 } }
}
type Guard = ReturnType<typeof watchman>
type Patrol = { watchman: Guard; blockers: Blockers; memory: RuleMemory }
const runner = createBrainRunner(createRuleManager<Patrol>())
registerWalkAction3D(runner, ({ watchman: guard, blockers }) => ({ ...guard, map, blockers, speed: 1.5 }))
export function patrol(game: Patrol, tick: number) {
  const { watchman: guard, memory } = game
  const previous = { ...guard.position3D }
  runner.update({ tick }, guard.brain, content<BrainFile>('brains'), memory, game, false)
  const delta = subtract3D(guard.position3D, previous)
  if (delta.x || delta.z) guard.facing3D = normalize3D(delta)
  if (tick % 24 === 0)
    playSound('step', {
      position3D: guard.position3D,
      mark: 'watchman',
      markKind: 'steps',
      danger: true,
      reach: { near: 3, far: 45 },
    })
}
const shadeRange = 2
export function visible(world: Harbour, guard: Guard, target: Vector3D) {
  const query = worldQuery3D()
  const shade = query
    .areasAt(target)
    .some((id) => world.scene.objects.find((item) => item.id === id)?.tags?.includes('shade'))
  const sight: typeof query.sight = (from, to) => query.sight(from, to, { skip: ['keeper'] })
  return sees3D({ sight }, guard.position3D, guard.facing3D, target, { range: shade ? shadeRange : 8, halfAngle: 0.56 })
}
export function spotted(world: Harbour, game: Patrol, target: Vector3D, tick: number, appearedAt: number) {
  const { watchman: guard, memory } = game
  const { position3D } = guard
  const velocity = bodyVelocity3D('keeper')
  const hears = length3D({ ...velocity, y: 0 }) > 3 && hears3D(worldQuery3D(), position3D, target, 6)
  const seen = tick - appearedAt >= ticksPerSecond && visible(world, guard, target)
  senseFacts3D(memory, 'brains', seen, hears)
  if (seen) {
    playSound('call', { position3D, mark: 'stop', markKind: 'voice', danger: true })
    hitMark(position3D)
  }
  return seen
}
