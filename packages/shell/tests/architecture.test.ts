import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'

test('shell: every import goes down the layers: formats, theme, words, bus, settings, remap, access, saves-screen, flow, error, host, hud, next-episode, play, sound, touch-controls, frame-counter, screens, navigate, start', () => {
  expect(
    layerProblems(`${import.meta.dir}/../src`, [
      'formats',
      'theme',
      'words',
      'bus',
      'settings',
      'remap',
      'access',
      'saves-screen',
      'flow',
      'error',
      'host',
      'hud',
      'next-episode',
      'play',
      'sound',
      'touch-controls',
      'frame-counter',
      'screens',
      'navigate',
      'start',
    ]),
  ).toEqual([])
})
