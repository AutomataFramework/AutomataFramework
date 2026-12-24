import { expect, test } from 'bun:test'
import {
  canonicalFiles,
  coreKinds,
  firstUid,
  messageNotes,
  pluralCategories,
  readContent,
  upgradeFiles,
} from '../../../src/index.ts'

test('a language asks for the same plural categories on every runtime', () => {
  const languages = ['en', 'es', 'pt', 'ja', 'zh', 'ko', 'ar', 'fr', 'ru']
  expect(Object.fromEntries(languages.map((language) => [language, pluralCategories(language)]))).toEqual({
    en: ['one', 'other'],
    es: ['one', 'other'],
    pt: ['one', 'other'],
    ja: ['other'],
    zh: ['other'],
    ko: ['other'],
    ar: ['zero', 'one', 'two', 'few', 'many', 'other'],
    fr: ['one', 'other'],
    ru: ['one', 'few', 'many', 'other'],
  })
})

test('a language with no plural rules asks for one form, whatever language the machine is in', () => {
  expect(pluralCategories('tlh')).toEqual(['other'])
})

test('a name that is no language tag asks for one form and does not throw', () => {
  for (const name of ['en_US', 'e', '']) expect(pluralCategories(name)).toEqual(['other'])
})

const notes = {
  format: 1,
  id: 'shop/notes',
  kind: 'messageNotes',
  texts: { open: { context: 'Open, as a verb, on a door' }, coins: { plurals: 'count' } },
}
const problems = (file: object) => {
  const read = readContent(messageNotes, file, { file: 'messages/shop/notes.json' })
  return read.ok ? [] : read.problems.map(({ path }) => path.join('.'))
}

test('notes say the meaning of a text and the value that it counts, and nothing else', () => {
  expect(problems(notes)).toEqual([])
  expect(problems({ ...notes, texts: { open: { meaning: 'A verb' } } })).toEqual(['texts.open.meaning'])
  expect(problems({ ...notes, texts: { open: { context: '' } } })).toEqual(['texts.open.context'])
  expect(problems({ ...notes, words: {} })).toEqual(['words'])
})

const manifest = { format: 2, id: 'game', name: 'Game', size: [1, 1], languages: ['en'], start: 'play' }

test('notes get a uid and the standard form with the other files of a game, and language files stay as they are', () => {
  const texts = {
    'automata.json': JSON.stringify({ ...manifest, content: [], assets: [] }),
    'messages/shop/en.json': '{"open":"Open"}',
    'messages/shop/notes.json': JSON.stringify(notes),
  }
  const saved = canonicalFiles(texts, coreKinds)
  expect(Object.keys(saved).toSorted()).toEqual(['automata.json', 'messages/shop/notes.json'])
  expect(JSON.parse(saved['messages/shop/notes.json']!)).toEqual({
    ...notes,
    uid: firstUid('messageNotes', 'shop/notes'),
  })
  expect(canonicalFiles({ ...texts, ...saved }, coreKinds)).toEqual({})
})

test('notes with the id of another place, another kind or a later format get no uid and are not saved', () => {
  const path = 'messages/shop/notes.json'
  const game = { ...manifest, content: [], assets: [] }
  const broken = [{ id: 'notes' }, { id: undefined }, { kind: 'messages' }, { kind: undefined }, { format: 2 }]
  for (const mistake of broken) {
    const file = { ...notes, ...mistake }
    expect(Object.keys(upgradeFiles({ 'automata.json': game, [path]: file }, coreKinds))).toEqual(['automata.json'])
    const texts = { 'automata.json': JSON.stringify(game), [path]: JSON.stringify(file) }
    expect(Object.keys(canonicalFiles(texts, coreKinds))).toEqual(['automata.json'])
  }
})
