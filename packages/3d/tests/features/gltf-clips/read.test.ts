import { test, expect } from 'bun:test'
import { readGlb3D, readClips3D } from '../../../src/scene.ts'
import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
const file = 'hero.glb'
test('FIG-3 Wave and Nod preserve every raw key and interpolation', () => {
  const model = checked(readGlb3D(file, glb(bendy())))
  const clips = checked(readClips3D(model, file))
  expect(clips.map((clip) => clip.name)).toEqual(['Wave', 'Nod'])
  expect(
    clips.flatMap((clip) =>
      clip.channels.map(({ node, path, step, times, values }) => [node, path, step, [...times], [...values]]),
    ),
  ).toEqual([
    [7, 'rotation', false, [0, 0.5, 1], [0, 0, 0, 1, -0.5, -0.5, -0.5, -0.5, 0, 0, 0, 1]],
    [2, 'scale', false, [0, 0.5, 1], [1, 1, 1, 1, 1.125, 1, 1, 1, 1]],
    [4, 'translation', true, [0.25, 0.5, 0.75], [0, 1.5, 0, 0, 2, 0, 0, 1.5, 0]],
    [4, 'rotation', false, [0, 0.25, 0.5], [0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1]],
  ])
})
test('FIG-3 unsupported channels and bad keys give one repair', () => {
  for (const cause of ['CUBICSPLINE', 'weights', 'out of order', 'no keys']) {
    const model = checked(readGlb3D(file, glb(bendy())))
    const wave = model.source.animations[0]!
    const sampler = wave.samplers[0]!
    if (cause === 'CUBICSPLINE') sampler.interpolation = cause
    if (cause === 'weights') wave.channels[0]!.target.path = cause
    if (cause === 'out of order') model.accessor(sampler.input)[2] = 0.25
    if (cause === 'no keys') wave.channels = []
    const result = readClips3D(model, file)
    if (result.ok) throw new Error('accepted ' + cause)
    expect(result.problems).toHaveLength(1)
    expect(result.problems[0]!.message).toContain(file + ' clip Wave')
    expect(result.problems[0]!.message).toContain(cause)
    expect(result.problems[0]!.fix).toBeTruthy()
  }
})

test('empty animation names fall back to the clip number', () => {
  const model = checked(readGlb3D(file, glb(bendy())))
  model.source.animations[1]!.name = ''
  expect(checked(readClips3D(model, file))[1]!.name).toBe('clip 2')
})
