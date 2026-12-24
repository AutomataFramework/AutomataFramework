import { test, expect } from 'bun:test'
import { controlsSchema } from '@automataframework/core'
import { controls3D, missingControls3D } from '../../../src/scene.ts'
test('the five controls work with touch look and missing actions are named together', () => {
  const controls = {
    format: 2 as const,
    id: 'controls',
    actions: controls3D,
    players: [],
    touchLook: { drag: 'look-drag', doubleTap: 'recenter' },
  }
  expect(controlsSchema.safeParse(controls).success).toBe(true)
  expect(missingControls3D(controls)).toBe('')
  expect(missingControls3D({ ...controls, actions: [] })).toContain('move, look, look-drag, look-mouse, recenter')
})
