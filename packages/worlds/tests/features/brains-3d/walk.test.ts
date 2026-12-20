import { expect, test } from 'bun:test'
import { createRuleManager, createRuleMemory } from '@automataframework/core'
import { createBrainRunner, type BrainState } from '@automataframework/extensions/brains'
import { createBlockers, createWalk, setBlocker } from '@automataframework/extensions/paths'
import { compileEnvironment3D, createPathMap3D, registerWalkAction3D } from '../../../src/index.ts'
import { harbour } from '../../fixtures/harbour/harbour.ts'
import { resident } from './resident.ts'

test('PHY-56 a blocked walk resumes and climbs a vertical edge at speed times step', () => {
  const file = structuredClone(harbour)
  file.portals[0]!.position3D = { x: 0, y: 1, z: 0 }
  const world = compileEnvironment3D(file)
  const subject = {
    map: createPathMap3D(world.paths, world.positions3D),
    blockers: createBlockers(world.paths),
    walk: createWalk(),
    position3D: { ...world.positions3D[0]! },
    speed: 3,
    step: 0.25,
  }
  const runner = createBrainRunner(createRuleManager<typeof subject>())
  registerWalkAction3D(runner, (value) => value)
  const own: BrainState = { stack: [], path: [], waitUntil: 0 }
  const memory = createRuleMemory()
  const advance = (tick: number) => runner.update({ tick }, own, resident, memory, subject, false)
  advance(0)
  expect(subject.position3D).toEqual({ x: 0, y: 0, z: 0 })
  setBlocker(subject.blockers, 'gate', false)
  advance(1)
  expect(subject.position3D).toEqual({ x: 0, y: 0.75, z: 0 })
  advance(2)
  expect(subject.position3D).toEqual(file.portals[0]!.position3D)
})
