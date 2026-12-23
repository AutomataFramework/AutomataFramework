import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import { parts } from './parts.ts'

/** The shell's features, lowest first. Ordered so each part in `parts.ts` is a run of neighbours. */
const layers = [
  'setting-names',
  'formats',
  'game-formats',
  'words',
  'bus',
  'pause-holders',
  'online-port',
  'online-play',
  'settings',
  'motion-port',
  'seats',
  'player-chip',
  'theme',
  'signal-colours',
  'safe-box',
  'edge-pointer',
  'touch-arcs',
  'touch-places',
  'hint-row',
  'touch-drop',
  'graphics',
  'page',
  'top-bar',
  'press-to-start',
  'turn',
  'turn-card',
  'remap',
  'device',
  'rumble',
  'sound',
  'mixdown',
  'shows',
  'hud-show',
  'shown-frame',
  'film-layer',
  'frame-copy',
  'speech',
  'access',
  'feel',
  'level-fade',
  'signpost',
  'touch-aside',
  'scroll-bar',
  'position-dots',
  'modals',
  'progress',
  'notice-room',
  'notices',
  'parts',
  'error',
  'loading-art',
  'loading',
  'local-input',
  'room-session',
  'host',
  'frame-counter',
  'startup',
  'hud-count',
  'clear-row',
  'hud-bar',
  'hit-marks',
  'ring-room',
  'ring-wings',
  'ring-fit',
  'ring-layout',
  'sound-badge',
  'heard-sounds',
  'sound-marks',
  'goal-marks',

  'hud-slots',
  'hud-words',
  'notice-lane',
  'hud-values',
  'select-button',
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
  'hint-button',
  'action-hints',
  'letters',
  'languages',
  'floating-stick',
  'touch-controls',
  'capture',
  'controls-screen',
  'player-controls',
  'save-picture',
  'saves-screen',
  'fold',
  'replay',
  'save-choice',
  'save-buttons',
  'film',
  'row-notes',
  'slider',
  'join',
  'lobby',
  'focus-moves',
  'credits',
  'resume-count',
  'access-rows',
  'subtitle-room',
  'subtitles',
  'screens',
  'tab-strip',
  'select-stack',
  'select-menu',
  'extension-overlays',
  'dialogue-box',
  'story-overlays',
  'play-overlays',
  'root-input',
  'root',
  'flow',
  'next-episode',
  'plus-offer',
  'speed',
  'round',
  'preload',
  'look-drag',
  'pointer',
  'play-input',
  'retry-point',
  'episode-run',
  'play',
  'ask-first',
  'screen-focus',
  'navigation-options',
  'room-navigation',
  'navigate',
  'wheel-input',
  'story-port',
  'game-port',
  'debug-frame',
  'debug-rows',
  'debug',
  'uncovered-view',
  'fit',
  'watch',
  'api',
  'downloads',
  'make-host',
  'load-files',
  'room-loader',
  'full-gate',
  'first-steps',
  'kit',
  'extension-start',
  'story-start',
  'stage-open',
  'start',
]

test(`shell: every import goes down the layers: ${layers.join(', ')}`, () => {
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
  const fromIndex = [...reached(resolve(src, 'index.ts'))].map((file) => relative(src, file).replaceAll('\\', '/'))
  for (const devOnly of [
    'features/card-place/place.ts',
    'features/live-card/client.ts',
    'features/live-card/MistakeCard.svelte',
    'features/live-card/words.ts',
  ])
    expect(fromIndex).not.toContain(devOnly)
  expect([...reached(resolve(src, 'live.ts'))].map((file) => relative(src, file).replaceAll('\\', '/'))).toContain(
    'features/live-card/MistakeCard.svelte',
  )
})
