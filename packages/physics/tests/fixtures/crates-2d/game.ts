import type { Tilemap2D } from '@automataframework/2d'
import {
  createSimulationHost,
  defineGame,
  hashState,
  isDown,
  recordPlay,
  replayPlay,
  createRollbackSession,
} from '@automataframework/core'
import {
  addBody2D,
  addTilemapColliders2D,
  loadPhysics2D,
  physicsModule2D,
  setBodyVelocity2D,
  type PhysicsEngine2D,
} from '../../../src/2d.ts'

export function floor(): Tilemap2D {
  const left = Array<number>(1024).fill(0),
    right = Array<number>(1024).fill(0)
  left.fill(1, 0, 32)
  right.fill(1, 0, 8)
  return {
    id: 'yard',
    kind: 'tilemap2D',
    format: 1,
    tileSize: 16,
    tiles: 'stone',
    solid: { 1: 'solid' },
    layers: [{ id: 'path', blocks: { '1,0': right, '0,0': left } }],
  }
}
export function crates(engine: PhysicsEngine2D) {
  return defineGame({
    modules: [physicsModule2D(engine)],
    start(_, simulation) {
      addTilemapColliders2D(simulation, floor(), { ground: 'stone' })
      for (let index = 0; index < 3; index++)
        addBody2D(
          simulation,
          'crate' + index,
          {
            type: 'rigidbody',
            lockRotation: true,
            linearDamping: 0.25,
            angularDamping: 0.75,
            shapes: [{ shape: 'box', size2D: { x: 16, y: 16 } }],
          },
          { x: 80, y: -32 - index * 20 },
        )
      addBody2D(
        simulation,
        'ledge',
        { type: 'static', shapes: [{ shape: 'box', size2D: { x: 16, y: 1 }, oneWay: true }] },
        { x: 240, y: -48 },
      )
      return {}
    },
    systems: {
      onTick: [
        (simulation) => {
          if (isDown(simulation, 'push', 1)) setBodyVelocity2D(simulation, 'crate2', { x: 2, y: 0 })
        },
      ],
    },
  })
}
export async function replayCrates() {
  const game = crates(await loadPhysics2D())
  const start = { seed: 17, players: 2 }
  const idle = { down: [], sticks: {} },
    push = { down: ['push'], sticks: {} }
  const own = createSimulationHost()
  const session = createRollbackSession(game, start, { place: 0 })
  try {
    const recording = recordPlay(game, start, undefined, own)
    for (let tick = 0; tick < 150; tick++) {
      recording.push([idle, tick === 30 ? push : idle])
      if (tick !== 30) session.receive({ type: 'inputs', place: 1, from: tick, at: tick, list: [idle] })
      if (tick === 39) session.receive({ type: 'inputs', place: 1, from: 30, at: 30, list: [push] })
      session.advance(() => idle)
    }
    const play = recording.finish()
    return {
      hash: play.end.hash,
      replayed: replayPlay(game, play, own).same,
      corrected: hashState(session.state),
      rollbacks: session.rollbacks,
    }
  } finally {
    session.context.destroy()
    own.destroy()
  }
}
