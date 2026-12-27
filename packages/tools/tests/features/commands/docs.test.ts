import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { cli, mcp } from '../../lib/tools.ts'

const cwd = import.meta.dir
const page = 'guides/first-2d.md'
const search = async (query: string) => (await mcp(cwd, 'search_docs', { action: 'search', query })).said

test('docs: command line finds installed API pages and reads the cheatsheet', async () => {
  const results = await cli(cwd, ['docs', '--action', 'search', '--query', 'sharedDeepMap'])
  expect(results.code).toBe(0)
  expect(results.said).toContain('api/core.md')
  const sheet = await cli(cwd, ['docs', '--action', 'read', '--path', 'cheatsheet.md'])
  expect(sheet.said.trim()).toBe(readFileSync('docs/cheatsheet.md', 'utf8').trim())
})

test('docs: search matches every word across a page and prefers a line with all words', async () => {
  expect(await search('2d light planes')).toContain('api/2d.md — # 2d')
  expect(await search('api/2d.md planes')).toContain('api/2d.md — export type Scene2D')
  expect(await search('nano stores sharedDeepMap')).toContain(page + ' — The starter uses Nano Stores')
  expect(await search('yard sharedDeepMap')).toContain(page + ' — In `src/things.ts`, `sharedDeepMap`')
  expect(await search('2d light missingword')).toBe('No matching pages.')
})

test('docs: MCP searches and reads the installed guides offline', async () => {
  const results = await mcp(cwd, 'search_docs', { action: 'search', query: 'FIRST 2D' })
  expect(results.error).toBe(false)
  expect(results.said).toContain(page)
  expect(await mcp(cwd, 'search_docs', { action: 'read', path: page })).toEqual({
    error: false,
    said: readFileSync('docs/' + page, 'utf8'),
  })
  const invalid = ['../package.json', 'guides/../cheatsheet.md', 'missing.md', undefined]
  const responses = await Promise.all(invalid.map((path) => mcp(cwd, 'search_docs', { action: 'read', path })))
  for (const response of responses) expect(response.error).toBe(true)
  expect((await mcp(cwd, 'search_docs', { action: 'search', query: ' ' })).error).toBe(true)
})
