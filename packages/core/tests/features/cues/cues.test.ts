import { expect, test } from 'bun:test'
import { cue } from '../../../src/index.ts'
import { takeCues } from '../../../src/browser.ts'

test('a cue is only written down: the page takes it once, with its words, its sound and its side', () => {
  takeCues()
  cue('starCaught')
  cue('danger', { sound: 'alarm', side: 'left' })
  expect(takeCues()).toEqual([
    { words: 'starCaught', sound: undefined, side: undefined },
    { words: 'danger', sound: 'alarm', side: 'left' },
  ])
  expect(takeCues()).toEqual([])
})

test('nobody taking cues (a play in Node) keeps no more than the newest 64', () => {
  takeCues()
  for (let i = 0; i < 1000; i += 1) cue(`c${i}`)
  const kept = takeCues()
  expect(kept).toHaveLength(64)
  expect(kept.at(-1)?.words).toBe('c999')
})
