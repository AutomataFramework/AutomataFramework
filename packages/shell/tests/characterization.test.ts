import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { characterization } from './lib/test-game.ts'

test('cold characterization disables stage warmup in the 2D renderer and rejects a missing anchor', () => {
  const cards = new URL('../../2d/src/renderer/cards.ts', import.meta.url)
  const source = readFileSync(cards, 'utf8')
  expect(characterization.transform(source, cards.pathname)).toContain(
    "...(location.search.includes('cold') ? [] : gpu.quadPipelines.entries)",
  )
  expect(() => characterization.transform('', cards.pathname)).toThrow(
    'Cannot disable 2D stage pipeline warmup for cold characterization',
  )
})

test('characterization hands the loaded game to the recorder before play starts', () => {
  const start = new URL('../src/start/start.ts', import.meta.url)
  const source = readFileSync(start, 'utf8')
  const transformed = characterization.transform(source, start.pathname)
  expect(transformed).toMatch(/import {[^}]*hashState[^}]*} from '@automataframework\/core'/)
  expect(transformed).toContain('corpus: { game: hosts.game, stage: hosts.stage, first,')
  expect(transformed).toMatch(/await openHosts\(context\)\s+Object\.assign\(window,.*?return\s+const play = /s)
  expect(() => characterization.transform('', start.pathname)).toThrow('Cannot find the loaded stage')
})
