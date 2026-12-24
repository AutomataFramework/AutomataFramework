import type { ZodType } from 'zod'
import { expect, test } from 'bun:test'
import { formatKinds, type PageFile } from '../../../src/formats/screen-schemas.ts'
import { loadingArtFor } from '../../../src/loading/art/loading-art.ts'

test('B29: loading art prefers the saved level, the episode, the page, then nothing', () => {
  const page = (formatKinds['page'] as ZodType).parse({
    format: 1,
    id: 'page',
    kind: 'page',
    loadingArt: { picture: 'town', level: 'game.levels.now', levels: { cellar: 'stairs', two: 'garden' } },
  }) as PageFile
  expect(loadingArtFor(page, { level: 'cellar', episode: 'two' })).toBe('stairs')
  expect(loadingArtFor(page, { level: 'other', episode: 'two' })).toBe('garden')
  expect(loadingArtFor(page, { level: 'constructor', episode: 'one' })).toBe('town')
  expect(loadingArtFor({}, {})).toBeUndefined()
})
