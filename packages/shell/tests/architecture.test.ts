import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'
import { parts } from './parts.ts'

/** The shell's features, lowest first. Ordered so each part in `parts.ts` is a run of neighbours. */
const layers = [
  'formats',
  'words',
  'bus',
  'settings',
  'theme',
  'graphics',
  'page',
  'top-bar',
  'press-to-start',
  'sound',
  'remap',
  'device',
  'shows',
  'access',
  'parts',
  'error',
  'loading',
  'host',
  'hud',
  'frame-counter',
  'startup',
  'controls-banner',
  'strip',
  'letters',
  'languages',
  'touch-controls',
  'controls-screen',
  'saves-screen',
  'fold',
  'replay',
  'film',
  'screens',
  'root',
  'flow',
  'next-episode',
  'speed',
  'round',
  'preload',
  'pointer',
  'play',
  'navigate',
  'debug-frame',
  'debug',
  'watch',
  'api',
  'make-host',
  'start',
]

test('shell: every import goes down the layers: formats, words, bus, settings, theme, graphics, page, top-bar, press-to-start, sound, remap, device, shows, access, parts, error, loading, host, hud, frame-counter, startup, controls-banner, strip, letters, languages, touch-controls, controls-screen, saves-screen, fold, replay, film, screens, root, flow, next-episode, speed, round, preload, pointer, play, navigate, debug-frame, debug, watch, api, make-host, start', () => {
  expect(layerProblems(`${import.meta.dir}/../src`, layers)).toEqual([])
})

test('shell: each part is a run of neighbours in the layer list, so a part uses only parts below it', () => {
  expect(parts.flatMap((part) => part.features)).toEqual(layers)
})

test('shell: every part has a name of its own, a budget over 0 and at least one feature', () => {
  const names = parts.map((part) => part.name)
  expect(new Set(names).size).toBe(names.length)
  for (const part of parts) {
    expect(part.budget).toBeGreaterThan(0)
    expect(part.features.length).toBeGreaterThan(0)
  }
})
