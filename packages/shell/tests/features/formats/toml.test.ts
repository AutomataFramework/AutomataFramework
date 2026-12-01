import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { loadGame } from '@automataframework/core'
import { defineShellKinds } from '../../../src/features/formats/formats.ts'

const fixtures = `${import.meta.dir}/../../fixtures`
const read = (path: string): string => readFileSync(`${fixtures}/${path}`, 'utf8')

const game = (ext: 'json' | 'toml') => {
  const files: Record<string, string> = {
    'automata.json': JSON.stringify({
      format: 1,
      id: 'twins',
      name: 'Twins',
      size: [320, 180],
      languages: ['en'],
      start: 'menu',
      content: [
        { id: 'flow', kind: 'flow', path: `content/flow.${ext}` },
        { id: 'theme', kind: 'theme', path: `content/theme.${ext}` },
      ],
      assets: [],
    }),
    [`content/flow.${ext}`]: ext === 'json' ? read('test-game/public/content/flow.json') : read('toml/flow.toml'),
    [`content/theme.${ext}`]: ext === 'json' ? read('themes/dark.json') : read('toml/dark.toml'),
  }
  return async (path: string) => {
    const text = files[path]
    if (text === undefined) throw new Error('missing')
    return text
  }
}

test('a theme and a flow written as .toml load the same as their JSON twins', async () => {
  defineShellKinds()
  const fromJson = await loadGame(game('json'))
  const fromToml = await loadGame(game('toml'))
  if (!fromJson.ok || !fromToml.ok) throw new Error('both should load')
  expect(fromToml.value.files).toEqual(fromJson.value.files)
})
