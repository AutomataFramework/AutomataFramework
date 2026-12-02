import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'

test('shell: every import goes down the layers: formats, theme, words, bus, settings, parts, loading, remap, access, saves-screen, flow, error, host, hud, next-episode, play, sound, graphics, page, touch-controls, frame-counter, top-bar, press-to-start, screens, navigate, startup, debug, start', () => {
  expect(
    layerProblems(`${import.meta.dir}/../src`, [
      'formats',
      'theme',
      'words',
      'bus',
      'settings',
      'parts',
      'loading',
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
      'graphics',
      'page',
      'touch-controls',
      'frame-counter',
      'top-bar',
      'press-to-start',
      'screens',
      'navigate',
      'startup',
      'debug',
      'start',
    ]),
  ).toEqual([])
})
