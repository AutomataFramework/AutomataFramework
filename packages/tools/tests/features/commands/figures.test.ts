import { expect, test, afterEach } from 'bun:test'
import { mkdirSync, readFileSync, writeFileSync, rmSync, symlinkSync, copyFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import { bendy } from '../../../../3d/tests/lib/figure-fixture.ts'
import { glb, splatFile } from '../../../../3d/tests/lib/glb.ts'
import data from '../../../../3d/tests/fixtures/figures/bendy.json' with { type: 'json' }

const packages = resolve(import.meta.dir, '../../../..')
const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture(installed = true) {
  const root = templateGame()
  roots.push(root)
  const modules = join(root, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  if (installed) symlinkSync(join(packages, '3d'), join(modules, '3d'), 'junction')
  symlinkSync(join(packages, 'core'), join(modules, 'core'), 'junction')
  const path = join(root, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.content.push({ id: 'bendy', kind: 'figure3D', path: 'content/bendy.json' })
  manifest.assets.push({ id: 'body', kind: 'model3D', path: 'body.glb' })
  writeFileSync(path, JSON.stringify(manifest))
  writeFileSync(join(root, 'public/content/bendy.json'), JSON.stringify(data))
  copyFileSync(join(packages, '3d/tests/fixtures/figure-game/game.ts'), join(root, 'src/game.ts'))
  const model = join(root, 'public/body.glb')
  writeFileSync(model, glb(bendy()))
  return { root, model }
}
test('FIG-17 missing package', async () => {
  const { root } = fixture(false)
  expect((await cli(root, ['check'])).said).toContain('Add @automataframework/3d')
})
test('FIG-17 checks the skin and clip against the model', async () => {
  const { root, model } = fixture()
  const good = await cli(root, ['check'])
  expect(good.code, good.said).toBe(0)
  async function reject(reason: string, edit: (source: ReturnType<typeof bendy>['source']) => void) {
    const file = bendy()
    edit(file.source)
    writeFileSync(model, glb(file))
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(1)
    expect(result.said).toContain('public/body.glb')
    expect(result.said.split(reason)).toHaveLength(2)
  }
  await reject('no skin', (source) => {
    Reflect.deleteProperty(source.nodes[0]!, 'skin')
  })
  await reject('129 joints', (source) => {
    const skin = source.skins[0]!
    Reflect.deleteProperty(skin, 'inverseBindMatrices')
    for (let i = 7; i < 129; i++)
      skin.joints.push(source.nodes.push({ name: 'extra' + i, children: [], scale: [1, 1, 1] }) - 1)
  })
  await reject('no clip named', (source) => {
    source.animations[0]!.name = 'Other'
  })
  await reject('rig lacks', (source) => {
    source.animations[0]!.channels[0]!.target.node = 0
  })
})
test('FIG-18 play, record and replay the hand crossing', async () => {
  const { root } = fixture()
  const played = await cli(root, ['play', '--ticks', '20'])
  expect(played.said).toContain('"score":1')
  const kept = await cli(root, ['record', '--inputs', '[[20,{}]]'])
  expect(kept.code, kept.said).toBe(0)
  expect(await cli(root, ['replay'])).toEqual({ code: 0, said: 'All 1 plays end the same as when they were kept.' })
})
test('FIG-20 removing the last listed figure clears it on the next load', async () => {
  const { root } = fixture()
  expect((await cli(root, ['play', '--ticks', '1'])).code).toBe(0)
  const path = join(root, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.content.pop()
  writeFileSync(path, JSON.stringify(manifest))
  await expect(cli(root, ['play', '--ticks', '1'])).rejects.toThrow('but it was not loaded')
})

test('FIG-17 check rejects a splat-only figure model once even when a clip shares it', async () => {
  const { root, model } = fixture()
  const path = join(root, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.assets.find((asset: { id: string }) => asset.id === 'body').surface = 'splat'
  writeFileSync(path, JSON.stringify(manifest))
  writeFileSync(model, glb(splatFile()))
  writeFileSync(
    join(root, 'public/content/bendy.json'),
    JSON.stringify({ ...data, clips: [{ id: 'wave', name: 'wave', clip: 'Wave', model: 'body' }] }),
  )
  const result = await cli(root, ['check'])
  expect(result.code, result.said).toBe(1)
  expect(result.said).toContain('public/body.glb')
  expect(result.said.split('body.glb has no triangle mesh.')).toHaveLength(2)
})

test('check notes ordered modifiers and rejects a missing joint in the playing rig', async () => {
  const { root } = fixture()
  const path = join(root, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  const wave = {
    kind: 'clip3D',
    id: 'wave',
    format: 1,
    source: { model: 'body', clip: 'Wave' },
    framesPerSecond: 24,
    loop: true,
    markers: [],
  }
  const correction = {
    type: 'twoBoneIK',
    root: 'spineLower',
    middle: 'upperArmLeft',
    tip: 'handLeft',
    target: { subject: 'switch' },
  }
  const gesture = {
    kind: 'animation3D',
    format: 1,
    id: 'gesture',
    parameters: {},
    layers: [{ id: 'body', start: 'one', states: [{ id: 'one', clip: 'wave' }], transitions: [] }],
    modifiers: [
      { ...correction, id: 'first' },
      { ...correction, id: 'last' },
      { type: 'physicalBone', joints: ['head'], blend: 0, id: 'fall' },
    ],
  }
  for (const file of [wave, gesture]) {
    const entry = { kind: file.kind, id: file.id, path: 'content/' + file.id + '.json' }
    manifest.content.push(entry)
    writeFileSync(join(root, 'public', entry.path), JSON.stringify(file))
  }
  writeFileSync(path, JSON.stringify(manifest))
  const good = await cli(root, ['check', '--write'])
  expect(good.code, good.said).toBe(0)
  expect(good.said).toContain('upperArmLeft in order: first then last')
  expect(good.said).not.toContain('M4B.7')
  expect(good.said).not.toContain('moves no joints')
  const file = join(root, 'public/content/gesture.json')
  writeFileSync(file, readFileSync(file, 'utf8').replace('"head"', '"nose"'))
  const bad = await cli(root, ['check'])
  expect(bad.code).toBe(1)
  expect(bad.said).toContain('missing joint "nose"')
})
