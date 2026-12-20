import { expect, test } from 'bun:test'
import { createContext, createFeed, createStats } from '@automataframework/core'
import { createApi } from '../../../src/features/api/api.ts'
import { createEvents } from '../../../src/features/bus/bus.ts'

test('the test API reads the chosen renderer and its frame counter only when available', () => {
  const { api, setStage } = createApi(createContext(), createFeed(), createEvents())
  expect(api.stats()).toMatchObject({ fps: 0, renderer: null })
  const counter = createStats(() => 0)
  counter.time('renderMs', 12)
  counter.frameDone()
  setStage({ stats: counter.stats, rendererName: () => 'custom' })
  expect(api.stats()).toMatchObject({ renderMs: 12, renderer: null })
  api.ready = true
  expect(api.stats()).toMatchObject({ renderMs: 12, renderer: 'custom' })
})
