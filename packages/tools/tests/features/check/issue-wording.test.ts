import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { z } from 'zod'
import type { Manifest } from '@automataframework/core'
import { ruleProblems } from '../../../src/check-content/rules.ts'
import { wordProblems } from '../../../src/check-words/words.ts'
import { runCommand } from '../../../src/commands/builtins.ts'
import { edit } from '../../../src/edit/edit.ts'
import { discover } from '../../../src/extensions/discover.ts'
import { readSettings } from '../../../src/lib/asset-settings.ts'

const io = { cwd: process.cwd(), env: {}, say: () => {} }

test('action problems distinguish missing, invalid and extra parameters at their source lines', () => {
  const action = { type: 'custom', name: 'paint', params: { size: 0, other: 1, extra: 2 } }
  const value = { rules: [{ id: 'start', else: [action] }] }
  const file = 'content/start.json'
  const paint = z.strictObject({ name: z.string(), size: z.number().positive().describe('a positive size') })
  const problems = ruleProblems(
    [{ path: file, kind: 'rules', value, text: JSON.stringify(value, null, 2) }],
    [{ name: 'art', actions: { paint } }],
    () => {},
  )
  expect(problems).toEqual([
    { file, line: 9, message: '"paint" needs "name".', fix: 'Set "name" to nonempty text.' },
    { file, line: 10, message: '"paint" has an invalid "size".', fix: 'Set "size" to a positive size.' },
    { file, line: 11, message: '"paint" has no parameter "other".', fix: 'Remove "other".' },
    { file, line: 12, message: '"paint" has no parameter "extra".', fix: 'Remove "extra".' },
  ])
})

test('words report the language and only the first bad line', () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'words-'))
  mkdirSync(join(root.path, 'messages'))
  writeFileSync(join(root.path, 'messages/en.json'), '{\n"play": 1,\n"quit": false\n}')
  expect(wordProblems(root.path, { languages: ['en'] } as Manifest, [], [])).toEqual([
    {
      file: 'messages/en.json',
      line: 2,
      message: 'The words for "en" need a text or a list of variants.',
      fix: 'Give each variant a match with words for each case.',
    },
  ])
})

test('commands retain schema messages, punctuation, root labels and help', async () => {
  const command = {
    ...edit,
    name: 'paint',
    tool: 'paint',
    input: z.strictObject({
      ink: z.string(),
      count: z.number().min(1),
      style: z.enum(['pen', 'brush']),
      size: z.number().max(8, 'Too big.'),
      colour: z.union([z.string(), z.number()]),
      tags: z.record(z.string().min(2), z.string()),
    }),
  }
  const result = await runCommand(
    command,
    { ink: false, count: 0, style: 'x', size: 9, colour: false, tags: { a: 'x' }, extra: 1 },
    io,
  )
  expect(result).toEqual({
    ok: false,
    problems: [
      '"ink" is not right: Invalid input: expected string, received boolean.',
      '"count" is not right: Too small: expected number to be >=1.',
      '"style" is not right: Invalid option: expected one of "pen"|"brush".',
      '"size" is not right: Too big..',
      '"colour" is not right: Invalid input.',
      '"tags.a" is not right: Invalid key in record.',
      '"input" is not right: Unrecognized key: "extra".',
    ].map((message) => ({ file: '', line: 0, message, fix: 'Try: automata paint --help' })),
  })
})

test.each([
  ['[]', 'The ops are not right.'],
  ['[{"op":"set"},{}]', 'The ops are not right at "0.file".'],
])('edit reports the first invalid path for %s and gives a complete example', async (ops, message) => {
  expect(await edit.run(edit.input.parse({ ops }), io)).toEqual({
    ok: false,
    problems: [
      {
        file: '',
        line: 1,
        message,
        fix: 'Write them like [{ "op": "set", "file": "content/yard.json", "path": ["speed"], "from": 1, "to": 2 }].',
      },
    ],
  })
})

test('extension discovery joins findings and appends help only for inspector actions', () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'extension-'))
  const folder = join(root.path, 'extensions', 'paint')
  mkdirSync(folder, { recursive: true })
  writeFileSync(
    join(folder, 'extension.json'),
    JSON.stringify({
      format: 1,
      kind: 'extension',
      id: 'paint',
      label: '',
      version: '1',
      framework: '1',
      files: {},
      offers: {},
      inspectorActions: [false],
    }),
  )
  expect(() => discover(root.path)).toThrow(
    new Error(
      './paint/extension.json: label: Too small: expected string to have >=1 characters\n' +
        'inspectorActions.0: Invalid input: expected object, received boolean Give an id, label, existing kind or component in "on" and either a command in "tool" or changes in "set".',
    ),
  )
})

test('asset settings identify the file and first invalid field only', () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'settings-'))
  const folder = join(root.path, 'public/content/assets')
  mkdirSync(folder, { recursive: true })
  writeFileSync(
    join(folder, 'hero.meta.json'),
    JSON.stringify({ format: 1, kind: 'assetSettings', id: 'hero', sha256: 0, extra: true }),
  )
  expect(() => readSettings(root.path, 'hero')).toThrow(new Error('Check content/assets/hero.meta.json at sha256.'))
})
