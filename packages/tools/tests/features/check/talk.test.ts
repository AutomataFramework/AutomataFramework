import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import { createRuleManager } from '@automataframework/core'
import { createTalker, type DialogueFile } from '../../../../extensions/src/entries/talk.ts'

const words = 'howToPlay'
const card = (id: string, fields: object = {}) => ({ id, lines: [{ words }], ...fields })
const cases: [object[], number, string, string][] = [
  [[card('paid'), card('paid')], 15, 'The card "paid" is in this file twice.', 'Give each card its own id.'],
  [
    [card('paid', { goto: 'payed' })],
    13,
    '"goto" names the card "payed", which this file does not have.',
    'Use the id of a card in this file. Did you mean "paid"?',
  ],
  [
    [card('hello', { about: 'boat', opens: 'auto' })],
    14,
    'The card "hello" has both "about" and "opens".',
    'Keep one. A card opens by Use on a thing, or by itself.',
  ],
  [
    [card('hello', { lines: [{ words, choices: [{ words }] }] })],
    11,
    'The line has 1 choice.',
    'Give it 2 to 4 choices, or take "choices" out and let Next go on.',
  ],
  [
    [card('hello', { lines: [{ words, choices: [{}, { words }] }] })],
    12,
    'A choice has no words.',
    'Give the choice a "words" message.',
  ],
  [
    [card('hello', { lines: [{ words: 'ferryHelo' }] })],
    10,
    `The message "ferryHelo" is not in the game's messages.`,
    'Add it to messages/en.json, or use a message that is there.',
  ],
  [
    [card('hello', { lines: [{ words, speaker: 'speakerFerrymann' }] })],
    11,
    `The speaker "speakerFerrymann" is not in the game's messages.`,
    `Add the speaker's name to messages/en.json.`,
  ],
  [
    [card('haggle', { goto: 'refuse' }), card('refuse', { goto: 'haggle' })],
    7,
    'The cards "haggle" and "refuse" lead only to each other, so this talk can never end.',
    'Take "goto" off one of them, or give one a choice with no "goto".',
  ],
]
for (const [cards, line, message, fix] of cases)
  test(message, async () => {
    const cwd = templateGame()
    const path = join(cwd, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    const file = { format: 1, id: 'dock', kind: 'dialogue', cards }
    manifest.content.push({ id: 'dock', kind: 'dialogue', path: 'content/dock.json' })
    writeFileSync(path, JSON.stringify({ ...manifest, extensions: ['talk'] }))
    writeFileSync(join(cwd, 'public/content/dock.json'), JSON.stringify(file, null, 2))
    expect(await cli(cwd, ['check'])).toEqual({
      code: 1,
      said: `public/content/dock.json, line ${line}: ${message} ${fix}`,
    })
    if (!message.includes("game's messages"))
      expect(() => createTalker(createRuleManager(), [file as DialogueFile])).toThrow(message)
  })

test('Check custom actions inside dialogue lines and choices against the catalog', async () => {
  const cwd = templateGame()
  const path = join(cwd, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  const unknown = { type: 'custom', name: 'talk.nex' }
  const target = { type: 'custom', name: 'talk.open', params: { file: 'dock', card: 'lost' } }
  const line = {
    words,
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [unknown],
    choices: [
      { words },
      {
        words,
        // oxlint-disable-next-line no-thenable -- rule actions
        then: [target],
      },
    ],
  }
  const file = { format: 1, id: 'dock', kind: 'dialogue', cards: [card('hello', { lines: [line] })] }
  manifest.content.push({ id: 'dock', kind: 'dialogue', path: 'content/dock.json' })
  writeFileSync(path, JSON.stringify({ ...manifest, extensions: ['talk'] }))
  writeFileSync(join(cwd, 'public/content/dock.json'), JSON.stringify(file, null, 2))
  const result = await cli(cwd, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('Did you mean "talk.next"?')
  expect(result.said).toContain('There is no card "lost" in "dock".')
})
