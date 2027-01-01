import { automataBase } from '../../../../base-figures/src/index.ts'
import { afterEach, expect, spyOn, test } from 'bun:test'
import { cpSync, readdirSync, readFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { testShell } from '../../../../../tests/lib/test-shell.ts'
import { chromium } from 'playwright-core'
import * as resolver from '../../../src/lib/beside.ts'
import { scenesFor } from '../../../src/check-models/models.ts'
import { loadCommands } from '../../../src/index.ts'
import { asWritten, cli, mcp, toolNames, templateGame } from '../../lib/tools.ts'
import { withoutScene } from '../../lib/own-content.ts'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function game() {
  const cwd = mkdtempSync(join(tmpdir(), 'packs-'))
  roots.push(cwd)
  const modules = join(cwd, 'node_modules')
  mkdirSync(modules)
  symlinkSync(join(import.meta.dirname, '../../../node_modules/zod'), join(modules, 'zod'), 'junction')
  return cwd
}

function install(cwd: string, name: string, entry: string, commands: string[]) {
  const folder = join(cwd, 'node_modules/@automataframework', name, 'dist')
  mkdirSync(folder, { recursive: true })
  writeFileSync(
    join(folder, entry + '.js'),
    `
    import { z } from 'zod'
    export const commands = ${JSON.stringify(commands)}.map(name => ({
      name, tool: name.includes(' ') ? name.replace(' ', '_') : name + '_frames',
      summary: 'Try ' + name, input: z.object({ id: z.string().optional() }),
      async run({ id }, io) {
        if (['inspect', 'measure', 'asset prepare'].includes(name)) {
          const page = await io.browser()
          await page.close()
        }
        io.say(name + ' ' + id)
        return { ok: true, value: null }
      },
    }))
  `,
  )
}

test('RST-2 each game lists and runs its own pack commands on the command line and MCP', async () => {
  const empty = game()
  const cwd = game()
  const builtins = await loadCommands(empty)
  const names = ['environment build', 'environment light', 'figure author']
  install(cwd, 'world-builder', 'index', names.slice(0, 2))
  install(cwd, 'characters', 'author', names.slice(2))
  const commands = await loadCommands(cwd)
  expect(commands.map(({ name }) => name)).toEqual([...builtins.map(({ name }) => name), ...names])
  expect((await cli(cwd, ['--help'])).said.split('\n').slice(1)).toEqual([
    ...commands.map(({ name, summary }) => `  ${name}: ${summary}`),
    '  dev: Preview a game on this computer or another device.',
  ])
  expect(await toolNames(cwd)).toEqual([
    ...builtins.map(({ tool }) => tool),
    ...names.map((name) => name.replace(' ', '_')),
  ])
  expect(await cli(cwd, ['environment', 'build', 'yard'])).toEqual({ code: 0, said: 'environment build yard' })
  expect(await cli(cwd, ['environment', 'light', '--id', 'yard'])).toEqual({ code: 0, said: 'environment light yard' })
  expect(await mcp(cwd, 'environment_build', { id: 'yard' })).toEqual({ error: false, said: 'environment build yard' })
  expect(await mcp(cwd, 'figure_author', { id: 'hero' })).toEqual({ error: false, said: 'figure author hero' })
  expect(await toolNames(empty)).toEqual(builtins.map(({ tool }) => tool))
  expect(await cli(empty, ['environment', 'build'])).toEqual({
    code: 1,
    said: 'Add @automataframework/world-builder to the game to use environment.',
  })
  expect(await cli(empty, ['figure', 'author'])).toEqual({
    code: 1,
    said: 'Add @automataframework/characters to the game to use figure.',
  })
})

test('RST-90 checks share the resolver and each interface looks up each pack once', async () => {
  const cwd = game()
  const lookup = spyOn(resolver, 'beside')
  try {
    await scenesFor(cwd)
    expect(lookup.mock.calls.map(([, name, entry]) => [name, entry])).toEqual([
      ['@automataframework/3d', 'bake'],
      ['@automataframework/3d', 'scene'],
      ['@automataframework/physics', 'kinds'],
      ['@automataframework/worlds', 'index'],
    ])
    const expected: [string, string, string][] = [
      [cwd, '@automataframework/world-builder', 'index'],
      [cwd, '@automataframework/characters', 'author'],
    ]
    lookup.mockClear()
    await cli(cwd, [])
    expect(lookup.mock.calls).toEqual(expected)
    lookup.mockClear()
    await toolNames(cwd)
    expect(lookup.mock.calls).toEqual(expected)
  } finally {
    lookup.mockRestore()
  }
})

test('RST-90 a missing browser gives one installation sentence for inspection, measurement and decoding', async () => {
  const cwd = game()
  install(cwd, 'world-builder', 'index', ['inspect', 'inspect compare', 'measure', 'asset prepare'])
  const launch = spyOn(chromium, 'launch').mockRejectedValue(new Error('missing'))
  try {
    expect(await cli(cwd, ['inspect', 'compare', 'yard'])).toEqual({ code: 0, said: 'inspect compare yard' })
    expect(launch).not.toHaveBeenCalled()
    const said = 'Run npx playwright-core install chromium in the game folder to install a browser.'
    expect(await cli(cwd, ['inspect'])).toEqual({ code: 1, said })
    expect(await cli(cwd, ['measure'])).toEqual({ code: 1, said })
    expect(await mcp(cwd, 'asset_prepare')).toEqual({ error: true, said })
  } finally {
    launch.mockRestore()
  }
})

test('RST-2 environment check reads the same plans without writing through CLI and MCP', async () => {
  const cwd = game()
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules)
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  const folder = join(cwd, 'public')
  mkdirSync(folder)
  const source = readFileSync(join(import.meta.dirname, '../../../../../docs/examples/sectors3D.json'), 'utf8')
  writeFileSync(join(folder, 'yard.json'), source)
  const content = ['yard', 'missing'].map((id) => ({ id, kind: 'sectors3D', path: id + '.json' }))
  writeFileSync(join(folder, 'automata.json'), JSON.stringify({ content }))
  expect(await toolNames(cwd)).toEqual(expect.arrayContaining(['anatomy_list', 'anatomy_audit']))
  const kits = await cli(cwd, ['anatomy', 'list'])
  expect(kits.said).toContain('window-frame')
  expect((await mcp(cwd, 'anatomy_list')).said).toContain(kits.said)
  expect(await cli(cwd, ['anatomy', 'audit', 'yard'])).toEqual({ code: 0, said: 'Audited yard.' })
  expect(await mcp(cwd, 'anatomy_audit', { id: 'yard' })).toEqual({
    error: false,
    said: 'Audited yard.\n[\n  "yard"\n]',
  })
  expect(await cli(cwd, ['environment', 'check', 'yard'])).toEqual({ code: 0, said: 'Checked yard.' })
  expect(await mcp(cwd, 'environment_check', { id: 'yard' })).toEqual({
    error: false,
    said: 'Checked yard.\n[\n  "yard"\n]',
  })
  expect((await cli(cwd, ['environment', 'check'])).said).toContain('missing.json')
  expect(readFileSync(join(folder, 'yard.json'), 'utf8')).toBe(source)
  expect(readdirSync(folder).toSorted()).toEqual(['automata.json', 'yard.json'])
  writeFileSync(join(folder, 'yard.json'), JSON.stringify({ ...JSON.parse(source), openings: [] }))
  expect((await mcp(cwd, 'environment_check', { id: 'yard' })).said).toContain('walking route')
})

test('RST-2 splats scatter writes identical files through CLI and MCP', async () => {
  const cwd = game()
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules)
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  expect((await cli(cwd, ['--help'])).said).toContain('asset prepare')
  const toolList = await toolNames(cwd)
  const help = (await cli(cwd, ['--help'])).said
  for (const verb of ['prepare', 'inspect', 'budget', 'place', 'list']) {
    expect(toolList).toContain('asset_' + verb)
    expect(help).toContain('asset ' + verb)
  }
  expect(help).toContain('measure')
  expect(toolList).toContain('measure_frames')
  expect((await cli(cwd, ['--help'])).said).toContain('splats scatter')
  expect(await toolNames(cwd)).toContain('splats_scatter')
  const root = join(cwd, 'public')
  mkdirSync(root)
  const path = join(root, 'grove.json')
  const source = readFileSync(join(import.meta.dirname, '../../../../../docs/examples/splat-scatter.json'), 'utf8')
  writeFileSync(path, source)
  const entry = { id: 'grove', kind: 'sectors3D', path: 'grove.json' }
  writeFileSync(join(root, 'automata.json'), JSON.stringify({ content: [entry] }))
  expect((await cli(cwd, ['splats', 'scatter', 'grove'])).code).toBe(0)
  const folder = join(root, 'built/grove')
  const names = readdirSync(folder).toSorted()
  expect(names).toEqual(['cloud', 'hedge', 'hills', 'ivy', 'leaves', 'mist', 'moss'].map((id) => id + '.splat.glb'))
  const files = () => names.map((name) => readFileSync(join(folder, name)))
  const first = files()
  rmSync(folder, { recursive: true })
  expect((await mcp(cwd, 'splats_scatter')).error).toBe(false)
  expect(files()).toEqual(first)
  expect((await cli(cwd, ['splats', 'scatter', 'missing'])).code).toBe(1)
  writeFileSync(path, source.replace('"canopy"', '"building"'))
  const refusal = await mcp(cwd, 'splats_scatter', { id: 'grove' })
  expect(refusal.error).toBe(true)
  expect(refusal.said).toMatch(/^grove\.json, line \d+: [^.]*canopy[^.]*vista[^.]*building[^.]*\.$/)
  expect(await cli(cwd, ['splats', 'scatter'])).toEqual({ code: 1, said: refusal.said })
  writeFileSync(path, source.replace('asset:elm', 'asset:missing'))
  expect((await cli(cwd, ['splats', 'scatter'])).said).toContain('Cannot scatter leaves')
  expect(files()).toEqual(first)
  writeFileSync(path, source)
  rmSync(folder, { recursive: true })
  symlinkSync(cwd, folder, 'junction')
  expect((await cli(cwd, ['splats', 'scatter'])).code).toBe(1)
  expect(readdirSync(cwd)).not.toContain('leaves.splat.glb')
})

test('RST-2 environment light rebakes built geometry through CLI and MCP', async () => {
  const cwd = game()
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules)
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  const folder = join(cwd, 'public/built/yard')
  mkdirSync(folder, { recursive: true })
  expect(await cli(cwd, ['environment', 'light', 'yard'])).toEqual({
    code: 1,
    said: 'Build the sector geometry before baking light.',
  })
  const { buildSurfaces, buildWorld, compileSectors } = await import('../../../../world-builder/src/index.ts')
  const source = readFileSync(join(import.meta.dirname, '../../../../../docs/examples/sectors3D.json'), 'utf8')
  const plan = compileSectors(JSON.parse(source))
  if (!plan.ok) throw Error()
  const shell = buildSurfaces(plan.value).shell
  writeFileSync(join(folder, 'shell.glb'), shell)
  writeFileSync(join(folder, 'world.json'), JSON.stringify(buildWorld(plan.value, ['door'])))
  writeFileSync(join(cwd, 'public/automata.json'), JSON.stringify({ content: [{ kind: 'sectors3D', id: 'yard' }] }))
  expect(await cli(cwd, ['environment', 'light'])).toEqual({ code: 0, said: 'Baked light for yard.' })
  const path = join(folder, 'light.bin')
  const first = readFileSync(path)
  expect(readdirSync(folder)).not.toContain('bake')
  expect(await cli(cwd, ['environment', 'light', 'yard', '--keep'])).toEqual({ code: 0, said: 'Baked light for yard.' })
  expect(readdirSync(join(folder, 'bake')).toSorted()).toEqual([
    'geometry.bin',
    'light.bin',
    'report.json',
    'scene.json',
  ])
  expect(readFileSync(path)).toEqual(first)
  expect(first.toString('ascii', 32, 36)).toBe('LITE')
  expect(first.readUInt32LE(36)).toBe(2)
  const { readLightField } = await import('../../../../3d/src/scene.ts')
  expect(Object.keys(readLightField(first).lightmaps!).toSorted()).toEqual(['north', 'south'])
  rmSync(path)
  expect((await mcp(cwd, 'environment_light', { id: 'yard' })).error).toBe(false)
  expect(readFileSync(path)).toEqual(first)
  expect(readFileSync(join(folder, 'shell.glb'))).toEqual(Buffer.from(shell))
  const manifest = join(cwd, 'public/automata.json')
  const outside = join(cwd, 'outside.json')
  writeFileSync(outside, readFileSync(manifest))
  rmSync(manifest)
  symlinkSync(outside, manifest)
  expect(await cli(cwd, ['environment', 'light'])).toEqual({
    code: 1,
    said: 'Build the sector geometry before baking light.',
  })
}, 120000)

test('automata check reports navigation milestones and distances from walkable ground', async () => {
  const cwd = withoutScene(templateGame())
  roots.push(cwd)
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  const manifest = join(cwd, 'public/automata.json')
  const listing = JSON.parse(readFileSync(manifest, 'utf8'))
  listing.content.push({ kind: 'sectors3D', id: 'tower', path: 'content/tower.json' })
  writeFileSync(manifest, JSON.stringify(listing))
  const plan = join(cwd, 'public/content/tower.json')
  const tower = JSON.parse(
    readFileSync(join(import.meta.dirname, '../../../../../docs/examples/navigation3D.json'), 'utf8'),
  )
  // Keep the default light bake small for the command test.
  const hall = tower.sectors[0]
  hall.loop2D = [
    [0, 0],
    [3, 0],
    [3, 3],
    [0, 3],
  ]
  hall.ceiling = 2
  hall.components.navigationLink3D.from3D = [1, 0, 1]
  hall.components.navigationLink3D.to3D = [2, 0, 2]
  hall.components.navigationObstacle3D = tower.sectors[1].components.navigationObstacle3D
  writeFileSync(plan, JSON.stringify({ ...tower, sectors: [hall], openings: [], reach: [] }))
  await asWritten(cwd, ['check', '--write'])
  expect((await cli(cwd, ['environment', 'build', 'tower'])).code).toBe(0)
  const checked = await cli(cwd, ['check'])
  expect(checked.said).not.toContain('hall has navigationLink3D. Agents do not use it yet')
  expect(checked.said).toContain('hall has navigationObstacle3D. Agents do not use it yet (M4A and M4B.7).')
  expect(checked.code).toBe(0)
  const invalid = JSON.parse(readFileSync(plan, 'utf8'))
  invalid.sectors[0].components.navigationLink3D.from3D = [-0.2, 0, 1]
  writeFileSync(plan, JSON.stringify(invalid))
  expect((await cli(cwd, ['environment', 'build', 'tower'])).code).toBe(0)
  const detached = await cli(cwd, ['check'])
  expect(detached.code).toBe(1)
  expect(detached.said).toContain('hall navigationLink3D has an end farther than 0.5 metres from the baked mesh.')
  invalid.sectors[0].components.navigationLink3D.from3D = [1, 1.25, 1]
  writeFileSync(plan, JSON.stringify(invalid))
  const failed = await cli(cwd, ['check'])
  expect(failed.code).toBe(1)
  expect(failed.said).toContain('1.25 metres from walkable ground')
  expect((await cli(cwd, ['environment', 'build'])).said).toContain('1.25 metres from walkable ground')
}, 30000)

test('RST-21 environment build repairs missing, stale and edited files through CLI and MCP', async () => {
  const cwd = withoutScene(templateGame())
  roots.push(cwd)
  const manifest = join(cwd, 'public/automata.json')
  const listing = JSON.parse(readFileSync(manifest, 'utf8'))
  listing.content.push({ kind: 'sectors3D', id: 'yard', path: 'content/yard.json' })
  writeFileSync(manifest, JSON.stringify(listing))
  const plan = join(cwd, 'public/content/yard.json')
  cpSync(join(import.meta.dirname, '../../../../../docs/examples/sectors3D.json'), plan)
  expect((await cli(cwd, ['check'])).said).toContain('Add @automataframework/world-builder beside the game.')
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  // The bake remembers the bytes of the plan, so the plan gets its standard form before the bake.
  await asWritten(cwd, ['check', '--write'])
  const folder = join(cwd, 'public/built/yard')
  async function fails(reason: string) {
    const result = await cli(cwd, ['check'])
    expect(result.code).toBe(1)
    expect(result.said).toContain('public/built/yard/' + reason + '. Run `automata environment build`.')
  }
  await fails('manifest.json is missing')
  expect((await cli(cwd, ['environment', 'build', 'yard', '--profile', 'coarse'])).code).toBe(1)
  expect((await cli(cwd, ['environment', 'build', 'yard', '--samples', '2'])).code).toBe(1)
  expect((await cli(cwd, ['environment', 'build', 'yard'])).code).toBe(0)
  expect(JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8')).profile).toBe('default')
  expect(await cli(cwd, ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
  rmSync(join(folder, 'shell.glb'))
  await fails('shell.glb is missing')
  expect((await mcp(cwd, 'environment_build', { id: 'yard' })).error).toBe(false)
  writeFileSync(plan, readFileSync(plan, 'utf8').replace('"seed": 7', '"seed": 8'))
  await fails('manifest.json was baked from an older public/content/yard.json')
  expect((await cli(cwd, ['environment', 'build'])).code).toBe(0)
  async function damage(file: string) {
    const path = join(folder, file)
    const data = readFileSync(path)
    data[data.length - 1] = data[data.length - 1]! ^ 1
    writeFileSync(path, data)
    await fails(file + ' was changed by hand')
    expect((await mcp(cwd, 'environment_build')).error).toBe(false)
  }
  await damage('world.json')
  await damage('colliders.json')
  await damage('shell.glb')
  await damage('light.bin')
  await damage('manifest.json')
  expect((await mcp(cwd, 'check_game')).error).toBe(false)
  expect((await cli(cwd, ['check'])).code).toBe(0)
}, 60000)

test('RST-2 figure limits and check are discovered together on the CLI and MCP', async () => {
  const cwd = game()
  const before = await toolNames(cwd)
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules)
  symlinkSync(join(import.meta.dirname, '../../../../characters'), join(modules, 'characters'), 'junction')
  expect(await toolNames(cwd)).toEqual([
    ...before,
    'validate_template',
    'figure_limits',
    'figure_check',
    'figure_author',
    'figure_record',
    'figure_pose',
    'sound_mouth',
  ])
  expect((await loadCommands(cwd)).slice(-7).map(({ name }) => name)).toEqual([
    'validate-template',
    'figure limits',
    'figure check',
    'figure author',
    'figure record',
    'figure pose',
    'sound mouth',
  ])
  expect((await cli(cwd, ['validate-template', '--help'])).said).toContain('base figure template')
  expect((await cli(cwd, ['validate-template', 'no-such-id'])).code).toBe(1)
  const limits = await cli(cwd, ['figure', 'limits', '--base', automataBase[1].id])
  expect(limits.code).toBe(0)
  expect(JSON.parse(limits.said).body.height.neutral).toBe(164)
  expect(await mcp(cwd, 'figure_limits', { base: automataBase[1].id })).toEqual({ error: false, said: limits.said })
  expect(JSON.parse((await cli(cwd, ['figure', 'limits'])).said).body.height.neutral).toBe(176)
  expect((await cli(cwd, ['figure', 'limits', 'missing'])).code).toBe(1)
  const source = readFileSync(join(import.meta.dirname, '../../../../../docs/examples/appearance3D.json'), 'utf8')
  const folder = join(cwd, 'public')
  mkdirSync(folder)
  const file = join(folder, 'keeper.json')
  writeFileSync(file, source)
  const content = ['keeper', 'friend'].map((id) => ({ id, kind: 'appearance3D', path: id + '.json' }))
  content.push({ id: 'other', kind: 'figure3D', path: 'other.json' })
  writeFileSync(join(folder, 'automata.json'), JSON.stringify({ content }))
  expect(await cli(cwd, ['figure', 'check', 'public/keeper.json'])).toEqual({ code: 0, said: 'Checked keeper.' })
  expect(await cli(cwd, ['figure', 'check', 'keeper'])).toEqual({ code: 0, said: 'Checked keeper.' })
  const nested = join(cwd, 'nested/public')
  mkdirSync(nested, { recursive: true })
  writeFileSync(join(nested, 'automata.json'), JSON.stringify({ content: [content[0]] }))
  writeFileSync(join(nested, 'keeper.json'), source)
  expect(await cli(cwd, ['figure', 'check', './nested'])).toEqual({ code: 0, said: 'Checked keeper.' })
  const ink = join(folder, 'ink.json')
  writeFileSync(ink, JSON.stringify(source.match(/#[0-9a-f]{6}/g)))
  writeFileSync(file, JSON.stringify({ ...JSON.parse(source), colours: { palette: 'ink.json' } }))
  for (const path of ['public/keeper.json', 'keeper']) {
    // oxlint-disable-next-line no-await-in-loop
    expect(await cli(cwd, ['figure', 'check', path])).toEqual({ code: 0, said: 'Checked keeper.' })
  }
  rmSync(ink)
  writeFileSync(file, source)
  expect((await cli(cwd, ['figure', 'check'])).said).toContain('friend.json')
  const friend = join(folder, 'friend.json')
  writeFileSync(friend, source)
  expect((await cli(cwd, ['figure', 'check'])).said).toContain('friend.json, line 3')
  writeFileSync(friend, source.replace('keeper', 'friend'))
  expect(await cli(cwd, ['figure', 'check'])).toEqual({ code: 0, said: 'Checked keeper, friend.' })
  expect(await cli(cwd, ['figure', 'check', './'])).toEqual({ code: 0, said: 'Checked keeper, friend.' })
  expect(await cli(cwd, ['figure', 'check', '../outside'])).toEqual({ code: 1, said: 'Invalid folder path' })
  expect((await mcp(cwd, 'figure_check')).error).toBe(false)
  const wrong = source.replace('"height": 164', '"height": 999')
  writeFileSync(file, wrong)
  const invalid = await cli(cwd, ['figure', 'check'])
  expect(invalid.code).toBe(1)
  expect(invalid.said).toContain('keeper.json, line 10')
  expect(invalid.said).toContain('body.height')
  expect(await mcp(cwd, 'figure_check')).toEqual({ error: true, said: invalid.said })
  expect(readFileSync(file, 'utf8')).toBe(wrong)
  expect(readdirSync(folder).toSorted()).toEqual(['automata.json', 'friend.json', 'keeper.json'])
  writeFileSync(join(cwd, 'outside.json'), source)
  symlinkSync(cwd, join(folder, 'linked'), 'junction')
  expect(await cli(cwd, ['figure', 'check', 'public/linked'])).toEqual({
    code: 1,
    said: 'Folder paths cannot cross symbolic links',
  })
  content[0]!.path = 'linked/outside.json'
  content.push({ kind: 'baseFigureTemplate3D', id: 'escaped', path: '../outside.json' })
  writeFileSync(join(folder, 'automata.json'), JSON.stringify({ content }))
  const escaped = await cli(cwd, ['figure', 'check'])
  expect(escaped.code).toBe(1)
  expect(escaped.said).toContain('The game cannot read linked/outside.json.')
  expect((await mcp(cwd, 'figure_check', { path: '../outside.json' })).error).toBe(true)
  const invalidTemplate = await cli(cwd, ['validate-template', 'escaped'])
  expect(invalidTemplate.code).toBe(1)
  expect(invalidTemplate.said).toContain('Cannot read the template or model.')
})

async function authorKeeper() {
  const cwd = templateGame()
  roots.push(cwd)
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  for (const name of ['3d', 'characters'])
    symlinkSync(join(import.meta.dirname, '../../../../', name), join(modules, name), 'junction')
  const folder = join(cwd, 'public')
  const manifest = join(folder, 'automata.json')
  const gameFiles = JSON.parse(readFileSync(manifest, 'utf8'))
  const base = automataBase[1]
  const templatePath = 'content/' + base.id + '.json'
  const sourceRoot = join(import.meta.dirname, '../../../../base-figures')
  cpSync(join(sourceRoot, base.template), join(folder, templatePath))
  cpSync(join(sourceRoot, base.asset.path), join(folder, base.asset.path))
  const template = JSON.parse(readFileSync(join(folder, templatePath), 'utf8'))
  gameFiles.content.push({ kind: 'baseFigureTemplate3D', id: base.id, path: templatePath, uid: template.uid })
  gameFiles.assets ??= []
  gameFiles.assets.push(base.asset)
  gameFiles.content.push({ kind: 'appearance3D', id: 'keeper', path: 'content/keeper.json' })
  writeFileSync(manifest, JSON.stringify(gameFiles))
  const recipe = join(folder, 'content/keeper.json')
  const source = readFileSync(join(import.meta.dirname, '../../../../../docs/examples/appearance3D.json'), 'utf8')
  writeFileSync(recipe, source)
  expect(await cli(cwd, ['figure', 'author', 'keeper'])).toEqual({ code: 0, said: 'Authored keeper.' })
  return { cwd, folder, base, template, templatePath, sourceRoot, recipe, source }
}

test('RST-37 author, record, bake and reject edited figures in a game', async () => {
  const { cwd, folder, base, template, templatePath, sourceRoot } = await authorKeeper()
  const [checked, validation] = await Promise.all([
    cli(cwd, ['validate-template', base.id]),
    mcp(cwd, 'validate_template', { id: base.id }),
  ])
  expect(checked.code, checked.said).toBe(0)
  expect(JSON.parse(checked.said)).toMatchObject({
    ok: true,
    layerLeaks: expect.any(Array),
    measured: { triangles: 10232 },
  })
  expect(validation).toEqual({ error: false, said: checked.said })
  const file = join(folder, templatePath)
  writeFileSync(file, JSON.stringify({ ...template, boneMap: { hips: 'pelvis' } }))
  const failures = await Promise.all([cli(cwd, ['validate-template', base.id]), cli(cwd, ['check'])])
  for (const failed of failures) {
    expect(failed.code).toBe(1)
    expect(failed.said).toContain('boneMap.spine')
    expect(failed.said).toContain('Map each required part')
  }
  cpSync(join(sourceRoot, base.template), file)
  const [pose, toolPose, record, toolRecord, check] = await Promise.all([
    cli(cwd, ['figure', 'pose', 'keeper']),
    mcp(cwd, 'figure_pose', { id: 'keeper' }),
    cli(cwd, ['figure', 'record', 'keeper']),
    mcp(cwd, 'figure_record', { id: 'keeper' }),
    cli(cwd, ['check']),
  ])
  expect(pose.code).toBe(0)
  expect(JSON.parse(pose.said).frames[2]).toMatchObject({ tick: 60, joints: { handRight: expect.any(Array) } })
  expect(toolPose).toEqual({ error: false, said: pose.said })
  expect(JSON.parse(record.said).base).toBe(automataBase[1].id)
  expect(toolRecord).toEqual({ error: false, said: record.said })
  expect(check).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
  const bake = await cli(cwd, ['bake', 'keeper-figure'])
  expect(bake.said).toContain('keeper.splat.glb')
  const figurePath = join(folder, 'built/keeper.json')
  const original = readFileSync(figurePath, 'utf8')
  const splatPath = join(folder, 'built/keeper.splat.glb')
  const bound = readFileSync(splatPath)
  const header = JSON.parse(bound.toString('utf8', 20, 20 + bound.readUInt32LE(12)))
  expect(header.asset.extras.automataBake.format).toBe(2)
  writeFileSync(figurePath, JSON.stringify({ ...JSON.parse(original), surface: 'splat' }))
  writeFileSync(splatPath, readFileSync(join(import.meta.dirname, '../../../../base-figures/' + automataBase[1].splat)))
  const stale = await cli(cwd, ['check'])
  expect(stale.code).toBe(1)
  expect(stale.said).toContain('keeper.splat.glb is a format 1 bake and has no cloth. Run `automata bake` again.')
  writeFileSync(splatPath, bound)
  writeFileSync(figurePath, original)
}, 120000)

test('RST-37 reject edits to an authored model and its recipe after repair', async () => {
  const { cwd, folder, recipe, source } = await authorKeeper()
  const model = join(folder, 'built/keeper.glb')
  const bytes = readFileSync(model)
  bytes[bytes.length - 1] = bytes[bytes.length - 1]! ^ 1
  writeFileSync(model, bytes)
  expect((await cli(cwd, ['check'])).said).toContain('no longer matches')
  expect((await mcp(cwd, 'figure_author')).error).toBe(false)
  writeFileSync(recipe, source.replace('"height": 164', '"height": 165'))
  expect((await cli(cwd, ['check'])).said).toContain('no longer matches')
}, 120000)

test('RST-2 and RST-83 prepare and check a model from both interfaces', async () => {
  const cwd = templateGame()
  roots.push(cwd)
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  const { quayCrate } = await import('../../../../../scripts/quay-crate.ts')
  mkdirSync(join(cwd, 'intake'), { recursive: true })
  const file = 'intake/box.glb',
    id = 'box',
    origin = 'made by hand',
    clearance = '2026-12-20 I may ship this commercially.'
  writeFileSync(join(cwd, file), quayCrate())
  expect(
    await cli(cwd, ['asset', 'prepare', file, id, '--class', 'prop', '--origin', origin, '--clearance', clearance]),
  ).toEqual({ code: 0, said: 'Prepared public/models/box.' })
  const output = join(cwd, 'public/models/box/model.glb')
  const first = readFileSync(output)
  expect((await mcp(cwd, 'asset_prepare', { file, id, class: 'prop', origin, clearance })).error).toBe(false)
  expect(readFileSync(output)).toEqual(first)
  await Promise.all(
    ['inspect', 'budget'].map(async (verb) => {
      const result = await cli(cwd, ['asset', verb, ...(verb === 'inspect' ? [id] : [])])
      expect(result.code, result.said).toBe(0)
      expect(result.said).toContain(verb === 'inspect' ? 'lod1' : 'textureBytes')
      expect((await mcp(cwd, 'asset_' + verb, verb === 'inspect' ? { id } : {})).error).toBe(false)
    }),
  )
  const checked = await cli(cwd, ['check'])
  expect(checked.code, checked.said).toBe(0)
  writeFileSync(output, first.subarray(1))
  expect((await cli(cwd, ['check'])).code).toBe(1)
}, 30000)

test('RST-76 and RST-77 CLI and MCP picture switches agree', async () => {
  const cwd = templateGame()
  roots.push(cwd)
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  mkdirSync(join(cwd, 'intake'), { recursive: true })
  const { writePng } = await import('../../../../world-builder/src/index.ts')
  const file = 'intake/stone.png',
    id = 'stone',
    origin = 'made by hand',
    clearance = '2026-12-20 I may ship it.'
  const pixels = Uint8Array.from({ length: 12 * 12 * 4 }, (_, index) => [128, 128, 255, 255][index % 4]!)
  writeFileSync(join(cwd, file), writePng({ width: 12, height: 12, pixels }))
  const args = [
    'asset',
    'prepare',
    file,
    id,
    '--origin',
    origin,
    '--clearance',
    clearance,
    '--class',
    'normal',
    '--fit',
    '--tiling',
    '--flip-green',
  ]
  const result = await cli(cwd, args)
  expect(result.code, result.said).toBe(0)
  const folder = join(cwd, 'public/textures/stone')
  const manifest = JSON.parse(readFileSync(join(folder, 'normal.manifest.json'), 'utf8'))
  expect(manifest).toMatchObject({ flipGreen: true, tiling: true, fit: true })
  const converted = await cli(cwd, [
    ...args.slice(0, args.indexOf('normal')),
    'albedo',
    '--fit',
    '--palette',
    'resurrect64',
  ])
  expect(converted.code, converted.said).toBe(0)
  expect(readdirSync(folder)).not.toContain('stone.vintage.png')
  const copy = readFileSync(join(folder, 'stone.palette.png'))
  const prepared = await mcp(cwd, 'asset_prepare', {
    file,
    id,
    class: 'albedo',
    origin,
    clearance,
    fit: true,
    tiling: true,
    vintage: true,
    palette: 'resurrect64',
  })
  expect(prepared.error, prepared.said).toBe(false)
  expect(readdirSync(folder)).toContain('stone.vintage.png')
  expect(readFileSync(join(folder, 'stone.palette.png'))).toEqual(copy)
  const checked = await cli(cwd, ['check'])
  expect(checked.code, checked.said).toBe(0)
})

test('RST-82 run a brief through CLI and MCP and follow its commands', async () => {
  const cwd = templateGame()
  roots.push(cwd)
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  const subject = 'a wooden crate'
  const result = await cli(cwd, ['asset', 'brief', 'prop', 'box', '--subject', subject, '--longest', '1.2'])
  expect(result.code, result.said).toBe(0)
  const file = join(cwd, 'intake/briefs/box.prop.json')
  const brief = JSON.parse(readFileSync(file, 'utf8'))
  expect(brief.request).toEqual({ longest: 1.2 })
  expect(brief.prepare).toEqual({ file: 'intake/models/box.glb', id: 'box', class: 'prop', longest: 1.2 })
  const response = await mcp(cwd, 'asset_brief', { class: 'prop', id: 'box', subject, longest: 1.2 })
  expect(response.error, response.said).toBe(false)
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(brief)
  for (const text of [result.said, response.said]) expect(text).toContain(brief.deliver.file)
  const { quayCrate } = await import('../../../../../scripts/quay-crate.ts')
  mkdirSync(join(cwd, 'intake/models'))
  writeFileSync(join(cwd, brief.deliver.file), quayCrate())
  const origin = 'made by hand'
  const clearance = '2026-12-20 I may ship this commercially.'
  const prepared = await mcp(cwd, 'asset_prepare', { ...brief.prepare, origin, clearance })
  expect(prepared.error, prepared.said).toBe(false)
  rmSync(join(cwd, 'public/models'), { recursive: true })
  const { execFileSync } = await import('node:child_process')
  const bin = join(import.meta.dirname, '../../../src/bin.ts')
  for (const command of brief.then)
    execFileSync(testShell('sh'), ['-ec', 'automata() { bun "$BIN" "$@"; }\n' + command], {
      cwd,
      env: { ...process.env, BIN: bin, ORIGIN: origin, CLEARANCE: clearance },
    })
  rmSync(join(cwd, 'public/models'), { recursive: true })
  for (const folder of ['sounds', 'textures', 'models']) {
    const path = join(cwd, 'public', folder)
    mkdirSync(path, { recursive: true })
    writeFileSync(join(path, 'stray'), '')
    // oxlint-disable-next-line no-await-in-loop -- plant one stray file at a time in the same game.
    expect((await cli(cwd, ['check'])).code).toBe(1)
    rmSync(path, { recursive: true })
  }
}, 30000)

test('AA-1 voice and texture briefs separate requests from preparation flags', async () => {
  const cwd = game()
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules)
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  async function brief(kind: string, subject: string, ...flags: string[]) {
    const result = await cli(cwd, ['asset', 'brief', kind, 'dock', '--subject', subject, ...flags])
    expect(result.code, result.said).toBe(0)
    return JSON.parse(readFileSync(join(cwd, 'intake/briefs/dock.' + kind + '.json'), 'utf8'))
  }
  const voice = await brief('voice', 'Salut', '--language', 'French', '--manner', 'softly', '--seconds', '2')
  expect(voice.request).toEqual({ language: 'French', manner: 'softly', seconds: 2 })
  expect(voice.prepare).toEqual({ file: 'intake/sounds/dock.wav', id: 'dock', class: 'voice' })
  const texture = await brief('albedo', 'weathered planks', '--tiling')
  expect(texture.request).toEqual({ tiling: true })
  expect(texture.prepare).toEqual({
    file: 'intake/textures/dock.albedo.png',
    id: 'dock',
    class: 'albedo',
    tiling: true,
  })
})

test('CLI and MCP place prepared cargo and report both sector uses', async () => {
  const cwd = game()
  const source = join(import.meta.dirname, '../../../../examples-3d/physics')
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules)
  symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  for (const file of ['SOURCE.md', 'public/models', 'public/content', 'public/automata.json'])
    cpSync(join(source, file), join(cwd, file), { recursive: true })
  const placed = await cli(cwd, ['asset', 'place', 'crate', 'room', 'bay', '--at', '4,6', '--turn', '45'])
  expect(placed.code, placed.said).toBe(0)
  expect(JSON.parse(placed.said)).toMatchObject({ turn: 45, position3D: [4, 0, 6], camera: 'props' })
  const result = await mcp(cwd, 'asset_place', { id: 'barrel', plan: 'room', sector: 'dock', at: [3, 1] })
  expect(result.error, result.said).toBe(false)
  const room = JSON.parse(readFileSync(join(cwd, 'public/content/room.json'), 'utf8'))
  expect(room.assets.at(-1).position3D).toEqual([3, 0.55, 1])
  const list = await cli(cwd, ['asset', 'list'])
  expect(list.code).toBe(0)
  expect(list.said).toContain('room/dock')
  expect((await mcp(cwd, 'asset_list')).said).toContain(list.said)
})
