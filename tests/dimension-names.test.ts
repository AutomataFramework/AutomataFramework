import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { publicApi } from '../scripts/characterization/inventory.ts'
import { finalNames, typescriptGlobals } from '../scripts/final-names.ts'

const globals = typescriptGlobals()
const framework = '@automataframework/'

function problems(api: Record<string, string[]>) {
  const decisions = finalNames(api, globals)
  const errors = decisions.filter(({ reason }) => !reason).map(({ name, target }) => `${name} should be ${target}`)
  const three = new Set(decisions.map(({ name }) => name))
  for (const [entry, names] of Object.entries(api)) {
    for (const name of names) {
      // These two DOM homonyms predate A21.
      if (entry === framework + 'shell' && name === 'Screen') continue
      if (entry === framework + 'core' && name === 'event') continue
      if (globals.has(name)) errors.push(`${entry} shadows the TypeScript global ${name}`)
      if (entry.split('/').includes('2d') && three.has(name + '3D')) errors.push(`${entry} should export ${name}2D`)
    }
  }
  return errors
}

test('A21 covers types, aliases and re-exports in every public entry', () => {
  const api = publicApi()
  expect(problems(api)).toEqual([])
  expect(api).toEqual(JSON.parse(readFileSync('tests/characterization/api.snap', 'utf8')))
}, 30000)

test('an unpaired 3D export needs an actual collision', () => {
  expect(problems({ 'game/scene': ['Unpaired3D'] })).toEqual(['Unpaired3D should be Unpaired'])
  expect(problems({ game: ['Pick3D', 'Thing3D', 'Shape3D'], other: ['Thing', 'Shape2D'] })).toEqual([])
})

test('a bare 2D name cannot turn the other half of a pair into a collision', () => {
  const entry = framework + '2d/shaders'
  expect(problems({ [entry]: ['shape'], other: ['shape3D'] })).toEqual([entry + ' should export shape2D'])
})

test('a public name cannot shadow a TypeScript global', () => {
  expect(problems({ game: ['Pick'] })).toEqual(['game shadows the TypeScript global Pick'])
})

test('joint names keep their spatial suffix only at their declared entries', () => {
  expect(problems({ [framework + 'physics']: ['addJoint3D'] })).toEqual([])
  expect(problems({ [framework + 'physics']: ['OtherJoint3D'] })).toEqual(['OtherJoint3D should be OtherJoint'])
  expect(problems({ [framework + 'worlds']: ['addJoint3D'] })).toEqual(['addJoint3D should be addJoint'])
})

test('only the worlds entry keeps the spatial suffix on detachPart3D', () => {
  expect(problems({ [framework + 'worlds']: ['detachPart3D'] })).toEqual([])
  expect(problems({ [framework + 'worlds/play']: ['detachPart3D'] })).toEqual(['detachPart3D should be detachPart'])
})

test('only the worlds entry keeps the spatial suffix on breakPiece3D', () => {
  expect(problems({ [framework + 'worlds']: ['breakPiece3D'] })).toEqual([])
  expect(problems({ [framework + 'worlds/play']: ['breakPiece3D'] })).toEqual(['breakPiece3D should be breakPiece'])
})

test('only the 3d entry keeps the spatial suffix on setClosedBoxes3D', () => {
  expect(problems({ [framework + '3d']: ['setClosedBoxes3D'] })).toEqual([])
  expect(problems({ [framework + '3d/scene']: ['setClosedBoxes3D'] })).toEqual([
    'setClosedBoxes3D should be setClosedBoxes',
  ])
})

test('only the 3d entry keeps the spatial suffix on Decal3D, addDecal3D and clearDecals3D', () => {
  expect(problems({ [framework + '3d']: ['Decal3D', 'addDecal3D', 'clearDecals3D'] })).toEqual([])
  expect(problems({ [framework + '3d/scene']: ['Decal3D', 'addDecal3D', 'clearDecals3D'] })).toEqual([
    'Decal3D should be Decal',
    'addDecal3D should be addDecal',
    'clearDecals3D should be clearDecals',
  ])
})
