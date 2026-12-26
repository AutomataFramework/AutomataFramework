import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { unzipSync } from 'fflate'
import { afterEach, expect, test } from 'bun:test'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { networkInterfaces } from 'node:os'
import { pathToFileURL } from 'node:url'
import { firstUid, coreKinds, writeContent, type Manifest, type ReferenceGraph } from '@automataframework/core'
import { asWritten, templateGame, toolNames } from '../../lib/tools.ts'
import { preview } from '../../../src/dev/command.ts'
import { extensionKind, extensionIndex, type ExtensionManifest } from '../../../src/sync/index.ts'
import { discover } from '../../../src/extensions/discover.ts'
import { forTarget } from '../../../src/extensions/target.ts'

const folders: string[] = []
afterEach(() => {
  for (const cwd of folders.splice(0)) rmSync(cwd, { recursive: true, force: true })
})
const description = (id: string): ExtensionManifest => ({
  format: 1,
  id,
  kind: 'extension',
  label: id,
  version: '1',
  framework: '1',
  files: {},
  offers: {},
})
function fixture() {
  const cwd = templateGame()
  folders.push(cwd)
  const read = (path: string) => readFileSync(join(cwd, path), 'utf8')
  function write(path: string, content: string) {
    const file = join(cwd, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
  function add(entry: ExtensionManifest) {
    write(
      'extensions/' + entry.id + '/extension.json',
      writeContent(extensionKind, { ...entry, uid: firstUid('extension', entry.id) }),
    )
  }
  function project(fields: object) {
    write(
      'public/automata.json',
      writeContent(coreKinds.manifest, { ...JSON.parse(read('public/automata.json')), ...fields }),
    )
  }
  return { cwd, read, write, add, project }
}

test('discovery reads a named package and local flags without executing them and refreshes the generated list', async () => {
  const { cwd, read, write, add, project } = fixture()
  const external = '@test/outside'
  cpSync('tests/fixtures/external-extension', join(cwd, 'node_modules', external), { recursive: true })
  add({ ...description('hidden'), files: { module: 'never.ts' } })
  write('extensions/hidden/never.ts', 'throw Error("not loaded")')
  expect([...discover(cwd).keys()]).toEqual(['./hidden'])
  project({ extensions: ['!hidden', external] })
  const on = discover(cwd)
  expect([...on.keys()]).toEqual([external])
  expect(on.get(external)?.flags).toEqual([{ id: 'score:stars', label: 'stars', default: true }])
  const check = await asWritten(cwd, ['check'])
  expect(check.code, check.said).toBe(0)
  const index = read('extensions/index.ts')
  expect(index).toContain(external)
  expect(index).not.toMatch(/node:|never\.ts/)
  project({ extensions: ['!hidden'] })
  await asWritten(cwd, ['--help'])
  expect(read('extensions/index.ts')).not.toContain(external)
})

test('check compares registrations, validates the namespace and reports every different flag field', async () => {
  const { cwd, write, add } = fixture()
  const core = pathToFileURL(join(process.cwd(), 'packages/core/src/index.ts')).href
  const entry = {
    ...description('ink'),
    files: { module: 'main.ts' },
    offers: { kinds: ['absent'], state: ['ink:run'] },
    flags: [{ id: 'ink:sky', label: 'sky', default: true }],
  }
  add(entry)
  write(
    'extensions/ink/main.ts',
    `import {sharedMap} from '${core}'
  export default { name:'ink', presentationFlags:[{id:'ink:sky',label:'other',default:false,help:'show'}, {id:'ink.hide',label:'label',default:false}],
    build(engine){engine.shared(...['run','ink.run','other:run','ink:run.x'].map(name=>sharedMap(name,{})))} }`,
  )
  const result = await asWritten(cwd, ['check'])
  expect(result.code).toBe(1)
  for (const name of [
    'offers.kinds',
    'offers.state',
    'ink:sky',
    'label',
    'default',
    'help',
    'ink.hide',
    '"run"',
    'ink.run',
    'other:run',
    'ink:run.x',
    'ink:<name>',
  ])
    expect(result.said).toContain(name)
})

test('check explains how to label action parameters and give numeric values units', async () => {
  const { cwd, write, add } = fixture()
  add({ ...description('ink'), files: { module: 'main.ts' }, offers: { actions: ['ink.paint'] } })
  const module = (label: string, fields: string) =>
    write(
      'extensions/ink/main.ts',
      `import {z} from '${pathToFileURL(require.resolve('zod')).href}'
    export default {name:'ink',build(engine){engine.actions({
      name:'ink.paint',label:'${label}',params:z.strictObject({${fields}}),run(){return 'done'}
    })}}`,
    )
  module(' ', 'size:z.number(), colour:z.string(), count:z.int().optional().meta({"x-automata":{label:"Count"}})')
  const result = await asWritten(cwd, ['check'])
  expect(result.code, result.said).toBe(1)
  expect(result.said).toContain('ink.paint needs a label')
  expect(result.said).toMatch(/size.*label/)
  expect(result.said).toMatch(/size.*unit/)
  expect(result.said).toContain('field(schema')
  expect(result.said).toMatch(/colour.*label/)
  expect(result.said).toMatch(/count.*unit/)
  expect(result.said).toContain('unitless')
  module('Paint', 'size:z.number().meta({"x-automata":{label:"Size",unit:"pixel"}})')
  const fixed = await asWritten(cwd, ['check'])
  expect(fixed.code, fixed.said).toBe(0)
})

test('the same extension steps precede config under dev, check and export, with CLI and MCP commands removed together', async () => {
  const { cwd, read, write, add } = fixture()
  const module = `import {appendFileSync} from 'node:fs'
  import {join} from 'node:path'
  const tools=(name)=>({name,builds:[{name,outputs:[],watch:[],async run(_,context){appendFileSync(join(context.folder,'order'),name+' ');return {ok:true}}}]})`
  for (const id of ['alpha', 'zebra', 'birch']) {
    add({
      ...description(id),
      needs: id === 'alpha' ? ['zebra'] : [],
      files: { tools: 'tools.ts' },
      offers: id === 'alpha' ? { commands: ['draw'] } : {},
    })
    const command =
      id === 'alpha'
        ? `import {z} from '${pathToFileURL(require.resolve('zod')).href}'
    export default {...tools('alpha'),commands:[{name:'draw',tool:'draw_shape',summary:'Draw a shape',input:z.object({}),async run(){return {ok:true}}}]}`
        : "export default tools('" + id + "')"
    write('extensions/' + id + '/tools.ts', module + '\n' + command)
  }
  write('automata.config.ts', module + "\nexport default {modules:[tools('first'),tools('last')]}")
  expect((await asWritten(cwd, ['--help'])).said).toContain('Draw a shape')
  expect(await toolNames(cwd)).toContain('draw_shape')
  const expected = 'birch zebra alpha first last '
  const server = await preview(
    { qr: false },
    { cwd, say: () => {}, env: {} },
    {
      interfaces: networkInterfaces,
      terminal: process.stdin,
      find: () => '',
      tunnel: async () => ({ origin: '', stop() {} }),
      vite: async () => ({
        loadConfigFromFile: async () => null,
        createServer: async () => ({
          config: { server: { open: false } },
          openBrowser() {},
          async listen() {},
          async close() {},
          ws: { send() {} },
        }),
      }),
    },
  )
  await server.close()
  expect(read('order')).toBe(expected)
  const result = await asWritten(cwd, ['check'])
  expect(result.code, result.said).toBe(0)
  expect(read('order')).toBe(expected.repeat(2))
  const report = await asWritten(cwd, ['export', 'web', '--check'])
  expect(report.code, report.said).toBe(0)
  expect(read('order')).toBe(expected.repeat(3))
  rmSync(join(cwd, 'extensions/alpha'), { recursive: true })
  expect((await asWritten(cwd, ['--help'])).said).not.toContain('Draw a shape')
  expect(await toolNames(cwd)).not.toContain('draw_shape')
}, 30000)

test('target rules take the stricter choice and report all external edges, including asset references', () => {
  const entry = {
    ...description('ink'),
    files: { module: 'ink.ts' },
    offers: { kinds: ['paint'], components: ['inkTint'], state: ['ink:run'], shaders: ['ink.wash'] },
    targets: { web: 'strip', mobile: 'refuse' },
  } as const
  const on = new Map([['ink-tools', entry]])
  const manifest = {
    extensions: ['ink-tools'],
    extensionTargets: { web: { ink: 'refuse' }, mobile: { ink: 'strip' }, itch: { ink: 'strip' } },
    kinds: { paint: 'paint.json' },
    content: [{ kind: 'paint', id: 'blue', path: 'blue.json' }],
    assets: [{ kind: 'image', id: 'brush', path: 'assets/extensions/ink/brush.png' }],
  } as unknown as Manifest
  const graph: ReferenceGraph = {
    format: 1,
    nodes: [],
    edges: [{ file: 'blue.json', kind: 'image', id: 'brush', path: ['picture'], found: true }],
    code: [],
  }
  const select = (name: string) => forTarget(name, manifest, graph, on, new Map())
  for (const target of ['web', 'mobile']) expect(() => select(target)).toThrow('refuses')
  const stripped = select('itch')
  expect(stripped.index).not.toContain('ink.ts')
  expect(stripped.manifest).toEqual({ extensions: [], kinds: {}, content: [], assets: [] })
  expect(['paint.json', 'blue.json', 'assets/extensions/ink/brush.png'].every(stripped.omit)).toBe(true)
  expect(select('desktop').index).toContain('ink.ts')
  const edges = [
    ...graph.edges,
    { kind: 'paint', id: 'blue', file: 'scene.json', path: ['tint'], found: true },
    { kind: 'image', id: 'brush', file: 'room.json', path: ['image'], found: true },
  ]
  expect(() => forTarget('itch', manifest, { ...graph, edges }, on, new Map())).toThrow(
    /scene.json.*tint.*blue[\s\S]*room.json.*brush/,
  )
  const files = new Map([
    ['scenes/gallery.json', { objects: [{ components: { inkTint: { colour: 'blue' } } }] }],
    ['screens/hud.json', { items: [{ shows: 'game.ink:run.points' }] }],
  ] as const)
  expect(() => forTarget('itch', manifest, graph, on, new Map(), files)).toThrow(
    /gallery.json.*components.*inkTint[\s\S]*hud.json.*shows.*ink:run/,
  )
  const references = new Map([
    ['hud.json', { kind: 'hud', items: [{ of: 'game.ink:run.limit', gaps: { score: 'game.ink:run.points' } }] }],
    ['wash.json', { kind: 'shader', source: 'ink.wash' }],
  ] as const)
  expect(() => forTarget('itch', manifest, graph, on, new Map(), references)).toThrow(
    /hud.json.*of.*ink:run[\s\S]*hud.json.*gaps.*score.*ink:run[\s\S]*wash.json.*source.*ink.wash/,
  )
  expect(extensionIndex(new Map([['./ink', { ...entry, needs: ['ink'] }]])).ok).toBe(false)
})

const imageEdge = (file: string, id: string) => ({ file, kind: 'image', id, path: ['picture'], found: true })

test('stripping keeps game assets shared with an extension and drops its exclusive assets', () => {
  const entry = { ...description('ink'), offers: { kinds: ['paint'] }, targets: { web: 'strip' } } as const
  const spark = { kind: 'image', id: 'spark', path: 'assets/spark.png' }
  const manifest = {
    content: [{ kind: 'paint', id: 'blue', path: 'blue.json' }],
    assets: [spark, { kind: 'image', id: 'brush', path: 'assets/brush.png' }],
  } as unknown as Manifest
  const graph: ReferenceGraph = {
    format: 1,
    nodes: [],
    code: [],
    edges: [imageEdge('blue.json', 'spark'), imageEdge('blue.json', 'brush'), imageEdge('scene.json', 'spark')],
  }
  const selection = forTarget('web', manifest, graph, new Map([['./ink', entry]]), new Map())
  expect(selection.manifest).toMatchObject({ assets: [spark] })
  expect(selection.omit(spark.path)).toBe(false)
  expect(selection.omit('assets/brush.png')).toBe(true)
})

test('web strips the module and its files while itch packs the same game with the module', async () => {
  const { cwd, read, write, add, project } = fixture()
  const vite = createRequire(join(process.cwd(), 'packages/shell/package.json')).resolve('vite')
  write('node_modules/vite/package.json', JSON.stringify({ name: 'vite', type: 'module', main: 'index.js' }))
  write('node_modules/vite/index.js', "export {build} from '" + pathToFileURL(vite).href + "'")
  write('vite.config.ts', 'export default {}')
  write('index.html', '<script type="module" src="./src/main.ts"></script>')
  write(
    'src/main.ts',
    "import {extensions} from '../extensions/index.ts';document.title=extensions.map(item=>item.name).join()",
  )
  add({ ...description('ink'), files: { module: 'main.ts' } })
  write('extensions/ink/main.ts', "export default {name:'visible-ink-marker', build(){}}")
  write('public/assets/extensions/ink/stamp.txt', 'paint')
  project({ extensionTargets: { web: { ink: 'strip' } } })
  const run = (target: string) =>
    execFileSync('node', [join(process.cwd(), 'packages/tools/dist/bin.js'), 'export', target], {
      cwd,
      encoding: 'utf8',
    })
  const web = JSON.parse(run('web'))
  const index = read('extensions/index.ts')
  expect(index).toContain('./ink/main.ts')
  expect(web.files.some((file: { path: string }) => file.path.endsWith('stamp.txt'))).toBe(false)
  for (const { path } of web.files) expect(read('dist/web/' + path)).not.toContain('visible-ink-marker')
  expect(JSON.parse(read('dist/web/automata.json')).extensionTargets).toBeUndefined()
  const itch = JSON.parse(run('itch'))
  expect(web.contentHash).toBe(itch.contentHash)
  const archive = unzipSync(readFileSync(itch.package.path))
  expect(archive['assets/extensions/ink/stamp.txt']).toBeDefined()
  expect(Object.values(archive).some((bytes) => new TextDecoder().decode(bytes).includes('visible-ink-marker'))).toBe(
    true,
  )
  expect(read('extensions/index.ts')).toBe(index)

  add({ ...description('ink'), files: { module: 'main.ts' }, offers: { components: ['inkTint'] } })
  const core = pathToFileURL(join(process.cwd(), 'packages/core/src/index.ts')).href
  write(
    'extensions/ink/main.ts',
    `import {schemaFromJson} from '${core}'
    export default {name:'ink', offers:{components2D:{inkTint:schemaFromJson({type:'object', properties:{}})}},build(){}}`,
  )
  const scene = JSON.parse(read('public/content/yard.json'))
  scene.objects[0].components = { inkTint: {} }
  write('public/content/yard.json', JSON.stringify(scene, null, 2) + '\n')
  const checked = await asWritten(cwd, ['check', '--write'])
  expect(checked.code, checked.said).toBe(0)
  const refused = await asWritten(cwd, ['export', 'web', '--check'])
  expect(refused.code).toBe(1)
  expect(refused.said).toMatch(/yard.json.*components.*inkTint/)
}, 60000)
