import {
  defineGame,
  gameTick,
  createSimulationHost,
  hashState,
  serialize,
  restoreState,
  step,
  recordPlay,
  replayPlay,
  isDown,
  type Simulation,
} from '@automataframework/core'
import {
  addBody2D,
  addFloatingCapsule2D,
  loadPhysics2D,
  physicsModule2D,
  moveFloatingCapsule2D,
  type PhysicsEngine2D,
  type CharacterInput2D,
  type FloatingCapsule2D,
  type Movement2D,
} from '../../../src/2d.ts'

export function floor(simulation: Simulation, top = 0, oneWay = false) {
  addBody2D(
    simulation,
    'floor',
    { type: 'static', shapes: [{ shape: 'box', size2D: { x: 640, y: 2 }, oneWay, ground: 'stone' }] },
    { x: 0, y: top + 1 },
  )
}
export type Course = {
  mode?: 'sideView' | 'topDown'
  y?: number
  settings?: Pick<Movement2D, 'floating' | 'movement'>
  setup?: (simulation: Simulation) => void
  input?: (simulation: Simulation, tick: number) => Partial<CharacterInput2D>
}
export function course(
  engine: PhysicsEngine2D,
  { mode = 'sideView', y = -17.6, settings, setup = floor, input }: Course,
) {
  return defineGame<[], { capsule: FloatingCapsule2D; result: string }>({
    modules: [physicsModule2D(engine, () => (mode === 'topDown' ? { gravity2D: { x: 0, y: 0 } } : {}))],
    start(_, simulation) {
      setup(simulation)
      const capsule = addFloatingCapsule2D(
        simulation,
        'hero',
        { x: 0, y },
        { mode, ...(settings?.floating && { floating: settings.floating }) },
      )
      return { capsule, result: 'free' }
    },
    systems: {
      onTick: [
        (simulation) => {
          const tick = gameTick(simulation)
          const controls = {
            direction2D: { x: 0, y: 0 },
            jumpPressed: false,
            jumpHeld: false,
            dropDown: false,
            ...input?.(simulation, tick),
          }
          const game = simulation.state.game
          game.result = moveFloatingCapsule2D(simulation, game.capsule, controls, tick, settings?.movement)
        },
      ],
    },
  })
}

function inputs(tick: number) {
  const down = tick < 115 ? ['right'] : []
  if (tick === 42) down.push('jump')
  if (tick > 70 && tick < 110) down.push('up')
  return [{ down, sticks: {} }]
}

export async function replayCharacters() {
  const engine = await loadPhysics2D()
  return (['sideView', 'topDown'] as const).map((mode) => {
    const game = course(engine, {
      mode,
      setup(simulation) {
        if (mode === 'sideView') floor(simulation)
        addBody2D(
          simulation,
          'crate',
          {
            type: 'rigidbody',
            linearDamping: 5,
            lockRotation: true,
            shapes: [{ shape: 'box', size2D: { x: 16, y: 16 } }],
          },
          { x: 38, y: -15 },
        )
      },
      input(simulation) {
        const jump = isDown(simulation, 'jump')
        return {
          jumpHeld: jump,
          jumpPressed: jump,
          direction2D: { x: isDown(simulation, 'right') ? 1 : 0, y: isDown(simulation, 'up') ? -1 : 0 },
        }
      },
    })
    using own = createSimulationHost()
    const recording = recordPlay(game, { seed: 13, players: 1 }, undefined, own)
    const rollback = 60
    const end = 180
    let checkpoint
    for (let tick = 0; tick < end; tick++) {
      const state = recording.push(inputs(tick))
      if (tick + 1 === rollback) checkpoint = structuredClone(serialize(state))
    }
    const play = recording.finish()
    const restored = restoreState(checkpoint!, own)
    if (!restored.ok) throw Error(restored.missing)
    let state = restored.state
    for (let tick = rollback; tick < end; tick++) state = step(game, state, inputs(tick))
    const corrected = hashState(state)
    return { mode, hash: play.end.hash, corrected, replayed: replayPlay(game, play, own).same }
  })
}
