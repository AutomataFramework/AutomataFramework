import { expect, test, spyOn } from 'bun:test'
import { takeSounds, takeCheckpoint, takeFeedback, type SimulationHost } from '@automataframework/core'
import * as lifePiece from '@automataframework/extensions/life'
import { updateLevels } from '@automataframework/extensions/levels'
import { finalDone, goalStatus } from '@automataframework/extensions/goals'
import { bodyPosition3D, bodyVelocity3D, placeBody3D, worldQuery3D, touches3D } from '@automataframework/physics'
import { fairGrow } from '../../../src/index.ts'
import { appearAt, updateWorldPlay } from '../../../src/play.ts'
import { goals } from '../../fixtures/play-room/game.ts'
import { run } from '../../fixtures/play-room/run.ts'

const position = (own: SimulationHost) => bodyPosition3D(own, 'player')
test('PHY-43 a fall returns on tick 36 with sixty protected ticks', () => {
  run((room) => {
    const { own } = room
    const { play, life, capsule, state, advance, enter } = room
    enter('flag')
    placeBody3D(own, 'player', { x: 9, y: -2, z: 0 })
    advance(35)
    expect(position(own).y).toBeLessThan(-2)
    advance(1)
    expect(position(own).x).toBe(0)
    expect(position(own).y).toBeCloseTo(1.1, 2)
    expect(capsule).toMatchObject({ supported: false, lastSupportTick: Number.MIN_SAFE_INTEGER, ignoreSupportUntil: 0 })
    expect(life.deaths).toBe(0)
    expect(play.appearedAt).toBe(state.tick - 1)
    advance(1, 'spikes')
    const landing = { position3D: position(own), tick: state.tick, drop: 4, speed: 10, ground: 'stone' }
    for (let offset = 1; offset <= 60; offset++) {
      capsule.landed = { ...landing, tick: play.appearedAt + offset }
      updateWorldPlay(room.simulation, play, { tick: capsule.landed.tick }, { ...room, goals })
      expect(life.health.now).toBe(offset === 60 ? 5 : 6)
      expect(!!capsule.landed).toBe(offset === 60)
    }
  })
})
test('PHY-44 the smaller gravity wins and normal jumps return outside', () => {
  run(({ own, advance, enter, capsule }) => {
    function jump() {
      advance(6)
      advance(1, 'jump')
      let peak = 0
      for (let index = 0; index < 150; index++) {
        advance(1)
        peak = Math.max(peak, position(own).y - 1.1)
      }
      return peak
    }
    const normal = jump()
    enter('light')
    expect(jump()).toBeGreaterThan(2 * normal)
    placeBody3D(own, 'player', { x: -3.5, y: 1.1, z: -2 })
    advance(2)
    expect(capsule).toMatchObject({ gravityScale: 0.2 })
    enter('flag')
    expect(jump()).toBeCloseTo(normal, 2)
  })
})
test('PHY-45 danger and death use the life extension', () => {
  const hurt = spyOn(lifePiece, 'hurt'),
    kill = spyOn(lifePiece, 'kill')
  try {
    run(({ life, enter, advance }) => {
      enter('spikes')
      advance(59)
      expect(life.health.now).toBe(5)
      expect(hurt).toHaveBeenCalledTimes(60)
      advance(1)
      expect(life.health.now).toBe(4)
      enter('pit')
      expect(kill).toHaveBeenCalledTimes(1)
      expect(life.deaths).toBe(1)
    })
  } finally {
    hurt.mockRestore()
    kill.mockRestore()
  }
})
test('PHY-46 a new checkpoint marks a save and sounds only once', () => {
  run(({ simulation, enter, life, advance }) => {
    enter('flag')
    expect(takeCheckpoint(simulation)).toBe(true)
    expect(takeSounds(simulation)).toMatchObject([{ id: 'checkpoint', options: { position3D: { x: 0, z: 0 } } }])
    advance(5)
    enter('light')
    enter('flag')
    expect(takeCheckpoint(simulation)).toBe(false)
    expect(takeSounds(simulation)).toEqual([])
    enter('second')
    expect(takeCheckpoint(simulation)).toBe(true)
    expect(life.respawn.position2D).toEqual({ x: 1, y: -5 })
  })
})
test('PHY-47 the level transition owns the door cooldown', () => {
  run(({ simulation, enter, levels, state, advance }) => {
    enter('exit')
    expect(levels.queue).toHaveLength(1)
    updateLevels(simulation, state, levels)
    advance(42)
    updateLevels(simulation, state, levels)
    enter('flag')
    enter('exit')
    expect(levels.queue).toHaveLength(0)
    advance(56)
    enter('flag')
    enter('exit')
    expect(levels.queue).toHaveLength(1)
  })
})
test('PHY-48 starts face the camera and require solid ground', () => {
  run(({ own, simulation, scene, capsule, play, advance }) => {
    const appear = (name: string) =>
      appearAt(simulation, play, capsule, scene, name, worldQuery3D(own), 0, { x: 3, y: 8, z: 0 })
    advance(4)
    expect(capsule.supported).toBe(true)
    expect(appear('start')).toBe(true)
    expect(capsule).toMatchObject({ supported: false, lastSupportTick: Number.MIN_SAFE_INTEGER })
    expect(capsule.facing3D).toEqual({ x: 1, y: 0, z: 0 })
    expect(position(own).y).toBeCloseTo(1.1)
    expect(bodyVelocity3D(own, 'player').y).toBe(0)
    advance(4)
    expect(capsule.grounded).toBe(true)
    expect(capsule.landed).toBeNull()
    expect(capsule.facing3D).toEqual({ x: 1, y: 0, z: 0 })
    advance(1, 'jump')
    expect(capsule.ignoreSupportUntil).toBeGreaterThan(0)
    expect(appear('start')).toBe(true)
    expect(capsule.ignoreSupportUntil).toBe(0)
    advance(1)
    expect(capsule.supported).toBe(true)
    const before = position(own)
    expect(appear('void')).toBe(false)
    expect(position(own)).toEqual(before)
  })
})
test('PHY-49 completed goals survive loading without a second event', () => {
  run(({ simulation, enter, memory, reload }) => {
    enter('roof')
    expect(goalStatus(goals, memory, 'reach')).toBe('done')
    enter('escape')
    expect(finalDone(goals, memory)).toBe(true)
    const { memory: restored } = reload()
    expect(finalDone(goals, restored)).toBe(true)
    takeFeedback(simulation)
    enter('roof')
    enter('escape')
    expect(takeFeedback(simulation)).toEqual([])
    expect(finalDone(goals, restored)).toBe(true)
  })
})
test('PHY-51 fair sensors spare a capsule brushing the drawn edge', () => {
  run(({ own, advance, life, scene }) => {
    const spikes = scene.objects.find((item) => item.id === 'spikes')!
    expect(fairGrow(spikes)).toBe(0.9)
    expect(fairGrow(scene.objects.find((item) => item.id === 'flag')!)).toBe(1.1)
    expect(fairGrow({ ...spikes, components: { area3D: { kind: 'danger', amount: 1, fair: 2 } } })).toBe(2)
    placeBody3D(own, 'player', { x: -0.22, y: 1.1, z: -2 })
    advance(2)
    expect(life.health.now).toBe(6)
    placeBody3D(own, 'player', { x: -0.26, y: 1.1, z: -2 })
    advance(1)
    expect(touches3D(own)).toContainEqual({ area: 'spikes', body: 'player', phase: 'enter' })
  })
})
