import { expect, test } from 'bun:test'
import { shellLanguages } from '../../../src/features/languages/languages.ts'

test('the shell speaks six languages, English first: English, Spanish, Portuguese, Japanese, Chinese, Korean', () => {
  expect([...shellLanguages]).toEqual(['en', 'es', 'pt', 'ja', 'zh', 'ko'])
})
