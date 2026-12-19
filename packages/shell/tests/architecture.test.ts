import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import { parts } from './parts.ts'

/** The shell's features, lowest first. Ordered so each part in `parts.ts` is a run of neighbours. */
const layers = [
  'formats',
  'words',
  'bus',
  'online-port',
  'online-play',
  'settings',
  'seats',
  'player-chip',
  'theme',
  'safe-box',
  'touch-arcs',
  'touch-places',
  'touch-drop',
  'graphics',
  'page',
  'top-bar',
  'press-to-start',
  'sound',
  'remap',
  'device',
  'shows',
  'access',
  'scroll-bar',
  'modals',
  'progress',
  'parts',
  'error',
  'loading',
  'local-input',
  'room-session',
  'host',
  'frame-counter',
  'startup',
  'hud-count',
  'clear-row',
  'hud',
  'live',
  'card-place',
  'live-card',
  'pad-pictures',
  'banner-hints',
  'hint-pages',
  'controls-banner',
  'strip',
  'hint-place',
  'hint-hold',
  'hint-list',
  'hint-markers',
  'hint-look',
  'action-hints',
  'letters',
  'languages',
  'touch-controls',
  'capture',
  'controls-screen',
  'player-controls',
  'save-picture',
  'saves-screen',
  'fold',
  'replay',
  'film',
  'slider',
  'join',
  'lobby',
  'screens',
  'root',
  'flow',
  'next-episode',
  'speed',
  'round',
  'preload',
  'pointer',
  'play-input',
  'retry-point',
  'play',
  'ask-first',
  'screen-focus',
  'navigation-options',
  'room-navigation',
  'navigate',
  'debug-frame',
  'debug-rows',
  'debug',
  'fit',
  'watch',
  'api',
  'make-host',
  'load-files',
  'room-loader',
  'start',
]

test('shell: every import goes down the layers: formats, words, bus, online-port, online-play, settings, seats, player-chip, theme, safe-box, touch-arcs, touch-places, graphics, page, top-bar, press-to-start, sound, remap, device, shows, access, scroll-bar, modals, progress, parts, error, loading, local-input, room-session, host, frame-counter, startup, hud-count, clear-row, hud, live, card-place, live-card, pad-pictures, banner-hints, hint-pages, controls-banner, strip, hint-place, hint-hold, hint-list, hint-markers, hint-look, action-hints, letters, languages, touch-controls, capture, controls-screen, player-controls, save-picture, saves-screen, fold, replay, film, slider, join, lobby, screens, root, flow, next-episode, speed, round, preload, pointer, play-input, play, ask-first, screen-focus, navigation-options, room-navigation, navigate, debug-frame, debug-rows, debug, fit, watch, api, make-host, load-files, room-loader, start', () => {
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

/** Every file of the shell's `src` that `entry` reaches through its imports, itself included. */
function reached(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry) || !existsSync(entry)) return seen
  seen.add(entry)
  for (const [, spec = ''] of readFileSync(entry, 'utf8').matchAll(/(?:from|import) '(\.[^']*)'/g))
    reached(resolve(dirname(entry), spec), seen)
  return seen
}

// Step 9 criterion 8: the card and its words reach the page only through `live.js`, which only the dev server's script
// imports. A game's own build, which starts from `index.ts`, never carries them.
test("shell: nothing index.ts imports reaches the live change's page script, its card or the card's words", () => {
  const src = `${import.meta.dir}/../src`
  const fromIndex = [...reached(resolve(src, 'index.ts'))].map((file) => relative(src, file))
  for (const devOnly of [
    'features/card-place/place.ts',
    'features/live-card/client.ts',
    'features/live-card/MistakeCard.svelte',
    'features/live-card/words.ts',
  ])
    expect(fromIndex).not.toContain(devOnly)
  expect([...reached(resolve(src, 'live.ts'))].map((file) => relative(src, file))).toContain(
    'features/live-card/MistakeCard.svelte',
  )
})
