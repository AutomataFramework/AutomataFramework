import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'

test('shell: every import goes down the layers: formats, theme, words, settings, remap, saves-screen, flow, error, host, hud, touch-controls, frame-counter, screens, start', () => {
  expect(
    layerProblems(`${import.meta.dir}/../src`, [
      'formats',
      'theme',
      'words',
      'settings',
      'remap',
      'saves-screen',
      'flow',
      'error',
      'host',
      'hud',
      'touch-controls',
      'frame-counter',
      'screens',
      'start',
    ]),
  ).toEqual([])
})
