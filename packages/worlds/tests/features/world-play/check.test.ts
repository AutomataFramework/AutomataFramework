import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { cli } from '../../../../tools/tests/lib/tools.ts'
import room from '../../fixtures/play-room/room.json' with { type: 'json' }
import { goals } from '../../fixtures/play-room/game.ts'

const names = ['life', 'levels', 'goals']
async function check(extensions = names, scene = room) {
  const cwd = mkdtempSync(join(tmpdir(), 'play-room-'))
  try {
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    for (const part of ['worlds', '3d', 'physics', 'extensions'])
      symlinkSync(resolve(import.meta.dirname, '../../../..', part), join(modules, part), 'junction')
    const folder = join(cwd, 'public')
    mkdirSync(join(folder, 'content'), { recursive: true })
    const assets = ['checkpoint', 'second'].map((id) => ({ id, kind: 'sound', path: id + '.wav' }))
    for (const { path } of assets) writeFileSync(join(folder, path), new Uint8Array([1]))
    const cellar = {
      format: 1,
      id: 'cellar',
      kind: 'places',
      doors: [{ id: 'stairs', to: 'cellar', arrive: 'stairs', position2D: { x: 0, y: 0 } }],
      checkpoints: [],
      signs: [],
    }
    const content = [room, goals, cellar].map(({ id, kind }) => ({ id, kind, path: 'content/' + id + '.json' }))
    mkdirSync(join(cwd, 'messages'))
    writeFileSync(join(cwd, 'messages/en.json'), JSON.stringify({ Reach: 'Reach', Escape: 'Escape' }))
    for (const file of [scene, goals, cellar])
      writeFileSync(join(folder, 'content', file.id + '.json'), JSON.stringify(file, null, 2))
    writeFileSync(
      join(folder, 'automata.json'),
      JSON.stringify({
        format: 1,
        id: 'test',
        name: 'Test',
        size: [320, 180],
        languages: ['en'],
        start: 'play',
        content,
        assets,
        extensions,
      }),
    )
    const { code: status, said } = await cli(cwd, ['check'])
    const lines = said.split('\n')
    return { status, text: lines.join('\n') }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
test('PHY-52 automata check accepts a complete room', async () => {
  const valid = await check()
  expect(valid.status, valid.text).toBe(0)
})
for (const missing of names)
  test('PHY-52 check names missing ' + missing, async () => {
    const result = await check(names.filter((name) => name !== missing))
    expect(result.status).toBe(1)
    expect(result.text).toContain('"' + missing + '"')
  })
for (const [name, field] of [
  ['cellar', 'level'],
  ['stairs', 'door'],
  ['escape', 'goal'],
] as const)
  test('PHY-52 check names missing ' + field, async () => {
    const broken = JSON.parse(JSON.stringify(room).replaceAll('"' + name + '"', '"unknown"'))
    const result = await check(names, broken)
    expect(result.status).toBe(1)
    expect(result.text).toContain(field === 'level' ? 'No places file named "unknown" is listed.' : 'Missing ' + field)
  })
test('PHY-52 landing feel and world play remain independent', () => {
  const root = resolve(import.meta.dirname, '../../../src/play')
  expect(readFileSync(join(root, 'play.ts'), 'utf8')).not.toContain('./feel.ts')
  expect(readFileSync(join(root, 'feel.ts'), 'utf8')).not.toContain('./play.ts')
})
