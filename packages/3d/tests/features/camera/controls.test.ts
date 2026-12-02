import { expect, test } from 'bun:test'
import { controls3d, defaultControls3d, missingControls } from '../../../src/features/camera/controls.ts'

test('a 3D game needs move, camera, zoom and skip, and the message names what is missing', () => {
  expect(missingControls(defaultControls3d)).toBeNull()
  expect(missingControls(undefined)).toBeNull()
  const some = { ...defaultControls3d, actions: controls3d.filter((action) => action.id === 'move') }
  expect(missingControls(some)).toBe(
    'The controls file has no "camera", "zoom", "skip". A 3D game needs move, camera, zoom and skip: copy them from controls3d.',
  )
})

test('skip is never Escape or Start, which pause', () => {
  const skip = controls3d.find((action) => action.id === 'skip')
  expect(skip?.keys).not.toContain('Escape')
  expect(skip?.pad).not.toContain('button:9')
})
