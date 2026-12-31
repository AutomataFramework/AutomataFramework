import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { createSectorOcclusionIndex } from '@automataframework/worlds'
import { answers, decode } from './rays.ts'
import { rooms } from './rooms.ts'

test('10,000 pairs agree with 3D rays and give identical wall counts on Node and Bun', () => {
  const world = rooms()
  const counts = answers(world)
  const rays = new URL('./rays.ts', import.meta.url)
  const script = `import {answers} from '${rays.href}'
    import {readFileSync} from 'node:fs'
    console.log(JSON.stringify(answers(JSON.parse(readFileSync(0,'utf8')))))`
  const node = execFileSync('node', ['--input-type=module', '-e', script], {
    encoding: 'utf8',
    input: JSON.stringify(world),
  })
  expect(counts).toHaveLength(10000)
  expect(counts).toEqual(JSON.parse(node))
}, 60000)

test('shared walls count once, openings respect height and each index starts from the scene', () => {
  const { sceneFile } = decode(rooms(false))
  const index = createSectorOcclusionIndex(sceneFile)
  const start = { x: 2, y: 1, z: 4 },
    end = { ...start, z: 12 }
  expect(index.sectorsSeenFrom('yard')).toEqual(new Set(['yard', 'hall']))
  expect(index.wallsBetween(start, end)).toBe(1)
  index.setBox('panel', true)
  expect(index.sectorsSeenFrom('store')).toEqual(new Set(['store', 'hall', 'yard']))
  expect(index.visible(start, end)).toBe(true)
  expect(createSectorOcclusionIndex(sceneFile).visible(start, end)).toBe(false)
  index.setBox('door', false)
  expect(index.wallsBetween(end, start)).toBe(1)
  expect(index.wallsBetween({ ...start, x: 7 }, { ...end, x: 7 })).toBe(2)
  expect(index.visible({ ...start, x: 5 }, { ...end, x: 5, z: 8 })).toBe(true)
  expect(index.visible({ ...start, x: 5, y: 0.8 }, { ...end, x: 5, y: 0.8, z: 8 })).toBe(false)
  expect(index.visible({ ...start, z: 8 }, { ...end, z: 8, y: 0.2 })).toBe(false)
  expect(index.visible({ ...start, z: 8 }, { ...end, z: 8, y: 3.9 })).toBe(false)
  expect(index.visible({ ...start, z: 5.99 }, { ...start, z: 5.99, x: 4 })).toBe(false)
  expect(index.visible(start, start)).toBe(true)
  expect(index.sectorsSeenFrom('missing').size).toBe(0)
  expect(() => index.setBox('view', false)).toThrow(/Unknown/)
})
