import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { cli } from '../../../../tools/tests/lib/tools.ts'
import { manifest } from '../../../../3d/tests/lib/blockout/game.ts'
import { glb } from '../../../../3d/tests/lib/glb.ts'
import { harbour } from '../../fixtures/harbour/harbour.ts'
async function check(data: unknown, installed = true, destination = false) {
  const cwd = mkdtempSync(join(tmpdir(), 'harbour-'))
  try {
    const folder = join(cwd, 'public')
    mkdirSync(join(folder, 'content'), { recursive: true })
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    for (const name of installed ? ['3d', 'worlds'] : ['3d'])
      symlinkSync(resolve(import.meta.dirname, '../../../..', name), join(modules, name), 'junction')
    const entry = { id: 'harbour', kind: 'environment3D', path: 'content/harbour.json' }
    const assets = [
      { id: 'tree-oak', kind: 'model3D', path: 'tree.glb' },
      { id: 'pin', kind: 'image', path: 'pin.png' },
    ]
    writeFileSync(join(folder, 'pin.png'), new Uint8Array([1]))
    writeFileSync(join(folder, 'tree.glb'), glb())
    const content = [entry]
    if (destination) {
      const target = { ...entry, id: 'port', path: 'content/port.json' }
      content.push(target)
      writeFileSync(join(folder, target.path), JSON.stringify({ ...valid, id: 'port' }))
    }
    writeFileSync(join(folder, 'automata.json'), JSON.stringify({ ...manifest, content, assets }, null, 2))
    writeFileSync(join(folder, entry.path), JSON.stringify(data, null, 2))
    const { code: status, said } = await cli(cwd, ['check'])
    const lines = said.split('\n')
    return { status, lines }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
const valid = { ...harbour, pieces: { ...harbour.pieces, oak: { model: 'tree-oak' } } }
test('PHY-68 check accepts the harbour with a matching asset', async () => {
  expect((await check(valid)).status).toBe(0)
})
const quay = harbour.sectors[0]!
for (const [name, data, fix] of [
  ['sector', { ...valid, portals: [{ ...harbour.portals[0], to: 'missing' }] }, 'Choose an id from sectors'],
  [
    'piece',
    { ...valid, sectors: [{ ...quay, pieces: [{ ...quay.pieces![0], piece: 'missing' }] }, harbour.sectors[1]] },
    'Choose an id from pieces',
  ],
  [
    'model',
    { ...valid, pieces: { ...valid.pieces, oak: { model: 'missing' } } },
    'No model3D asset named "missing" is listed.',
  ],
  ['surface', harbour, 'splats'],
  ['duplicate', { ...valid, sectors: [...harbour.sectors, { ...quay, pieces: [] }] }, 'unique id'],
  ['package', valid, '@automataframework/worlds'],
] as const)
  test('PHY-68 check locates and fixes ' + name, async () => {
    const { status, lines } = await check(data, name !== 'package')
    expect(status).toBe(1)
    expect(lines[0]).toMatch(/^public\/(content\/harbour|automata)\.json, line [1-9][0-9]*:/)
    expect(lines[0]).toContain(fix)
  })

const arrival = { environment: 'port', sector: 'quay', portal: 'gate' }
const connected = (to: typeof arrival) => ({ ...valid, portals: [{ ...valid.portals[0], to }] })
test('automata check accepts a complete link to a second environment', async () => {
  expect((await check(connected(arrival), true, true)).status).toBe(0)
})
for (const key of ['environment', 'sector', 'portal']) {
  test('automata check locates a missing arrival ' + key, async () => {
    const data = connected({ ...arrival, [key]: 'missing' })
    const line =
      JSON.stringify(data, null, 2)
        .split('\n')
        .findIndex((row) => row.includes('"missing"')) + 1
    const { status, lines } = await check(data, true, true)
    expect(status).toBe(1)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toStartWith('public/content/harbour.json, line ' + line + ':')
    expect(lines[0]).toContain('missing')
  })
}
