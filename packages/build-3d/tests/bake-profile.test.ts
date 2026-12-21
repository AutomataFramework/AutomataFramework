import { afterEach, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readRgba3D } from '@automataframework/3d/bake'
import { readLightField3D } from '@automataframework/3d/scene'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import * as build from '../src/index.ts'
import { environmentLight } from '../src/features/commands/light.ts'
import { hash } from '../src/features/picture-classes/manifest.ts'

const content = [{ kind: 'sectors3D', id: 'yard', path: 'yard.json' }]
const coarse = build.coarseBakeProfile3D
const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function yard() {
  const cwd = mkdtempSync(join(tmpdir(), 'bake-'))
  roots.push(cwd)
  mkdirSync(join(cwd, 'public'))
  writeFileSync(join(cwd, 'public/automata.json'), JSON.stringify({ content }))
  writeFileSync(join(cwd, 'public/yard.json'), JSON.stringify(example))
  const file = (name: string) => join(cwd, 'public/built/yard', name)
  const manifest = () => JSON.parse(readFileSync(file('manifest.json'), 'utf8'))
  const bake = (profile?: typeof coarse) => build.buildEnvironment3D(cwd, 'yard', profile)
  return { cwd, file, manifest, bake }
}

test('RST-86 only the coarse profile is exported and old test manifests are stale', () => {
  expect(coarse).toEqual({ seed: 7, samples: 2, spacing: 8 })
  expect('testBakeProfile3D' in build).toBe(false)
  const command = build.commands3D.find(({ name }) => name === 'environment build')
  expect(Object.keys(command!.input.shape)).toEqual(['id'])
  const { cwd, file, manifest, bake } = yard()
  expect(bake(coarse)).toEqual({ ok: true, value: ['yard'] })
  expect(build.isBuiltFresh3D(cwd, content, coarse)).toBe(true)
  expect(build.checkBuiltEnvironment3D(cwd, content)[0]?.message).toContain('was baked from an older')
  const record = manifest()
  record.profile = 'test'
  delete record.sha256
  record.sha256 = hash(JSON.stringify(record) + '\n')
  writeFileSync(file('manifest.json'), JSON.stringify(record) + '\n')
  expect(build.checkBuiltEnvironment3D(cwd, content, coarse)[0]?.message).toContain('was baked from an older')
  expect(build.isBuiltFresh3D(cwd, content)).toBe(false)
  expect(bake(coarse)).toEqual({ ok: true, value: ['yard'] })
  expect(manifest().profile).toBe('coarse')
})

test('RST-86 coarse and default bakes share shell UVs, atlas dimensions and two-texel gutters', async () => {
  const { cwd, file, manifest, bake } = yard()
  const plan = build.compileSectors3D(example as build.SectorsPlan3D)
  if (!plan.ok) throw Error()
  const { shell, atlases } = build.buildSurfaces3D(plan.value)
  for (const { charts, size } of atlases)
    for (const { x, y, width, height, lightmapUV } of charts)
      for (const axis of [0, 1]) {
        const values = lightmapUV.filter((_, index) => index % 2 === axis).map((value) => value * size - (axis ? y : x))
        expect(Math.min(...values)).toBe(2)
        expect((axis ? height : width) - Math.ceil(Math.max(...values))).toBe(2)
      }
  async function rebake(profile?: typeof coarse) {
    expect(bake(profile)).toEqual({ ok: true, value: ['yard'] })
    expect(manifest().profile).toBe(profile ? 'coarse' : 'default')
    expect(readFileSync(file('shell.glb'))).toEqual(Buffer.from(shell))
    const world = JSON.parse(readFileSync(file('world.json'), 'utf8'))
    const expected = build.lightHash3D({ world, shell }, profile ?? { seed: 7, samples: 64, spacing: 2 })
    const light = readFileSync(file('light.bin'))
    const { lightmaps } = readLightField3D(light, expected)
    rmSync(file('light.bin'))
    expect((await environmentLight.run({ id: 'yard' }, { cwd, say() {} })).ok).toBe(true)
    expect(readFileSync(file('light.bin'))).toEqual(light)
    return atlases.map(({ region }) => {
      const { width, height } = readRgba3D(lightmaps![region]!)
      return [width, height]
    })
  }
  expect(await rebake(coarse)).toEqual(await rebake())
}, 60000)

test('metre UVs invalidate an otherwise intact version 4 shell', () => {
  const { cwd, file, manifest, bake } = yard()
  expect(bake(coarse).ok).toBe(true)
  const record = manifest()
  expect(record.shellVersion).toBe(5)
  record.shellVersion = 4
  delete record.sha256
  record.sha256 = hash(JSON.stringify(record) + '\n')
  writeFileSync(file('manifest.json'), JSON.stringify(record) + '\n')
  expect(build.isBuiltFresh3D(cwd, content, coarse)).toBe(false)
  expect(bake(coarse)).toEqual({ ok: true, value: ['yard'] })
  expect(manifest().shellVersion).toBe(5)
})
