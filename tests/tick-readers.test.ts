import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const inputClock = [
  'core/feel/module',
  'core/input-frame/input',
  'core/numbers/timers',
  'core/replay/memento',
  'core/replay/plays',
  'core/replay/round',
  'core/requests/player-feedback',
  'core/rollback/session',
  'core/saves/saves',
  'core/schedule/changes',
  'core/simulation/run',
  'shell/api/api',
  'shell/debug/wire',
  'shell/display/watch-session',
  'tools/play-commands/shot',
  'shell/online/play',
  'shell/play/session',
  'shell/room/session',
  'shell/start/start',
  'tools/game-browser/enter',
  'tools/play-commands/play',
  'tools/play-commands/replay',
  'tools/playtest/coldplay/session',
  'tools/playtest/observe',
  'tools/playtest/timeline',
] as const

test('new gameplay clocks use gameTick so a freeze cannot age them', () => {
  const readers: string[] = []
  for (const file of new Bun.Glob('packages/*/src/**/*.{ts,svelte}').scanSync('.')) {
    const source = readFileSync(file, 'utf8')
    const direct = /\bstate(?:\(\))?\??\.tick\b/.test(source)
    const destructured = /\{[^{}]*\btick\b[^{}]*\}\s*=\s*(?:\w+\.)?state\b/.test(source)
    if (direct || destructured)
      readers.push(
        file
          .replaceAll('\\', '/')
          .replace('packages/', '')
          .replace('/src/', '/')
          .replace(/\.(ts|svelte)$/, ''),
      )
  }
  expect(readers.toSorted()).toEqual(inputClock.toSorted())
})
