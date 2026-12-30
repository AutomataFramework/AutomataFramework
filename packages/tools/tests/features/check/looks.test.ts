import { expect, test } from 'bun:test'
import { mkdirSync, symlinkSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
test('automata check accepts all built-in looks with 3D and requires custom look packages', async () => {
  const root = templateGame()
  try {
    const file = join(root, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    const path = join(root, 'package.json')
    const game = JSON.parse(readFileSync(path, 'utf8'))
    async function check(look: string | { preset: string; mood: string }) {
      writeFileSync(file, JSON.stringify({ ...manifest, look3D: look }))
      writeFileSync(path, JSON.stringify(game))
      return cli(root, ['check'])
    }
    expect((await check('plain')).said).toContain('needs @automataframework/3d')
    game.dependencies['@automataframework/3d'] = '*'
    expect((await check('plain')).code).toBe(0)
    expect((await check('automata')).code).toBe(0)
    expect((await check('vintage')).code).toBe(0)
    expect((await check('modern')).code).toBe(0)
    expect((await check({ preset: 'modern', mood: 'night' })).code).toBe(0)
    expect((await check('test-look')).said).toContain('needs test-look')
    game.dependencies['test-look'] = '*'
    expect((await check('test-look')).code).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('automata check explains only authored 3D cells without failing the game', async () => {
  const root = templateGame()
  try {
    const file = join(root, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    const path = join(root, 'package.json')
    const game = JSON.parse(readFileSync(path, 'utf8'))
    game.dependencies['@automataframework/3d'] = '*'
    writeFileSync(path, JSON.stringify(game))
    const modules = join(root, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(resolve('packages/3d'), join(modules, '3d'), 'junction')
    const preset = JSON.parse(readFileSync('packages/3d/src/look-presets/vintage.json', 'utf8'))
    manifest.content.push({ id: preset.id, kind: preset.kind, path: 'vintage.json' })
    writeFileSync(file, JSON.stringify(manifest))
    const look = join(root, 'public/vintage.json')
    writeFileSync(look, JSON.stringify(preset, null, 2) + '\n')
    const stock = await cli(root, ['check'])
    expect(stock.said).not.toContain('is unread')
    expect(stock.code, stock.said).toBe(0)
    preset.passes.low.ambientOcclusion = 'half'
    preset.passes.low.contactShadows = 16
    writeFileSync(look, JSON.stringify(preset, null, 2) + '\n')
    const changed = await cli(root, ['check'])
    expect(changed.said).not.toContain('passes.low.ambientOcclusion')
    expect(changed.said).toContain('Needs the sun term, which the retro forward pass alone holds.')
    expect(changed.said).not.toContain('passes.high')
    expect(changed.code, changed.said).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

async function withLook(check: (filters: (steps: unknown[]) => Promise<string>, grade: unknown[]) => Promise<void>) {
  const root = templateGame()
  try {
    const file = join(root, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    const path = join(root, 'package.json')
    const game = JSON.parse(readFileSync(path, 'utf8'))
    game.dependencies['@automataframework/3d'] = '*'
    writeFileSync(path, JSON.stringify(game))
    const modules = join(root, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(join(import.meta.dirname, '../../../../3d'), join(modules, '3d'), 'junction')
    const look = JSON.parse(
      readFileSync(join(import.meta.dirname, '../../../../3d/src/look-presets/vintage.json'), 'utf8'),
    )
    manifest.content.push({ id: look.id, uid: look.uid, kind: 'look3D', path: 'content/vintage.json' })
    writeFileSync(file, JSON.stringify(manifest))
    await check(async (filters) => {
      writeFileSync(join(root, 'public/content/vintage.json'), JSON.stringify({ ...look, filters }))
      const result = await cli(root, ['check'])
      expect(result.code, result.said).toBe(0)
      return result.said
    }, look.filters)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

test('automata check notes a scene filter before grade and leaves display filters alone', () =>
  withLook(async (check, grade) => {
    const before = (name: string) => check([{ id: 'effect', name, settings: {}, on: true }, ...grade])
    expect(await before('custom')).toContain('apply grade before every other scene filter')
    expect(await before('crt')).not.toContain('apply grade before')
  }))

test.each(['nearest', 'whole', 'sharp'])('automata check considers palette order for %s scaling', (fit) =>
  withLook(async (check, grade) => {
    const palette = { id: 'ink', name: 'paletteSnap', on: true, settings: { palette: 'automata56' } }
    const pixel = { id: 'grid', name: 'pixel', on: true, settings: { fit } }
    const note = 'Put paletteSnap after pixel'
    const paletteFirst = await check([...grade, palette, pixel])
    if (fit === 'sharp') expect(paletteFirst).toContain(note)
    else expect(paletteFirst).not.toContain(note)
    expect(await check([...grade, pixel, palette])).not.toContain(note)
    if (fit === 'sharp') {
      expect(await check([...grade, palette, { ...pixel, on: false }])).not.toContain(note)
      expect(await check([...grade, { ...palette, on: false }, pixel])).not.toContain(note)
    }
  }),
)
