import { expect, test } from 'bun:test'
import { markLanguage } from '../../../src/words/page-language.ts'

test('a language written from right to left sets dir on the page, and another takes it away', () => {
  const root = { lang: '', dir: '', removeAttribute: (name: string) => void (name === 'dir' && (root.dir = '')) }
  const direction = { ar: 'rtl', en: 'ltr' } as const
  const seen = ['ar', 'en', 'ar', 'es'].map((language) => {
    markLanguage(root, language, direction)
    return [root.lang, root.dir]
  })
  expect(seen).toEqual([
    ['ar', 'rtl'],
    ['en', ''],
    ['ar', 'rtl'],
    ['es', ''],
  ])
  markLanguage(root, 'ar')
  expect(root.dir).toBe('')
})
