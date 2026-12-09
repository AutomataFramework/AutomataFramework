import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// The shell's own words in the four languages beyond English and Spanish (step 7, criterion 4): each pack has
// every word English has, no other, none empty, and the same `{name}` places in each.
const messages = join(import.meta.dir, '../../../messages')

function read(language: string): Record<string, string> {
  const words = JSON.parse(readFileSync(join(messages, `${language}.json`), 'utf8')) as Record<string, string>
  return Object.fromEntries(Object.entries(words).filter(([name]) => !name.startsWith('$')))
}

const places = (word: string): string[] => [...word.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').toSorted()
const english = read('en')

test.each(['pt', 'ja', 'zh', 'ko'])('the %s pack has every word English has, and no other', (language) => {
  expect(Object.keys(read(language)).toSorted()).toEqual(Object.keys(english).toSorted())
})

test.each(['pt', 'ja', 'zh', 'ko'])('no word of the %s pack is empty', (language) => {
  const empty = Object.entries(read(language)).filter(([, word]) => word.trim() === '')
  expect(empty).toEqual([])
})

test.each(['pt', 'ja', 'zh', 'ko'])('each word of the %s pack names the same {name} places as English', (language) => {
  const pack = read(language)
  const differ = Object.entries(english)
    .filter(([name, word]) => name in pack && places(pack[name] ?? '').join() !== places(word).join())
    .map(([name]) => name)
  expect(differ).toEqual([])
})
