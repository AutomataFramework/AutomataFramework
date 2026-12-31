import { expect, test } from 'bun:test'
import { createEngine, createSimulation, step } from '@automataframework/core'
import { addBody2D, addSceneBodies2D, loadPhysics2D, moveCharacter2D, physicsModule2D } from '../../../src/2d.ts'
import { start } from '../../lib/physics.ts'

const engine = await loadPhysics2D()
const idle = { direction2D: { x: 0, y: 0 }, jumpPressed: false, jumpHeld: false, dropDown: false }

async function spawn() {
  const { plan, content } = await createEngine().add(physicsModule2D(engine)).build()
  const simulation = createSimulation(plan, content, start)
  addSceneBodies2D(simulation, {
    format: 1,
    id: 'room',
    kind: 'scene2D',
    objects: [{ id: 'hero', position2D: { x: 0, y: -17.6 }, components: { characterController2D: {} } }],
  })
  return simulation
}

test('a character reports flat ground, takeoff and flight while the original call returns a string', async () => {
  using simulation = await spawn()
  addBody2D(
    simulation,
    'floor',
    { type: 'static', shapes: [{ shape: 'box', size2D: { x: 100, y: 8 } }] },
    { x: 0, y: 4 },
  )
  expect(moveCharacter2D(simulation, 'hero', idle)).toBe('free')
  step(simulation, [])
  const move = (input = idle) => moveCharacter2D(simulation, 'hero', input, { reportGrounded: true })
  expect(move()).toEqual({ status: 'free', grounded: true })
  step(simulation, [])
  expect(move({ ...idle, jumpPressed: true, jumpHeld: true }).grounded).toBe(false)
  step(simulation, [])
  expect(move({ ...idle, jumpHeld: true }).grounded).toBe(false)
})

test('touching only a vertical wall leaves the character airborne', async () => {
  using simulation = await spawn()
  addBody2D(
    simulation,
    'wall',
    { type: 'static', shapes: [{ shape: 'box', size2D: { x: 8, y: 100 } }] },
    { x: 8.8, y: 0 },
  )
  const right = { ...idle, direction2D: { x: 1, y: 0 } }
  for (let tick = 0; tick < 5; tick++) {
    expect(moveCharacter2D(simulation, 'hero', right, { reportGrounded: true }).grounded).toBe(false)
    step(simulation, [])
  }
})
