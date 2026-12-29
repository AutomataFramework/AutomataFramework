import { expect, test } from 'bun:test'
import { readContent } from '@automataframework/core'
import { environmentKind3D } from '../src/environment/schema.ts'

test('a piece reports only its own branch, including the first unknown key and schema-specific hints', () => {
  const result = readContent(environmentKind3D, {
    format: 2,
    kind: 'environment3D',
    id: 'yard',
    sectors: [],
    portals: [],
    pieces: {
      tree: { model: 'Bad', shade: true, glow: 1 },
      stone: { model: 4, surface: 'flat' },
      fence: { parts: [{ shape: 'round' }] },
      path: { parts: [] },
      field: {
        parts: Array.from({ length: 257 }, (_, index) => ({
          id: 'block-' + index,
          shape: 'box',
          size3D: { x: 1, y: 1, z: 1 },
        })),
      },
      hill: { model: 'hill', collider: [{ id: 'rock', shape: 'sphere', radius: 0 }] },
    },
  })
  if (result.ok) throw Error('Expected invalid pieces')
  expect(result.problems.filter(({ path }) => path[0] === 'pieces').map(({ message }) => message)).toEqual([
    '"pieces.tree.model" is not right: Start with a lowercase letter and use lowercase letters, digits or hyphens.',
    '"pieces.tree" is not right: Remove unknown field shade.',
    '"pieces.stone.model" is not right: Invalid input: expected string, received number.',
    '"pieces.stone.surface" is not right: Invalid option: expected one of "mesh"|"splat".',
    '"pieces.fence.parts.0.shape" is not right: Use box, cylinder or wedge.',
    '"pieces.path.parts" is not right: Too small: expected array to have >=1 items.',
    '"pieces.field.parts" is not right: Use at most 256 parts.',
    '"pieces.hill.collider.0.radius" is not right: Too small: expected number to be >0.',
  ])
})
