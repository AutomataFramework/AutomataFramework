import { afterEach, expect, test } from 'bun:test'
import { hash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { unzipSync } from 'fflate'
import { coreKinds, firstUid, memoryFolder, writeContent, type Sha256 } from '@automataframework/core'
import { glb } from '../../../../3d/tests/lib/glb.ts'
import { credit } from '../../../../world-builder/tests/clip-import/walk.ts'
import { fixture as walk } from '../../../../world-builder/tests/clip-import/engines.ts'
import { clipCredits, notices } from '../../../src/credits/credits.ts'
import { check, exportGame, exportKind } from '../../../src/index.ts'
import { checkLimits, checkRelative, itchLimits } from '../../../src/targets/limits.ts'
import { asWritten, mcp, templateGame } from '../../lib/tools.ts'

const folders: string[] = []
afterEach(() => {
  for (const cwd of folders.splice(0)) rmSync(cwd, { recursive: true, force: true })
})

function fixture() {
  const cwd = templateGame()
  folders.push(cwd)
  const path = (file: string) => join(cwd, file)
  const write = (file: string, text: string) => {
    mkdirSync(dirname(path(file)), { recursive: true })
    writeFileSync(path(file), text)
  }
  const read = (file: string) => readFileSync(path(file), 'utf8')
  const manifest = JSON.parse(read('public/automata.json'))
  const save = () => write('public/automata.json', writeContent(coreKinds.manifest, manifest))
  const command = (...args: string[]) => asWritten(cwd, ['export', ...args])
  write('node_modules/vite/package.json', JSON.stringify({ name: 'vite', type: 'module', main: 'index.js' }))
  write(
    'node_modules/vite/index.js',
    `import {writeFileSync} from 'node:fs'
 import {join} from 'node:path'
 export async function build({build:{outDir}}){writeFileSync(join(outDir,'index.html'),'<main>Play</main>')}`,
  )
  return { cwd, path, write, read, manifest, save, command }
}

function withClip(empty?: 'line' | 'licenceUrl' | 'changes') {
  const game = fixture()
  const modules = game.path('node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  for (const name of ['3d', 'world-builder'])
    symlinkSync(join(import.meta.dirname, '../../../../', name), join(modules, name), 'junction')
  const bytes = readFileSync(walk)
  if (empty) {
    const start = bytes.indexOf(credit[empty])
    expect(start).toBeGreaterThan(0)
    bytes.fill(32, start, start + credit[empty].length)
  }
  addClip(game, 'walk', bytes)
  return game
}

function addClip(game: ReturnType<typeof fixture>, name: string, bytes: Uint8Array) {
  const id = name + '-motion'
  const path = 'models/clips/' + name + '.glb'
  mkdirSync(game.path('public/models/clips'), { recursive: true })
  game.manifest.assets.push({
    id,
    uid: firstUid('model3D', id),
    kind: 'model3D',
    path,
    bytes: bytes.length,
    sha256: hash('sha256', bytes),
  })
  writeFileSync(game.path('public/' + path), bytes)
  game.save()
}

const model = (dataset: string, line: string, licence: string) =>
  glb({
    source: { asset: { version: '2.0', copyright: line, extras: { automataClip: { ...credit, dataset, licence } } } },
    binary: Buffer.alloc(4),
  })

test('clip credits sort by dataset then line and omit ordinary models and unlisted clips', async () => {
  const files = memoryFolder({
    'run.glb': model('Run', 'A', 'MIT'),
    'step.glb': model('Dance', 'Z', 'CC0-1.0'),
    'hop.glb': model('Dance', 'B', 'CC0-1.0'),
    'unused.glb': model('Unused', 'X', 'MIT'),
    'box.glb': glb(),
  })
  const { manifest } = fixture()
  manifest.assets = ['run', 'box', 'step', 'hop'].map((id) => ({ id, kind: 'model3D', path: id + '.glb' }))
  const credits = await clipCredits(files, manifest)
  expect(credits.map(({ line }) => line)).toEqual(['B', 'Z', 'A'])
  const text = notices(credits)
  expect(text).toContain('Permission is hereby granted, free of charge')
  expect(text.match(/CC0 1\.0 Universal/g)).toHaveLength(1)
  expect(text).not.toContain('Unused')
})

test('export puts the same clip notices and credit lines in web and itch', async () => {
  const { command, read, path } = withClip()
  const first = await command('web')
  expect(first.code, first.said).toBe(0)
  const filename = 'THIRD_PARTY_NOTICES.txt'
  const notice = read('dist/web/' + filename)
  for (const field of Object.values(credit)) expect(notice).toContain(field)
  expect(notice).toContain('Creative Commons Attribution 4.0 International Public License')
  expect(notice).toContain('Section 8')
  expect(JSON.parse(read('dist/web/automata.json')).attributions).toEqual([credit.line])
  expect(JSON.parse(read('public/automata.json'))).not.toHaveProperty('attributions')
  const again = await command('web', '--out', 'second')
  expect(again.code, again.said).toBe(0)
  expect(read('second/' + filename)).toBe(notice)
  const itch = await command('itch')
  expect(itch.code, itch.said).toBe(0)
  const zip = unzipSync(readFileSync(path('dist/itch/game.zip')))
  expect(new TextDecoder().decode(zip[filename])).toBe(notice)
  expect(JSON.parse(new TextDecoder().decode(zip['automata.json'])).attributions).toEqual([credit.line])
}, 30000)

test('notices keep distinct changes from the same dataset', () => {
  const changes = 'Trimmed the last frame.'
  const text = notices([credit, { ...credit, changes }])
  expect(text).toContain(credit.changes)
  expect(text).toContain(changes)
})

test('export ships two clips from one dataset with one notice and one attribution', async () => {
  const game = withClip()
  const step = readFileSync(walk)
  step.write('"name":"step"', step.indexOf('"name":"walk"'))
  addClip(game, 'step', step)
  const web = await game.command('web')
  expect(web.code, web.said).toBe(0)
  const output = JSON.parse(game.read('dist/web/automata.json'))
  for (const name of ['walk', 'step'])
    expect(output.assets).toContainEqual(expect.objectContaining({ path: 'models/clips/' + name + '.glb' }))
  const notice = game.read('dist/web/THIRD_PARTY_NOTICES.txt')
  expect(notice.split('\n').filter((line) => line === credit.dataset)).toHaveLength(1)
  expect(output.attributions).toEqual([credit.line])
})

test('export without clips adds neither notices nor attributions', async () => {
  const { command, read, path } = fixture()
  const web = await command('web')
  expect(web.code, web.said).toBe(0)
  expect(existsSync(path('dist/web/THIRD_PARTY_NOTICES.txt'))).toBe(false)
  expect(JSON.parse(read('dist/web/automata.json'))).not.toHaveProperty('attributions')
})

test.each(['line', 'changes', 'licenceUrl'] as const)('check names the empty CC-BY-4.0 field %s', async (key) => {
  const { cwd } = withClip(key)
  const result = await asWritten(cwd, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('walk.glb')
  expect(result.said).toContain('CC-BY-4.0 needs ' + key)
})

function tagged() {
  const game = fixture()
  const { manifest, write, save } = game
  const entry = { id: 'distribution', uid: 'uid://0000000000001', kind: 'export', path: 'config/export.json' }
  manifest.content.push(entry)
  manifest.overrides = {
    web: { grows: 'both', name: 'Web' },
    itch: { name: 'Itch', start: 'menu' },
    demo: { start: 'play' },
    touch: { name: 'Touch' },
    debug: { name: 'Private' },
  }
  manifest.extensionTargets = { extra: { web: 'strip' } }
  save()
  write(
    'public/config/export.json',
    writeContent(exportKind, {
      ...entry,
      format: 1,
      path: undefined,
      targets: { itch: { enabled: true, tags: ['demo'] } },
    }),
  )
  return game
}

test('export: command line applies target and game tags and keeps only playable files', async () => {
  const { command, read, write } = tagged()
  const before = read('public/automata.json')
  write(
    'tests/states/start.json',
    JSON.stringify({
      format: 1,
      kind: 'testState',
      id: 'start',
      label: 'Start',
      from: { start: { players: 1, seed: 1 } },
    }),
  )
  write(
    'public/config/pipelines.json',
    writeContent(coreKinds.pipelines, {
      format: 1,
      kind: 'pipelines',
      uid: 'uid://0000000000002',
      id: 'pipelines',
      entries: [],
    }),
  )
  for (const path of [
    '.automata/held/edit.json',
    'public/.automata/held/edit.json',
    'public/tests/states/test.json',
    'public/automata.sync.json',
    'public/messages/notes.json',
    'public/editor/tool.js',
    'public/Remote/client.js',
    'public/content/assets/map.meta.json',
  ])
    write(path, '{}')
  const web = await command('web')
  expect(web.code, web.said).toBe(0)
  const itch = await command('itch')
  expect(itch.code, itch.said).toBe(0)
  expect(JSON.parse(web.said).contentHash).toBe(JSON.parse(itch.said).contentHash)
  expect(JSON.parse(read('dist/web/automata.json')).name).toBe('Web')
  const files = unzipSync(readFileSync(JSON.parse(itch.said).package.path))
  const output = JSON.parse(new TextDecoder().decode(files['automata.json']))
  expect(output).toMatchObject({ name: 'Itch', grows: 'both', start: 'play', overrides: { touch: { name: 'Touch' } } })
  expect(files['config/pipelines.json']).toBeDefined()
  expect(output.overrides).toEqual({ touch: { name: 'Touch' } })
  expect(output).not.toHaveProperty('extensionTargets')
  expect(Object.keys(files).join(' ')).not.toMatch(
    /\.automata|tests|notes|editor|Remote|export\.json|meta\.json|sync\.json/,
  )
  for (const row of [...output.content, ...output.assets]) expect(files[row.path]).toBeDefined()
  expect(read('public/automata.json')).toBe(before)
}, 30_000)

test('export: MCP returns the same build report as the CLI and a direct call', async () => {
  const { cwd, command } = fixture()
  const direct = await exportGame.run({ target: 'itch' }, { cwd, env: {}, say: () => {} })
  expect(direct.ok, JSON.stringify(direct)).toBe(true)
  if (!direct.ok) return
  const cli = await command('itch')
  const tool = await mcp(cwd, 'export_game', { target: 'itch' })
  expect(cli.code, cli.said).toBe(0)
  expect(tool.error, tool.said).toBe(false)
  expect(JSON.parse(cli.said)).toEqual(direct.value)
  expect(JSON.parse(tool.said)).toEqual(direct.value)
}, 30_000)

test('A-31b runs every step in order once before each read and packages equal output twice', async () => {
  const { write, read, path, command } = fixture()
  renameSync(path('public/content/yard.json'), path('source.json'))
  write(
    'automata.config.ts',
    `import {appendFileSync,copyFileSync} from 'node:fs'
 import {join} from 'node:path'
 const copy=(name,input,output)=>({name,watch:[input],outputs:[output],async run(changed,{folder}){
 appendFileSync(join(folder,'order'),name+JSON.stringify(changed))
 copyFileSync(join(folder,input),join(folder,output))
 return {ok:true,files:[output]}
 }})
 export default {modules:[{name:'first',builds:[copy('one','source.json','step.json'),copy('two','step.json','next.json')]},
 {name:'last',builds:[copy('three','next.json','public/content/yard.json')]}]}`,
  )
  const first = await command('itch')
  expect(first.code, first.said).toBe(0)
  const output = path('dist/itch/game.zip')
  const bytes = readFileSync(output)
  rmSync(output)
  rmSync(path('public/content/yard.json'))
  expect(await command('itch')).toEqual(first)
  expect(read('order')).toBe('one[]two[]three[]'.repeat(2))
  expect(readFileSync(output)).toEqual(bytes)
  expect(unzipSync(bytes)['content/yard.json']).toEqual(new Uint8Array(readFileSync(path('source.json'))))
}, 30_000)

test('A-31b validation recognizes registered and game tags and refuses stale rows without repairs', async () => {
  const { cwd, write, path, manifest, save, command, read } = tagged()
  write(
    'automata.config.ts',
    "export default {modules:[{name:'example',targets:[{id:'arcade',tags:['cabinet','arcade']}]}]}",
  )
  Object.assign(manifest.overrides, { cabinet: { start: 'menu' }, arcade: { start: 'play' } })
  save()
  expect((await command('--help')).said).toContain('arcade')
  expect((await command('itch', '--check')).code).toBe(0)
  expect(existsSync(path('dist'))).toBe(false)
  manifest.overrides.demos = { start: 'play' }
  save()
  expect((await asWritten(cwd, ['check'])).said).toContain('Closest names: "demo"')
  delete manifest.overrides.demos
  save()
  const original = read('public/automata.json')
  renameSync(path('public/content/yard.json'), path('public/content/moved.json'))
  const stale = await command('itch')
  expect(stale.code).toBe(1)
  expect(stale.said).toMatch(/moved to content\/moved.json.*automata check --write/)
  expect(read('public/automata.json')).toBe(original)
  expect(existsSync(path('dist'))).toBe(false)
}, 30_000)

test('itch enforces host budgets and relative references before packaging', () => {
  const file = { path: 'image.png', sha256: 'digest' as Sha256, bytes: 200_000_000 }
  expect(() => checkLimits([file], itchLimits)).not.toThrow()
  expect(() => checkLimits([{ ...file, bytes: file.bytes + 1 }], itchLimits)).toThrow('image.png')
  expect(() => checkLimits([file, file, file], itchLimits)).toThrow('500000000')
  expect(() => checkLimits([{ ...file, path: 'a'.repeat(241) }], itchLimits)).toThrow('240')
  expect(() =>
    checkLimits(
      Array.from({ length: 1001 }, () => ({ ...file })),
      itchLimits,
    ),
  ).toThrow('1000')
  for (const [path, text] of [
    ['index.html', '<img src="/img.png">'],
    ['main.css', 'url(/image.png)'],
    ['main.js', 'fetch("/script")'],
    ['data.json', '{"path":"C:/bad"}'],
  ] as const)
    expect(() => checkRelative(path, new TextEncoder().encode(text))).toThrow(path)
})

test('itch allows expressions, relative imports and external links', () => {
  for (const [path, text] of [
    ['main.js', 'const x = step.from/2'],
    ['main.js', 'new URL(/* base */ "./a.js", import.meta.url)'],
    ['main.js', 'import(/* @vite-ignore */ "./a.js")'],
    ['index.html', '<a href="https://example.com">Credits</a>'],
    ['data.json', '{"url":"https://automataframework.com"}'],
  ] as const)
    expect(() => checkRelative(path, new TextEncoder().encode(text)), text).not.toThrow()
})

test('itch rejects absolute assets and module loads', () => {
  for (const [path, text] of [
    ['data.json', '{"url":"/assets/x.png"}'],
    ['index.html', '<a href="file:///game.html">Game</a>'],
    ['data.json', JSON.stringify({ file: 'C:\\images\\x.png' })],
    ['main.js', 'import game from "/mod.js"'],
    ['main.js', 'import("https://example.com/game.js")'],
    ['main.js', 'import game from "https://example.com/game.js"'],
    ['index.html', '<script src=https://example.com/game.js></script>'],
  ] as const)
    expect(() => checkRelative(path, new TextEncoder().encode(text)), text).toThrow(path)
})

test.each(['web', 'itch'])('check reports collisions with the built-in %s target', async (id) => {
  const { cwd, write } = fixture()
  write('automata.config.ts', `export default {modules:[{name:'extra',targets:[{id:'${id}',tags:['${id}']}]}]}`)
  const message = 'Export target ' + id + ' is declared by both automata and extra.'
  const result = await asWritten(cwd, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain(message)
  await expect(check.run({}, { cwd, env: {}, say: () => {} })).rejects.toThrow(message)
})

test('web refuses an existing output with different paths and the same file count', async () => {
  const { command, path, read } = fixture()
  expect((await command('web')).code).toBe(0)
  renameSync(path('dist/web/index.html'), path('dist/web/other.html'))
  const again = await command('web')
  expect(again.code).toBe(1)
  expect(again.said).toContain('Choose an empty output folder.')
  expect(read('dist/web/other.html')).toBe('<main>Play</main>')
})

test('uninstalled targets name the missing package and itch never downloads butler', async () => {
  const { command } = fixture()
  expect((await command('desktop')).said).toMatch(/This target is not installed.*export-desktop/)
  expect((await command('itch', '--publish')).said).toContain('butler')
}, 20_000)
