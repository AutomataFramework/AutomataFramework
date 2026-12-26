import { test, expect } from 'bun:test'
import { controlsSchema } from '@automataframework/core'
import { controls as sceneControls, missingControls } from '../../../src/scene.ts'
test('the five controls work with touch look and missing actions are named together', () => {
  const controls = {
    format: 2 as const,
    id: 'controls',
    actions: sceneControls,
    players: [],
    touchLook: { drag: 'look-drag', doubleTap: 'recenter' },
  }
  expect(controlsSchema.safeParse(controls).success).toBe(true)
  expect(missingControls(controls)).toBe('')
  expect(missingControls({ ...controls, actions: [] })).toContain('move, look, look-drag, look-mouse, recenter')
})
