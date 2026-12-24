import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

function gameWith(overrides: object): string {
  const dir = templateGame()
  const path = join(dir, 'public/automata.json')
  writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), overrides }, null, 2))
  return dir
}

test('check takes the eight built-in tags', async () => {
  const tags = ['web', 'itch', 'ruken', 'wavedash', 'desktop', 'mobile', 'touch', 'debug']
  const dir = gameWith(Object.fromEntries(tags.map((tag) => [tag, { start: 'play' }])))
  expect(await cli(dir, ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
})

test('check names a tag that nothing applies, with the closest names', async () => {
  const dir = gameWith({ debug: { start: 'play' }, mobil: { start: 'play' } })
  const lines = readFileSync(join(dir, 'public/automata.json'), 'utf8').split('\n')
  const line = lines.findIndex((text) => text.includes('"mobil"')) + 1
  const { code, said } = await cli(dir, ['check'])
  expect(code).toBe(1)
  expect(said).toBe(
    `public/automata.json, line ${line}: "mobil" is not a tag. Closest names: "mobile". Use one of: web, itch, ruken, wavedash, desktop, mobile, touch, debug.`,
  )
})

test('check names a setting that a tag may not replace', async () => {
  const { code, said } = await cli(gameWith({ mobile: { content: [] } }), ['check'])
  expect(code).toBe(1)
  expect(said).toMatch(/^public\/automata\.json, line \d+: A tag cannot replace "content"\. Take it out\./)
})
