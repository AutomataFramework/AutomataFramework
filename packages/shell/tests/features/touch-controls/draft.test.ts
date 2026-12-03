import { expect, test } from 'bun:test'
import { createDraft } from '../../../src/features/touch-controls/draft.ts'

test('a draft keeps nothing until Save; Cancel leaves what was kept', () => {
  let kept = { places: [1, 2], tap: [] as string[] }
  const draft = createDraft(
    () => kept,
    (next) => void (kept = next),
  )
  expect(draft.now()).toEqual(kept)
  draft.begin()
  draft.change((all) => ({ ...all, places: [3, 4] }))
  expect(draft.now().places).toEqual([3, 4])
  expect(kept.places).toEqual([1, 2])
  draft.cancel()
  expect(draft.now().places).toEqual([1, 2])
  draft.begin()
  draft.change((all) => ({ ...all, tap: ['jump'] }))
  draft.save()
  expect(kept).toEqual({ places: [1, 2], tap: ['jump'] })
  // With no draft begun, a change is kept at once.
  draft.change((all) => ({ ...all, places: [9] }))
  expect(kept.places).toEqual([9])
})
