import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import { withLevels } from '../../lib/own-content.ts'
const extensions = ['journal', 'tips', 'difficulty']
function check(kind: string, fields: object, listed = extensions, custom?: string) {
  const cwd = custom ? withLevels(templateGame()) : templateGame()
  const top = join(cwd, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(top, 'utf8'))
  manifest.extensions = listed
  const messages = join(cwd, 'messages/en.json')
  writeFileSync(
    messages,
    JSON.stringify({ ...JSON.parse(readFileSync(messages, 'utf8')), tipTalk: 'Press {button} to talk.' }),
  )
  const controls = join(cwd, 'public/config/controls.json')
  const config = JSON.parse(readFileSync(controls, 'utf8'))
  config.actions.push({ id: 'use', kind: 'button', label: 'use', keys: ['Space'], pad: ['a'] })
  writeFileSync(controls, JSON.stringify(config))
  if (custom) manifest.kinds.push({ kind: custom, path: 'content/kinds/level.json' })
  if (kind) {
    const path = kind === 'select' ? 'screens/one.json' : 'content/one.json'
    manifest.content.unshift({ kind, id: 'one', path })
    writeFileSync(join(cwd, 'public', path), JSON.stringify({ format: 1, id: 'one', kind, ...fields }, null, 2))
  }
  writeFileSync(top, JSON.stringify(manifest, null, 2))
  return cli(cwd, ['check'])
}
const levels = ['gentle', 'steady', 'hard'].map((id) => ({ id, name: 'howToPlay' }))
const tip = { id: 'talk', words: 'howToPlay' }
const cases: [string, object, number, string, string][] = [
  [
    'found',
    {
      groups: [{ id: 'shells', label: 'howToPlay' }],
      things: [{ id: 'blue-shell', group: 'shels', name: 'howToPlay', icon: 'shell' }],
    },
    14,
    'The thing "blue-shell" is in the group "shels", which this file does not list.',
    'Use one of its groups. Did you mean "shells"?',
  ],
  [
    'tips',
    { tips: [{ ...tip, words: 'tipTalk', action: 'ues' }] },
    9,
    'The tip "talk" names the action "ues", which the controls file does not have.',
    'Use an action\'s id. Did you mean "use"?',
  ],
  [
    'tips',
    { tips: [{ ...tip, action: 'use' }] },
    8,
    "The tip's words have no {button}, but it names an action.",
    'Put {button} where the button belongs, or take "action" out.',
  ],
  [
    'difficulty',
    { default: 'steady', levels: levels.slice(1, 2) },
    6,
    'A difficulty file needs at least 2 levels.',
    'List 2 or more, from the easiest.',
  ],
  [
    'difficulty',
    { default: 'normal', levels },
    5,
    '"default" names the level "normal", which this file does not have.',
    'Use one of its levels. Did you mean "steady"?',
  ],
  [
    'select',
    { tabs: [{ type: 'journal', id: 'book' }] },
    7,
    'The Journal tab names no inner tab.',
    'Give it one of "goals", "found", "talk" and "tips".',
  ],
  [
    'select',
    { tabs: [{ type: 'journal', id: 'book', found: 'notes' }] },
    9,
    'The Journal tab names the found file "notes", which automata.json does not list.',
    'List it under "content", or name a file that is listed.',
  ],
]
for (const [kind, fields, line, message, fix] of cases)
  test((kind === 'select' ? 'C36 ' : 'C34 ') + message, async () => {
    const path = kind === 'select' ? 'screens' : 'content'
    expect(await check(kind, fields)).toEqual({
      code: 1,
      said: `public/${path}/one.json, line ${line}: ${message} ${fix}`,
    })
  })
const journal = { tabs: [{ type: 'journal', id: 'book', talk: true }] }
test('C36 Journal tabs parse only with the extension', async () => {
  expect((await check('select', journal)).code).toBe(0)
  expect((await check('select', journal, [])).said).toContain(
    'public/screens/one.json, line 7: A "journal" tab needs the "journal" extension. Add "journal" to "extensions" in automata.json.',
  )
})
for (const [kind, extension, name, params] of [
  ['found', 'journal', 'journal.find', { found: 'missing', id: 'shell' }],
  ['tips', 'tips', 'tips.show', { tips: 'missing', id: 'talk' }],
  ['difficulty', 'difficulty', 'difficulty.set', { level: 'missing' }],
] as const) {
  test('C35 custom kind collision for ' + kind, async () => {
    expect((await check('', {}, [], kind)).said).toContain(`"${kind}" is a kind the framework already has.`)
  })
  test('C106 opt in to ' + extension + ' for files and actions', async () => {
    const fix = `Add "${extension}" to "extensions" in automata.json.`
    expect((await check(kind, {}, [])).said).toMatch(
      new RegExp(`public/automata.json, line [0-9]+: "${kind}" files need the "${extension}" extension. ${fix}`),
    )
    const action = { type: 'custom', name, params }
    // oxlint-disable-next-line no-thenable -- rule actions
    const rules = [{ then: [action], id: 'one', trigger: 'start', when: [] }]
    expect((await check('rules', { rules }, [])).said).toContain(
      `public/content/one.json, line 10: "${name}" needs the "${extension}" extension. ${fix}`,
    )
    expect((await check('rules', { rules })).said).toContain('"missing"')
  })
}

test('Tip message text supplies the button gap', async () => {
  expect((await check('tips', { tips: [{ ...tip, words: 'tipTalk', action: 'use' }] })).code).toBe(0)
})
for (const [kind, fields] of [
  ['found', { groups: [{ id: 'notes', label: 'lostWord' }], things: [] }],
  ['tips', { tips: [{ ...tip, words: 'lostWord' }] }],
  ['difficulty', { default: 'steady', levels: [...levels, { id: 'expert', name: 'howToPlay', says: 'lostWord' }] }],
] as const)
  test('Check message keys for ' + kind, async () => {
    expect((await check(kind, fields)).said).toContain(
      `The message "lostWord" is not in the game's messages. Add it to messages/en.json, or use a message that is there.`,
    )
  })
