import { expect, test } from 'bun:test'
import { type LoadedManifest, parseJson } from '@automataframework/core'
import { cutsceneLinks3D } from '../../../src/scene.ts'
import room from '../../fixtures/cutscene/scene.json' with { type: 'json' }
import tour from '../../fixtures/cutscene/steps.json' with { type: 'json' }

function check(sequence: object, scenes: object[]) {
  const text = JSON.stringify(sequence, null, 2)
  const parsed = parseJson(text)
  if (!parsed.ok) throw new Error('Invalid test sequence')
  cutsceneLinks3D.locate(sequence, parsed.lineOf)
  const content = [
    { id: 'tour', kind: 'sequence', path: 'tour.json' },
    ...scenes.map((_, index) => ({ id: String(index), kind: 'scene3D', path: index + '.json' })),
  ]
  const problems = cutsceneLinks3D.problems({
    manifest: { content } as LoadedManifest,
    files: { tour: sequence, ...scenes },
  })
  return { problems, lines: text.split('\n') }
}

test('CUT-18 checks names across listed scenes and resolves prefab paths', () => {
  expect(Object.keys(cutsceneLinks3D).toSorted()).toEqual(['kind', 'locate', 'problems'])
  expect(cutsceneLinks3D.kind).toBe('sequence')
  expect(check(tour, [room]).problems).toEqual([])
  const other = { ...room, objects: [{ id: 'stage', prefab: 'room' }], prefabs: { room: { objects: room.objects } } }
  const sequence = { steps: [...tour.steps, { type: 'call', name: 'camera.cut', params: { object: 'stage/mark' } }] }
  expect(check(sequence, [other, room]).problems).toEqual([])
})

test('CUT-18 locates three wrong names and simultaneous camera calls', () => {
  const steps = [
    { type: 'call', name: 'camera.rail', params: { rail: 'trak', seconds: 1 } },
    { type: 'call', name: 'camera.blend', params: { camera: 'balcny' } },
    { type: 'together', steps: [{ type: 'call', name: 'camera.cut', params: { object: 'mrk' } }, tour.steps[5]] },
  ]
  const { problems, lines } = check({ steps }, [room])
  expect(problems).toHaveLength(4)
  for (const [index, wrong, nearest] of [
    [0, 'trak', 'track'],
    [1, 'balcny', 'balcony'],
    [2, 'mrk', 'mark'],
  ] as const) {
    const problem = problems[index]!
    expect(problem.file).toBe('tour.json')
    expect(lines[problem.line - 1]).toContain(wrong)
    expect(problem.message).toContain(wrong)
    expect(problem.fix).toContain(nearest)
  }
  expect(lines[problems[3]!.line - 1]).toContain('camera.reset')
  expect(problems[3]!.message).toContain('together')
  expect(check({ steps }, []).problems).toEqual([problems[3]!])
})
