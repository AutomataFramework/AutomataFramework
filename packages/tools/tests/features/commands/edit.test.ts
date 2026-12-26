// Spec A, sections 4.4 and 4.5: edits by the command line and by MCP, now or after somebody accepts them.
import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type AtomicOp,
  applyTransaction,
  contentHash,
  coreKinds,
  firstUid,
  kindOf,
  revertGroup,
  writeContent,
} from '@automataframework/core'
import { writeProject } from '../../../src/edit/folder.ts'
import { readProject } from '../../../src/export/read-project.ts'
import { acceptHeld, readHeld } from '../../../src/edit/held.ts'
import { gate } from '../../../src/export/check.ts'
import { asWritten, mcp, templateGame } from '../../lib/tools.ts'

const yard = 'content/yard.json'
const text = (dir: string, path: string) => readFileSync(join(dir, path), 'utf8')
const json = (dir: string, path: string) => JSON.parse(text(dir, path))
const move = (from: number, to: number): AtomicOp => {
  return { op: 'set', file: yard, path: ['objects', { id: 'coin' }, 'position2D', 'x'], from, to }
}
const coin = { id: 'coin-4', position2D: { x: 100, y: 60 } }
const add: AtomicOp = { op: 'insert', file: yard, path: ['objects'], value: coin, after: 'coin' }
const edit = (dir: string, ops: readonly AtomicOp[], ...more: string[]) =>
  asWritten(dir, ['edit', '--ops', JSON.stringify(ops), ...more])
const said = (answer: { said: string }) => JSON.parse(answer.said.slice(answer.said.indexOf('\n{')))
const everyFile = (dir: string) =>
  Object.fromEntries(
    ['public', 'messages'].flatMap((folder) =>
      readdirSync(join(dir, folder), { recursive: true, encoding: 'utf8' })
        .filter((path) => path.endsWith('.json'))
        .map((path) => [`${folder}/${path.replaceAll('\\', '/')}`, text(dir, `${folder}/${path}`)]),
    ),
  )
const ids = (dir: string) => json(dir, 'public/content/yard.json').objects.map(({ id }: { id: string }) => id)

test('edit: command line changes only the files that the ops name', async () => {
  const dir = templateGame()
  const before = everyFile(dir)
  expect(await edit(dir, [move(260, 250), add])).toEqual({ code: 0, said: 'Changed public/content/yard.json.' })
  expect(ids(dir)).toEqual(['player', 'coin', 'coin-4', 'coin-2', 'coin-3'])
  const after = everyFile(dir)
  expect(Object.keys(after).filter((path) => after[path] !== before[path])).toEqual(['public/content/yard.json'])
  // The ops may also be in a file of the game.
  writeFileSync(join(dir, 'ops.json'), JSON.stringify([move(250, 240)]))
  expect((await asWritten(dir, ['edit', '--ops', 'ops.json'])).code).toBe(0)
  expect(json(dir, 'public/content/yard.json').objects[1].position2D.x).toBe(240)
  expect(await asWritten(dir, ['check'])).toMatchObject({ code: 0 })
})

test('edit: MCP holds edits, and changes the files when they are accepted', async () => {
  const dir = templateGame()
  const before = everyFile(dir)
  const hold = (ops: AtomicOp[], label: string) =>
    mcp(dir, 'edit_content', { ops: JSON.stringify(ops), hold: true, group: 'more-coins', label, author: 'agent' })
  expect((await hold([move(260, 250)], 'Move a coin')).error).toBe(false)
  // The second edit is made on top of the first, which is in no file yet.
  expect((await hold([move(250, 200), add], 'Add a coin')).error).toBe(false)
  expect(everyFile(dir)).toEqual(before)
  expect(said(await mcp(dir, 'edit_content'))).toMatchObject({
    held: [{ id: 'more-coins', label: 'Move a coin', author: 'agent', edits: 2 }],
  })
  const held = json(dir, '.automata/held/more-coins.json')
  expect(held).toMatchObject({ format: 1, transactions: [{ group: { id: 'more-coins' } }, { ops: [{}, add] }] })
  const accepted = await mcp(dir, 'edit_content', { accept: 'more-coins' })
  expect(accepted.error).toBe(false)
  expect(json(dir, 'public/content/yard.json').objects[1].position2D.x).toBe(200)
  expect(ids(dir)).toHaveLength(5)
  expect(existsSync(join(dir, '.automata/held/more-coins.json'))).toBe(false)
  // The answer holds what undoes it.
  expect((await edit(dir, said(accepted).undo)).code).toBe(0)
  expect(everyFile(dir)).toEqual(before)
})

test('held edits can be forgotten, and one that no longer fits says what is in the way', async () => {
  const dir = templateGame()
  await edit(dir, [move(260, 250)], '--hold', '--group', 'one')
  await edit(dir, [move(260, 240)], '--hold', '--group', 'two')
  expect((await asWritten(dir, ['edit'])).said).toBe('one: Edit the content (1)\ntwo: Edit the content (1)')
  expect((await asWritten(dir, ['edit', '--accept', 'one'])).code).toBe(0)
  expect(await asWritten(dir, ['edit', '--accept', 'two'])).toEqual({
    code: 1,
    said:
      'public/content/yard.json, line 1: "objects.coin.position2D.x" is 250, and the edit expects 260. ' +
      'Read the file again, and make the edit from what it says now.',
  })
  expect((await asWritten(dir, ['edit', '--revert', 'two'])).said).toBe('Forgot two. No file of the game changed.')
  expect((await asWritten(dir, ['edit', '--revert', 'two'])).said).toContain('No held edit called "two" can be read.')
  expect((await asWritten(dir, ['edit'])).said).toStartWith('No edit is held.')
})

test('an accept that stopped before it removed the held file can run again', async () => {
  const dir = templateGame()
  // The first op of the second edit starts from what the first edit wrote.
  await edit(dir, [move(260, 250)], '--hold', '--group', 'coins')
  await edit(dir, [move(250, 200), add], '--hold', '--group', 'coins')
  const held = text(dir, '.automata/held/coins.json')
  await asWritten(dir, ['edit', '--accept', 'coins'])
  const done = everyFile(dir)
  writeFileSync(join(dir, '.automata/held/coins.json'), held)
  expect(await asWritten(dir, ['edit', '--accept', 'coins'])).toEqual({ code: 0, said: 'Nothing had to change.' })
  expect(everyFile(dir)).toEqual(done)
  expect(existsSync(join(dir, '.automata/held/coins.json'))).toBe(false)
})

test('an accepted batch is one group, which can be undone as a whole', async () => {
  const dir = templateGame()
  await edit(dir, [move(260, 250)], '--hold', '--group', 'coins')
  await edit(dir, [add], '--hold', '--group', 'coins')
  const project = readProject(dir, (await gate(dir)).kinds)
  const accepted = acceptHeld(project, readHeld(dir, 'coins')!, 'now')
  if (!accepted.ok) throw new Error(JSON.stringify(accepted.conflicts))
  const { files, history } = accepted.log
  const undone = revertGroup(history, 'coins', files, project.kinds)
  if (!undone.ok) throw new Error(JSON.stringify(undone.conflicts))
  const back = applyTransaction(files, undone.transaction, project.kinds)
  expect(back).toMatchObject({ ok: true, changed: [yard] })
  if (back.ok) expect(back.files).toEqual(project.files)
})

test('edit moves a named path point and preserves the path uid and canonical form', async () => {
  const dir = templateGame()
  const file = 'content/patrol.json'
  const example = text('docs/examples', 'path2D.json').replaceAll('\r\n', '\n')
  const manifest = json(dir, 'public/automata.json')
  manifest.content.push({ id: 'patrol', kind: 'path2D', path: file })
  writeFileSync(join(dir, 'public/automata.json'), JSON.stringify(manifest))
  writeFileSync(join(dir, 'public', file), example)
  const result = await edit(dir, [
    { op: 'set', file, path: ['points', { id: 'hill' }, 'position2D', 'x'], from: 20, to: 24 },
  ])
  expect(result.code).toBe(0)
  expect(text(dir, 'public/' + file)).toBe(example.replace('"x": 20', '"x": 24'))
})

test('a file, its line in the manifest and the words of the game change in one edit', async () => {
  const dir = templateGame()
  const entry = { id: 'hill', kind: 'scene2D', path: 'content/hill.json' }
  const { uid: _uid, ...file } = json(dir, 'public/content/yard.json')
  const last = json(dir, 'public/automata.json').content.at(-1).id
  const ops: AtomicOp[] = [
    { op: 'createFile', file: entry.path, value: { ...file, id: 'hill' } },
    { op: 'insert', file: 'automata.json', path: ['content'], value: entry, after: last },
    { op: 'set', file: 'messages/en.json', path: ['hill'], to: 'A hill' },
  ]
  const { code, said: words } = await edit(dir, ops)
  expect(code).toBe(0)
  expect(words.split('\n')).toEqual([
    'Changed public/automata.json.',
    'Changed public/content/hill.json.',
    'Changed messages/en.json.',
  ])
  expect(json(dir, 'messages/en.json').hill).toBe('A hill')
  const rename: AtomicOp[] = [
    { op: 'renameFile', file: entry.path, to: 'content/slope.json' },
    {
      op: 'set',
      file: 'automata.json',
      path: ['content', { id: 'hill' }, 'path'],
      from: entry.path,
      to: 'content/slope.json',
    },
  ]
  expect((await edit(dir, rename)).code).toBe(0)
  expect([entry.path, 'content/slope.json'].map((path) => existsSync(join(dir, 'public', path)))).toEqual([false, true])
})

test('the notes for translators change by an edit, and an edit of another file leaves broken ones alone', async () => {
  const dir = templateGame()
  const file = 'messages/notes.json'
  const notes = { format: 1, id: 'notes', kind: 'messageNotes', texts: { coins: { plurals: 'count' } } }
  expect((await edit(dir, [{ op: 'createFile', file, value: notes }])).said).toBe(`Changed ${file}.`)
  const context = 'Open, as a verb, on a door'
  const set: AtomicOp = { op: 'set', file, path: ['texts', 'open'], to: { context } }
  expect((await edit(dir, [set])).said).toBe(`Changed ${file}.`)
  expect(json(dir, file)).toEqual({
    ...notes,
    uid: firstUid('messageNotes', 'notes'),
    texts: { ...notes.texts, open: { context } },
  })
  const wrong: AtomicOp = { ...set, path: ['texts', 'open', 'meaning'], to: 'A verb' }
  const { code, said: words } = await edit(dir, [wrong])
  expect([code, words]).toEqual([1, expect.stringContaining(`${file}, line 1: `)])
  const broken = JSON.stringify({ ...notes, id: 'copy' })
  writeFileSync(join(dir, file), broken)
  expect((await edit(dir, [move(260, 250)])).said).toBe('Changed public/content/yard.json.')
  expect(text(dir, file)).toBe(broken)
})

test('a file of a kind that nobody knows can be removed, or get a kind that is known', async () => {
  const dir = templateGame()
  const { kinds } = readProject(dir, (await gate(dir)).kinds)
  const [spare, other] = ['content/spare.json', 'content/other.json']
  const known = json(dir, 'public/content/yard.json')
  const unknown = { format: 1, id: 'spare', kind: 'garden' }
  for (const key of [spare, other]) writeFileSync(join(dir, 'public', key), JSON.stringify(unknown))
  const before = new Map([
    [spare, unknown],
    [other, unknown],
  ])
  const changed = writeProject(dir, { files: before, kinds }, new Map([[other, { ...known, id: 'spare' }]]))
  expect(changed).toEqual([other, spare])
  expect(existsSync(join(dir, 'public', spare))).toBe(false)
  expect(json(dir, `public/${other}`)).toEqual({ ...known, id: 'spare' })
})

const written = (...list: object[]) => ['--ops', JSON.stringify(list)]
test('a wrong edit changes no file and says what to do', async () => {
  const dir = templateGame()
  const before = everyFile(dir)
  const wrong = async (...args: string[]) => {
    const answer = await asWritten(dir, ['edit', ...args])
    expect(answer.code).toBe(1)
    return answer.said
  }
  expect(await wrong('--ops', '[')).toContain('The ops are not plain JSON.')
  expect(await wrong('--ops', 'none.json')).toContain('I could not read the ops in none.json.')
  expect(await wrong(...written({ op: 'paint' }))).toContain('The ops are not right at "0.op".')
  expect(await wrong(...written({ ...move(260, 1), to: 'far' }))).toContain('"x" should be a number')
  expect(await wrong(...written({ ...add, after: 'none' }))).toContain('has no item "none" to put this one after.')
  expect(await wrong(...written({ ...add, value: { ...coin, id: 'coin' } }))).toContain('is there already.')
  expect(await wrong(...written({ op: 'createFile', file: '../../out.json', value: {} }))).toContain('".."')
  expect(await wrong(...written({ op: 'createFile', file: 'Content/Yard.json', value: {} }))).toContain('Capitals')
  expect(await wrong(...written(move(260, 1)), '--accept', 'one')).toContain('Use only one of')
  // A file that no line of the manifest names is not read, so an edit must not write over it.
  writeFileSync(join(dir, 'public/content/spare.json'), 'my notes')
  const value = { ...json(dir, 'public/content/yard.json'), id: 'spare' }
  expect(await wrong(...written({ op: 'createFile', file: 'content/spare.json', value }))).toContain(
    'A file is there already',
  )
  expect(text(dir, 'public/content/spare.json')).toBe('my notes')
  expect({ ...everyFile(dir), ...before }).toEqual(everyFile(dir))
})

test('the check of a game does not read the working folder', async () => {
  const dir = templateGame()
  mkdirSync(join(dir, '.automata/held'), { recursive: true })
  // Built in pieces, so this file does not look like a leaked key to a scanner.
  writeFileSync(join(dir, '.automata/held/broken.json'), `{ "key": "sk-${'a1B2'.repeat(8)}"`)
  expect(await asWritten(dir, ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
})

test('the same edit in code, in the file and by the command gives the same bytes and the same hash', async () => {
  const [byCode, byHand, byCommand] = [templateGame(), templateGame(), templateGame()]
  // Each says the same in another way: a number as -0, an accent as two signs, and the keys in another order.
  const ops: AtomicOp[] = [
    { ...move(260, -0) } as AtomicOp,
    { ...add, value: { position2D: { y: 60, x: 100 }, id: 'coin-4' } } as AtomicOp,
    { op: 'set', file: 'automata.json', path: ['name'], from: 'My game', to: 'Cafe\u0301' },
  ]

  const { files, kinds } = readProject(byCode, (await gate(byCode)).kinds)
  const applied = applyTransaction(files, { id: 'one', base: 0, author: 'code', label: 'edit', ops }, kinds)
  if (!applied.ok) throw new Error(JSON.stringify(applied.conflicts))
  for (const key of applied.changed) {
    const value = applied.files.get(key)!
    writeFileSync(join(byCode, 'public', key), writeContent(kindOf(key, value, kinds)!, value))
  }

  const file = json(byHand, 'public/content/yard.json')
  file.objects[1].position2D.x = -0
  file.objects.splice(2, 0, coin)
  writeFileSync(join(byHand, 'public/content/yard.json'), JSON.stringify(file).replace('"x":0', '"x":-0'))
  const manifest = json(byHand, 'public/automata.json')
  writeFileSync(join(byHand, 'public/automata.json'), JSON.stringify({ ...manifest, name: 'Caf\u00e9' }, null, 4))
  expect((await asWritten(byHand, ['check', '--write'])).code).toBe(0)

  expect((await edit(byCommand, ops)).code).toBe(0)

  expect(everyFile(byHand)).toEqual(everyFile(byCode))
  expect(everyFile(byCommand)).toEqual(everyFile(byCode))
  const hashes = [byCode, byHand, byCommand].map((dir) => [
    contentHash(kinds.get('scene2D')!, json(dir, 'public/content/yard.json')),
    contentHash(coreKinds.manifest, json(dir, 'public/automata.json')),
  ])
  expect(hashes[1]).toEqual(hashes[0]!)
  expect(hashes[2]).toEqual(hashes[0]!)
  expect(text(byCode, 'public/content/yard.json')).not.toBe(text(templateGame(), 'public/content/yard.json'))
})
