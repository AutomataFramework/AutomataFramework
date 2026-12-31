import { expect, test } from 'bun:test'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { hash } from 'node:crypto'
import { game, image, paid, raw, state, token } from '../../../lib/adapters.ts'

test('T-5 planning makes no requests or writes and redacts the prompt', async () => {
  using project = game()
  await project.brief('albedo', 'wood ' + token)
  const tree = () => readdirSync(project.cwd, { recursive: true })
  const before = tree()
  for (const flag of ['--estimate', '--dry-run']) {
    // oxlint-disable-next-line no-await-in-loop -- Each CLI call reloads the same project.
    const result = await project.run('generate', 'oak', flag)
    expect(result.code, result.said).toBe(0)
    expect(result.said).toContain('[secret]')
    expect(JSON.parse(result.said)).toMatchObject({ adapter: 'studio', estimateUsd: 0.25 })
    expect(result.said).not.toContain(token)
  }
  expect(project.requests).toHaveLength(0)
  expect(tree()).toEqual(before)
})
test('T-6 paid delivery needs consent and saves verified files and provenance', async () => {
  using project = game()
  await project.brief()
  expect((await project.run('generate', 'oak')).said).toContain('--confirm 0.25')
  expect(project.requests).toHaveLength(0)
  expect(existsSync(project.path(state))).toBe(false)
  const result = await project.run(...paid)
  expect(result.code, result.said).toBe(0)
  expect(readFileSync(project.path(raw))).toEqual(Buffer.from(image))
  expect(JSON.parse(project.read(state))).toMatchObject({
    status: 'fetched',
    seed: parseInt(hash('sha256', 'oak.albedo.dry oak').slice(0, 8), 16),
  })
  const ledger = project.read('SOURCE.provenance.json')
  expect(ledger + project.read(state) + result.said).not.toContain(token)
  expect(JSON.parse(ledger).assets['oak.albedo']).toMatchObject({
    adapter: 'studio',
    costUsd: 0.25,
    rawSha256: [hash('sha256', image)],
  })
})
test('comma-separated references reach the adapter in order with their bytes', async () => {
  using project = game()
  await project.brief()
  writeFileSync(project.path('first.png'), new Uint8Array([1]))
  writeFileSync(project.path('second.png'), new Uint8Array([2]))
  const result = await project.run(...paid, '--input', ' first.png , second.png ')
  expect(result.code, result.said).toBe(0)
  expect(await project.requests[0]!.json()).toMatchObject({
    inputs: [
      { path: 'first.png', bytes: { 0: 1 } },
      { path: 'second.png', bytes: { 0: 2 } },
    ],
  })
})
test.each(['', 'first.png,,second.png', 'first.png,  '])(
  'an empty reference in "%s" stops generation',
  async (input) => {
    using project = game()
    await project.brief()
    const result = await project.run(...paid, '--input', input)
    expect(result.code).toBe(1)
    expect(result.said).toContain('input')
    expect(project.requests).toHaveLength(0)
  },
)

test('T-7 a stock match or search error stops generation until explicitly skipped', async () => {
  using project = game()
  await project.brief()
  const run = () => project.run('generate', 'oak', '--confirm', '0.25')
  const match = await run()
  expect(match.code).toBe(1)
  expect(match.said).toContain('library:oak Dry oak')
  expect(match.said).toContain('Run automata asset fetch oak --pick <source:id>, or add --skip-stock.')
  project.network['library.test/search'] = () => new Response('no', { status: 503 })
  expect((await run()).said).toBe('Could not look for free files. Add --skip-stock to continue.')
  expect(project.requests.map((item) => new URL(item.url).host)).toEqual([
    'ambientcg.com',
    'api.polyhaven.com',
    'library.test',
    'ambientcg.com',
    'api.polyhaven.com',
    'library.test',
  ])
  expect((await project.run(...paid)).code).toBe(0)
  expect(project.requests[6]?.method).toBe('POST')
})
test('T-8 search shows only CC0 results and refuses numeric picks', async () => {
  using project = game()
  await project.brief()
  const result = await project.run('fetch', 'oak', '--query', 'bark')
  expect(result).toEqual({
    code: 0,
    said: 'Source: ambientCG\nSource: Poly Haven\nSource: Library\n1. library:oak  Dry oak  CC0-1.0  https://library.test/oak',
  })
  expect(project.requests[0]?.url).toEndWith('?type=Material&q=bark&limit=5&include=downloadData')
  expect(project.requests[1]?.url).toEndWith('?q=bark&t=textures&limit=5')
  expect(project.requests[2]?.url).toEndWith('?words=bark&limit=5')
  expect((await project.run('fetch', 'oak', '--pick', '1')).said).toContain('source:id')
  expect(project.requests).toHaveLength(3)
  expect(readdirSync(project.path('intake'))).toEqual(['briefs'])
  expect(existsSync(project.path('SOURCE.provenance.json'))).toBe(false)
})
test('T-9 reuse matching digests and advance the seed on --again', async () => {
  using project = game()
  await project.brief()
  expect((await project.run(...paid)).code).toBe(0)
  const previous = JSON.parse(project.read(state))
  project.requests.length = 0
  expect((await project.run('generate', 'oak')).code).toBe(0)
  expect(project.requests).toHaveLength(0)
  writeFileSync(project.path(raw), 'edited')
  expect((await project.run('generate', 'oak')).said).toContain('--confirm')
  expect((await project.run(...paid, '--again')).code).toBe(0)
  expect(JSON.parse(project.read(state)).seed).toBe(previous.seed + 1)
  expect(project.requests).toHaveLength(3)
})
test('T-10 a pending task resumes without a second submission', async () => {
  using project = game()
  await project.brief()
  const poll = project.network['studio.test/task-4']!
  project.network['studio.test/task-4'] = () => new Response(token, { status: 503 })
  expect((await project.run(...paid)).said).toBe('Studio answered 503. [secret]')
  expect(JSON.parse(project.read(state))).toMatchObject({ status: 'pending', taskId: 'task-4' })
  project.network['studio.test/task-4'] = poll
  expect((await project.run(...paid)).code).toBe(0)
  expect(project.requests.map((item) => new URL(item.url).pathname)).toEqual(['/create', '/task-4', '/task-4', '/oak'])
  expect(project.waits).toEqual([500, 500])
})

test('one request covers all material maps and changed reference bytes invalidate the result', async () => {
  using project = game()
  await project.brief()
  await project.brief('normal')
  project.settings({ promptSuffix: { pbr: 'soft light' }, models: { studio: 'standard' } })
  const path = project.path('reference.png')
  writeFileSync(path, image)
  const result = await project.run(...paid, '--input', 'reference.png')
  expect(result.code, result.said).toBe(0)
  expect(project.requests.filter((item) => item.method === 'POST')).toHaveLength(1)
  const record = JSON.parse(project.read(state))
  expect(record.files).toEqual([raw, 'intake/textures/oak.normal.png'])
  expect(record.provenance.prompt).toEndWith('soft light')
  expect(record.provenance.model).toBe('standard')
  writeFileSync(path, 'changed')
  expect((await project.run('generate', 'oak', '--input', 'reference.png')).said).toContain('--confirm')
})
