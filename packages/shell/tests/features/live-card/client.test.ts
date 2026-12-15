// Step 9 criterion 9: what the page does with a change the plugin sends: hands it to the game's port; a mistake shows
// the card (a second one replaces the first); a good version of that file takes the card away, another file's does not.
import { expect, test } from 'bun:test'
import type { Problem } from '@automataframework/core'
import { heardChange } from '../../../src/features/live-card/client.ts'
import { liveLanguages, liveWord } from '../../../src/features/live-card/words.ts'

/** A stand-in card: what it shows now. */
function standInCard() {
  let shown: Problem | undefined
  return {
    now: () => shown,
    card: {
      show: (problem: Problem) => void (shown = problem),
      clear: (path: string) => void (shown?.file === path ? (shown = undefined) : undefined),
    },
  }
}
const mistake = (line: number): Problem => ({ file: 'content/level.json', line, message: 'Not right.', fix: 'Fix it.' })

test('a change is handed to the game; a mistake shows the card, the next replaces it, a good one takes it away', () => {
  const handed: [string, string][] = []
  let answer: 'ok' | Problem[] = [mistake(7)]
  const port = {
    changeContent: (id: string, text: string) => {
      handed.push([id, text])
      return answer
    },
  }
  const { now, card } = standInCard()
  const change = { id: 'level', path: 'content/level.json', text: '{' }
  heardChange(change, port, card)
  expect(handed).toEqual([['level', '{']])
  expect(now()?.line).toBe(7)
  answer = [mistake(9)]
  heardChange(change, port, card)
  expect(now()?.line).toBe(9)
  answer = 'ok'
  heardChange({ id: 'tunes', path: 'content/tunes.json', text: '{}' }, port, card)
  expect(now()?.line).toBe(9)
  heardChange(change, port, card)
  expect(now()).toBeUndefined()
})

test('before the game has its port, a change does nothing: the game reads the file itself when it loads', () => {
  const { now, card } = standInCard()
  heardChange({ id: 'level', path: 'content/level.json', text: '{' }, {}, card)
  expect(now()).toBeUndefined()
})

test('the card has its four words in each of the six languages, and English for a language it does not have', () => {
  expect(liveLanguages).toEqual(['en', 'es', 'pt', 'ja', 'zh', 'ko'])
  for (const language of liveLanguages)
    for (const name of ['fileHasMistake', 'fileAndLine', 'keepsLastGoodFile', 'close'] as const)
      expect(liveWord(language, name).length).toBeGreaterThan(0)
  expect(liveWord('es', 'fileAndLine', { file: 'content/level.json', line: 7 })).toBe('content/level.json, línea 7')
  expect(liveWord('es-MX', 'close')).toBe('Cerrar')
  expect(liveWord('fr', 'fileHasMistake')).toBe('A file has a mistake')
})
