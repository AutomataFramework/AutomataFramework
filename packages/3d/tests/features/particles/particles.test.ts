import { expect, test } from 'bun:test'
import {
  createRuleManager,
  createRuleMemory,
  hashState,
  newState,
  restoreState,
  serialize,
  dot3D,
  normalize3D,
} from '@automataframework/core'
import {
  createEffects3D,
  playEffect3D,
  stepEffects3D,
  stopEffect3D,
  particlesAt3D,
  readEffects3D,
  registerEffectAction3D,
  resolveScene3D,
  type Effects3D,
} from '../../../src/scene.ts'
import { effects } from '../../fixtures/effects/effects.ts'

const settings = readEffects3D({ effects })
const sparks = settings.particles.sparks!
settings.particles.train = { ...sparks, repeat: 0.75 }
const origin = { position3D: { x: 0, y: 0, z: 0 } }
const high = { quality: 3, motion: 0 } as const
const burst = createEffects3D()
playEffect3D(burst, settings, 0, 'sparks', origin)
const cue = burst.cues[0]!

test('BFY-15 cues snapshot placement and leave game dice alone', () => {
  const state = { seed: 42, game: createEffects3D() }
  const placement = { position3D: { x: 1, y: 2, z: 3 } }
  expect(playEffect3D(state.game, settings, 8, 'sparks', placement)).toBe(1)
  placement.position3D.x = 5
  expect(state.seed).toBe(42)
  expect(state.game).toEqual({
    count: 1,
    cues: [{ id: 1, tick: 8, seed: -1640531528, effect: 'sparks', position3D: { x: 1, y: 2, z: 3 } }],
  })
})

test('BFY-17 exact positions, even when sampling out of order into a reused array', () => {
  const into = particlesAt3D(sparks, cue, 0, high)
  for (const [tick, x, y, z] of [
    [30, -0.004459034856571021, 0.6344140748425731, -0.1943857151159803],
    [1, -0.00014863449521903405, 0.045313802494752434, -0.006479523837199343],
    [10, -0.0014863449521903406, 0.37813802494752435, -0.06479523837199344],
  ] as const) {
    expect(particlesAt3D(sparks, cue, tick, high, into)).toBe(into)
    expect(into).toEqual(particlesAt3D(sparks, cue, tick, high))
    expect(into[0]!.position3D).toEqual({ x, y, z })
  }
  expect(particlesAt3D(sparks, cue, 36, high, into)).toEqual([])
  expect(into).toEqual([])
})

test('BFY-18 gravity rotates with the cone and leaves the origin fixed', () => {
  const setting = { ...sparks, spread: 0, speed: { least: 2, most: 2 } }
  const rotated = { ...cue, position3D: { x: 4, y: 5, z: 6 }, rotation3D: { x: 1, y: 0, z: 0, w: 0 } }
  for (const tick of [0, 1, 15, 35]) {
    const age = tick / 60
    for (const particle of particlesAt3D(setting, rotated, tick, high)) {
      expect(particle.position3D.y).toBeCloseTo(5 - (2 * age - (6 * age * age) / 2), 12)
      expect(particle.size).toBe(sparks.size * (1 - age / sparks.life))
    }
  }
  const direction3D = { x: -2, y: 3, z: 7 }
  for (const { position3D } of particlesAt3D({ ...sparks, direction3D, gravity: 0, count: 256 }, cue, 20, high))
    expect(dot3D(normalize3D(position3D), normalize3D(direction3D))).toBeGreaterThanOrEqual(
      Math.cos((35 * Math.PI) / 180),
    )
})

test('BFY-19 and BFY-20 quality keeps prefixes and motion scales velocity and gravity together', () => {
  const setting = { ...sparks, count: 13 }
  const full = particlesAt3D(setting, cue, 15, high)
  expect(full).toHaveLength(13)
  for (const [quality, count] of [
    [1, 4],
    [2, 7],
  ] as const)
    expect(particlesAt3D(setting, cue, 15, { quality, motion: 0 })).toEqual(full.slice(0, count))
  const half = particlesAt3D(setting, cue, 15, { ...high, motion: 1 })
  full.forEach(({ position3D: { x, y, z } }, index) =>
    expect(half[index]!.position3D).toEqual({ x: x / 2, y: y / 2, z: z / 2 }),
  )
  const still = { ...high, motion: 2 } as const
  const fixed = particlesAt3D({ ...setting, fade: 'none' }, cue, setting.life * 0.35 * 60, high)
  for (let tick = 0; tick < 36; tick++) expect(particlesAt3D(setting, cue, tick, still)).toEqual(fixed)
  expect(particlesAt3D(setting, cue, 36, still)).toEqual([])
  expect(particlesAt3D({ ...setting, lessMotion: 'none' }, cue, 15, still)).toEqual([])
})

const sample = (game: Effects3D, tick: number) =>
  game.cues.flatMap((item) => particlesAt3D(settings.particles[item.effect]!, item, tick, high))

test('BFY-21 saving three cues mid-burst preserves every later hash and particle', () => {
  const state = newState({ init: createEffects3D, update: (current) => current }, { players: 1, seed: 7 })
  for (const [tick, name] of [
    [0, 'sparks'],
    [3, 'train'],
    [5, 'sparks'],
  ] as const)
    playEffect3D(state.game, settings, tick, name, origin)
  state.tick = 11
  const loaded = restoreState<Effects3D>(JSON.parse(JSON.stringify(serialize(state))))
  if (!loaded.ok) throw new Error(loaded.missing)
  for (let tick = 12; tick <= 110; tick++) {
    for (const current of [state, loaded.state]) {
      current.tick = tick
      stepEffects3D(current.game, settings, tick)
    }
    expect(hashState(loaded.state)).toBe(hashState(state))
    expect(sample(loaded.state.game, tick)).toEqual(sample(state.game, tick))
  }
  expect(state.game.cues.map((item) => item.id)).toEqual([2])
  expect(sample(state.game, 47)).toEqual([])
  expect(sample(state.game, 48)[0]!.position3D).toEqual(origin.position3D)
  expect(sample(state.game, 49)).not.toEqual(sample(state.game, 94))
  stopEffect3D(state.game, 2)
  expect(state.game.cues).toEqual([])
})

test('BFY-21 cue 65 evicts the earliest one-shot', () => {
  const game = createEffects3D()
  for (let tick = 0; tick < 65; tick++) playEffect3D(game, settings, tick, tick === 1 ? 'sparks' : 'train', origin)
  expect(game.cues).toHaveLength(64)
  expect(game.cues.slice(0, 2).map((item) => item.id)).toEqual([1, 3])
  expect(game.cues.at(-1)!.id).toBe(65)
  expect(() => playEffect3D(game, settings, 65, 'train', origin)).toThrow('Stop a repeating effect')
  expect(game.count).toBe(65)
})

test('BFY-22 rules use the resolved world position and the subject tick', () => {
  const scene = resolveScene3D({
    format: 1,
    kind: 'scene3D',
    id: 'room',
    objects: [
      { id: 'post', position3D: { x: 2, y: 0, z: 1 } },
      { id: 'lamp', parent: 'post', position3D: { x: 1, y: 4, z: 0 } },
    ],
  })
  const subject = { effects: createEffects3D(), settings, scene, tick: 12 }
  const manager = createRuleManager<typeof subject>()
  registerEffectAction3D(manager, (source) => source)
  const run = (effect: string) =>
    manager.run(createRuleMemory(), [{ type: 'custom', name: 'effect-3d', params: { effect, at: 'lamp' } }], {
      tick: 1,
      subject,
    })
  run('sparks')
  expect(subject.effects.cues[0]).toMatchObject({ tick: 12, position3D: { x: 3, y: 4, z: 1 } })
  expect(() => run('spark')).toThrow('No particle effect named "spark".')
  expect(subject.effects.count).toBe(1)
})
