import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { isBuiltin } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { references } from '../scripts/module-paths.ts'
import { rendererFolders } from './lib/renderer-folders.ts'

const packages = join(import.meta.dirname, '../packages')

function lookOf(file: string) {
  const path = relative(packages, file).replaceAll('\\', '/')
  for (const [look, folders] of Object.entries(rendererFolders))
    if (folders.some((folder) => path.startsWith('3d/src/' + folder + '/'))) return look
}

function violations(file: string, text: string) {
  const name = relative(packages, file).split(sep)[0]!
  const root = join(packages, name)
  const look = lookOf(file)
  return references(file, text)
    .filter(({ value: specifier, start }) => {
      if (specifier.startsWith('@pixiv/'))
        return file !== join(packages, 'cloth/src/chains/springbone.ts') || specifier !== '@pixiv/three-vrm-springbone'
      if (
        ['core', '3d', 'worlds', 'world-builder'].includes(name) &&
        /^@automataframework\/rust-baker(?:[/?]|$)/.test(specifier)
      )
        return true
      if (name !== 'world-builder' && /^(?:navcat|math)(?:\/|$)/.test(specifier)) return true
      if (name !== 'physics' && specifier.startsWith('@dimforge/rapier2d')) return true
      if ((name === '2d' || name === '3d') && /^@automataframework\/physics(?:\/|$)/.test(specifier)) return true
      if (name === 'physics' && /^@automataframework\/2d(?:\/|$)/.test(specifier))
        return !/\bimport\s+type\s+\{[^}]*\}\s+from\s*['"]$/.test(text.slice(0, start))

      if (specifier.startsWith('.')) {
        const target = resolve(dirname(file), specifier.split('?')[0]!)
        if (relative(root, target).split(sep)[0] === '..') return true
        if (look && target === join(root, 'src/look.ts')) return true
        const imported = lookOf(target)
        return look && imported && look !== imported
      }
      const other = name === '2d' ? '3d' : name === '3d' ? '2d' : undefined
      if (
        other &&
        (specifier === '@automataframework/' + other || specifier.startsWith('@automataframework/' + other + '/'))
      )
        return true
      return specifier.split('/').includes('src') && !specifier.startsWith(`@automataframework/${name}/`)
    })
    .map(({ value }) => value)
}

test('examples can share source but cannot reach outside their package', () => {
  const file = join(packages, 'examples-3d/camera/src/stage.ts')
  expect(violations(file, "import { lookControls } from '../../pose/src/looks.ts'")).toEqual([])
  expect(violations(file, "import('../../../worlds/index.ts' as string)")).toEqual(['../../../worlds/index.ts'])
  expect(violations(file, "export * from '../../../physics/index.ts'")).toEqual(['../../../physics/index.ts'])
})

test('runtime and default builder stay independent of the optional baker', () => {
  for (const name of ['core', '3d', 'worlds', 'world-builder']) {
    const file = join(packages, name + '/src/index.ts')
    const baker = '@automataframework/rust-baker'
    expect(violations(file, `export * from '${baker}'; void import('${baker}/binary')`)).toEqual([
      baker,
      baker + '/binary',
    ])
  }
})

test('2d and 3d cannot import one another through any public entry', () => {
  for (const [name, other] of [
    ['2d', '3d'],
    ['3d', '2d'],
  ]) {
    const file = join(packages, name + '/src/index.ts')
    const root = '@automataframework/' + other
    expect(
      violations(
        file,
        `import type { Options } from '${root}'
      export * from '${root}/scene'
      const later = import('${root}/shaders')
      import '@automataframework/core/render'`,
      ),
    ).toEqual([root, root + '/scene', root + '/shaders'])
  }
})

test('neither 3D look can import the other, even for types', () => {
  for (const [engine, other] of [
    ['physical', 'retro'],
    ['retro', 'physical'],
  ]) {
    const file = join(packages, `3d/src/look-engine/${engine}/nodes.ts`)
    const target = `../${other}/nodes.ts`
    expect(violations(file, `import type { Options } from '${target}'`)).toEqual([target])
    expect(violations(file, `export * from '../../look.ts'`)).toEqual([`../../look.ts`])
    expect(violations(file, "import type { Light } from '../../scene.ts'")).toEqual([])
  }
})

test('imports and re-exports cannot name another package’s source', () => {
  const file = join(packages, 'create-automata/template-3d/src/main.ts')
  const source = `
    import type { Game } from '@automataframework/core/src/index.ts'
    export { paths } from '@automataframework/extensions/src/entries/paths.ts'
    const load = () => import('@automataframework/worlds/src/index.ts')
  `
  expect(violations(file, source)).toEqual([
    '@automataframework/core/src/index.ts',
    '@automataframework/extensions/src/entries/paths.ts',
    '@automataframework/worlds/src/index.ts',
  ])
})

test('Svelte scripts and styles both respect package boundaries, and data files are ignored', () => {
  const folder = join(packages, 'shell/src')
  const component = `
    <script lang="ts">import { game } from '../../core/src/index.ts'</script>
    <style>@import '@automataframework/other/src/theme.css';</style>
  `
  expect(violations(join(folder, 'Game.svelte'), component)).toEqual([
    '../../core/src/index.ts',
    '@automataframework/other/src/theme.css',
  ])
  expect(violations(join(folder, 'game.json'), '{"title": "Game"}')).toEqual([])
})

test('package source uses public entries across package boundaries', () => {
  const problems: string[] = []
  function walk(folder: string) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const file = join(folder, entry.name)
      if (entry.isDirectory()) {
        if (file === join(packages, 'sample-3d')) continue // R5-7 rebuilds sample-3d and brings it into this check.
        if (entry.name !== 'node_modules' && entry.name !== 'dist') walk(file)
      } else if (entry.isFile() && relative(packages, folder).split(sep).includes('src')) {
        for (const specifier of violations(file, readFileSync(file, 'utf8')))
          problems.push(`${relative(packages, file)} imports ${specifier}`)
      }
    }
  }
  walk(packages)
  expect(problems).toEqual([])
})

// A bundler may pass `using` through as it is, and older versions of Safari then refuse the whole file.
test('source that runs in a browser never declares anything with `using`', () => {
  const nodeOnly = /^(tools|world-builder|create-automata)\//
  const found = [...new Bun.Glob('*/src/**/*.{ts,svelte}').scanSync(packages)]
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => !nodeOnly.test(file))
    .filter((file) => /^\s*(await )?using \w+ =/m.test(readFileSync(join(packages, file), 'utf8')))
  expect(found).toEqual([])
})

test('K-52 simulation code cannot use the mesh baker or its maths', () => {
  const system = join(packages, 'worlds/src/agents/walk.ts')
  expect(
    violations(system, "import { findPath } from 'navcat'; import('navcat/blocks'); import type { Vec3 } from 'math'"),
  ).toEqual(['navcat', 'navcat/blocks', 'math'])
})

test('the public sectors kinds entry has no transitive Node imports', async () => {
  const entry = Bun.resolveSync('@automataframework/world-builder/kinds', import.meta.dirname)
  expect(entry).toBe(join(packages, 'world-builder/src/kinds.ts'))
  const files = new Set([entry])
  for (const file of files) {
    for (const { value: specifier } of references(file, readFileSync(file, 'utf8'))) {
      expect(
        specifier.startsWith('node:') || isBuiltin(specifier),
        `${relative(packages, file)} imports ${specifier}`,
      ).toBe(false)
      expect(specifier, relative(packages, file)).not.toMatch(/^(?:navcat|math)(?:\/|$)/)
      files.add(Bun.resolveSync(specifier, dirname(file)))
    }
  }
  const bundle = await Bun.build({ entrypoints: [entry], target: 'browser', metafile: true })
  expect(bundle.success).toBe(true)
  expect(
    Object.keys(bundle.metafile!.inputs).filter((path) =>
      /node_modules[\\/](navcat|math|fflate|meshoptimizer)[\\/]/.test(path),
    ),
  ).toEqual([])
  const { sectorsKinds, blueprint } = await import('@automataframework/world-builder/kinds')
  const scene = await import('@automataframework/3d/scene')
  const plan = await import('@automataframework/world-builder/plan')
  expect(blueprint).toBe(scene.blueprint)
  expect(scene.sectorsSchema).toBeDefined()
  expect(sectorsKinds.sectors3D).toBe(scene.sectorsSchema)
  expect(plan.sectors).toBe(scene.sectors)
})

for (const [look, folders] of Object.entries(rendererFolders)) {
  test('RST-85 ' + look + ' uses only core outside 3D and avoids browser globals', () => {
    const source = join(packages, '3d/src')
    const files = folders.flatMap((folder) => [...new Bun.Glob(folder + '/**/*.ts').scanSync(source)])
    files.push('look.ts')
    expect(files.length).toBeGreaterThan(1)
    for (const folder of folders) expect(readdirSync(join(source, folder))).not.toContain('colour-tables')
    for (const file of files) {
      const path = join(source, file)
      const text = readFileSync(path, 'utf8')
      expect(text, file).not.toMatch(/quantise|getExtension|\b(document|window|navigator)\b|node:/)
      for (const { value } of references(path, text))
        if (!value.startsWith('.')) {
          const approved = ['@automataframework/core', '@automataframework/core/render']
          if (/^look-engine\/(retro|physical)\/nodes\.ts$/.test(file.replaceAll('\\', '/')))
            approved.push('three/webgpu')
          expect(approved, file).toContain(value)
        }
    }
  })
}

test('K-63 the camera adapter, builder and navcat share one exact math version', () => {
  expect(dependencies('3d')['@pmndrs/klipp']).toBe('0.20.1')
  expect(dependencies('world-builder')).toMatchObject({ navcat: '0.5.0', math: '0.2.0' })
  const lock = Bun.YAML.parse(readFileSync(join(packages, '../pnpm-lock.yaml'), 'utf8')) as {
    overrides: Record<string, string>
    packages: Record<string, unknown>
    snapshots: Record<string, { dependencies?: Record<string, string> }>
  }
  expect(lock.overrides.math).toBe('0.2.0')
  const expected = ['@pmndrs/klipp@0.20.1', 'math@0.2.0', 'navcat@0.5.0']
  for (const group of [lock.packages, lock.snapshots]) {
    const keys = Object.keys(group).filter((key) => /^(@pmndrs\/klipp|navcat|math)@/.test(key))
    expect(keys.map((key) => key.split('(')[0]).toSorted()).toEqual(expected)
  }
  for (const [key, snapshot] of Object.entries(lock.snapshots))
    if (/^(@pmndrs\/klipp|navcat)@/.test(key)) expect(snapshot.dependencies?.math, key).toBe('0.2.0')
})

test('one exact version of three serves every package that draws', () => {
  for (const name of ['core', '2d', '3d']) {
    const { dependencies, devDependencies } = JSON.parse(readFileSync(join(packages, name, 'package.json'), 'utf8'))
    expect([name, dependencies.three, devDependencies['@types/three']]).toEqual([name, '0.188.0', '0.188.0'])
  }
  for (const manifest of new Bun.Glob('*/package.json').scanSync(packages)) {
    const { dependencies, devDependencies } = JSON.parse(readFileSync(join(packages, manifest), 'utf8'))
    expect([undefined, '0.188.0'], manifest).toContain({ ...devDependencies, ...dependencies }.three)
  }
  const lock = readFileSync(join(packages, '../pnpm-lock.yaml'), 'utf8')
  expect(
    [...new Set(lock.match(/^ {2}'?(?:@types\/)?three@[^:'(]+/gm))].map((entry) => entry.trim().replace("'", '')),
  ).toEqual(['@types/three@0.188.0', 'three@0.188.0'])
})

test('RST-85 the render owner asks for no WebGL2 extension but the one that gives a context back', () => {
  const asked: string[] = []
  const files = ['render.ts', ...new Bun.Glob('render/**/*.ts').scanSync(join(packages, 'core/src'))]
  expect(files.length).toBeGreaterThan(10)
  for (const file of files)
    for (const [, name] of readFileSync(join(packages, 'core/src', file), 'utf8').matchAll(/getExtension\(([^)]*)\)/g))
      asked.push(file.replaceAll('\\', '/') + ' ' + name)
  expect(asked).toEqual(["render/owner/owner.ts 'WEBGL_lose_context'"])
})

test('the library converts no colour, and one place says so', () => {
  const found: string[] = []
  for (const file of new Bun.Glob('*/src/**/*.{ts,svelte}').scanSync(packages)) {
    const text = readFileSync(join(packages, file), 'utf8')
    if (/SRGBColorSpace|ColorManagement\.enabled/.test(text)) found.push(file.replaceAll('\\', '/'))
  }
  expect(found).toEqual(['core/src/render/owner/owner.ts'])
})

const dependencies = (name: string) =>
  JSON.parse(readFileSync(join(packages, name, 'package.json'), 'utf8')).dependencies

test('only the development CLI installs the QR encoder and Vite belongs to the game', () => {
  expect(dependencies('tools').uqr).toBe('0.1.3')
  expect(dependencies('tools')).not.toHaveProperty('vite')
  for (const name of ['core', 'shell']) expect(dependencies(name)).not.toHaveProperty('uqr')
})

const imports = (file: string) => references(file, readFileSync(file, 'utf8')).map((item) => item.value)

function checkDependency(name: string, version: string, owners: string[], writers: string[], peer = '') {
  for (const manifest of new Bun.Glob('*/package.json').scanSync(packages)) {
    const owner = manifest.split(/[\\/]/)[0]!
    expect(dependencies(owner)?.[name], owner).toBe(owners.includes(owner) ? version : undefined)
  }
  const lock = Bun.YAML.parse(readFileSync(join(packages, '../pnpm-lock.yaml'), 'utf8')) as {
    packages: Record<string, unknown>
    snapshots: Record<string, unknown>
  }
  for (const group of [lock.packages, lock.snapshots])
    expect(Object.keys(group).filter((key) => key.startsWith(name + '@'))).toEqual([
      name + '@' + version + (group === lock.snapshots ? peer : ''),
    ])

  const found = []
  for (const file of new Bun.Glob('**/src/**/*.{ts,js,mjs,cjs,mts,cts,svelte,css}').scanSync(packages)) {
    const path = file.replaceAll('\\', '/')
    if (path.includes('/node_modules/') || path.includes('/dist/')) continue
    if (imports(join(packages, file)).some((item) => item === name || item.startsWith(name + '/'))) found.push(path)
  }
  expect(found.toSorted()).toEqual(writers)
}

test('only the cloth adapter imports the pinned springbone library', () => {
  const lock = Bun.YAML.parse(readFileSync(join(packages, '../pnpm-lock.yaml'), 'utf8')) as {
    packages: Record<string, { resolution: { integrity: string } }>
  }
  expect(lock.packages['@pixiv/three-vrm-springbone@3.7.0']!.resolution.integrity).toBe(
    'sha512-5mGQDK6IXj1OhWbG6bF6XgcTUUVwGcDMV3Czdp7AzkPQWMSycSx2/TSI4Qo5Of4UxOzfVjH0eSiOOdxWuc/GCA==',
  )
  checkDependency(
    '@pixiv/three-vrm-springbone',
    '3.7.0',
    ['cloth'],
    ['cloth/src/chains/springbone.ts'],
    '(three@0.188.0)',
  )
})

test('A-31b only 3d, tools and world-builder depend on the pinned fflate', () => {
  checkDependency(
    'fflate',
    '0.8.4',
    ['3d', 'tools', 'world-builder'],
    [
      '3d/src/bake/read.ts',
      'tools/src/asset-adapters/stock/ambientcg.ts',
      'tools/src/sync/zip.ts',
      'world-builder/src/codecs/deflate.ts',
    ],
  )
})

test('only world-builder depends on the pinned meshoptimizer', () => {
  checkDependency('meshoptimizer', '1.3.0', ['world-builder'], ['world-builder/src/asset-shape/levels.ts'])
})

test('the 3D starter ships neither bake encoder', async () => {
  const entry = join(packages, 'create-automata/template-3d/src/main.ts')
  const bundle = await Bun.build({
    entrypoints: [entry],
    external: ['@automataframework/shell/fonts/*', '*.css?inline', '@mori2003/jsimgui'],
    tsconfig: join(packages, '../tsconfig.json'),
    target: 'browser',
    metafile: true,
    loader: { '.svelte': 'text' },
  })
  expect(bundle.success).toBe(true)
  expect(
    Object.keys(bundle.metafile!.inputs).filter((path) => /node_modules[\\/](fflate|meshoptimizer)[\\/]/.test(path)),
  ).toEqual([])
})

test('S33 only the opt-in physics entry can reach 2D Rapier', () => {
  const root = join(packages, 'physics/src')
  const engine = '@dimforge/rapier2d-deterministic-compat'
  expect(violations(join(packages, 'core/src/index.ts'), `import '${engine}'`)).toEqual([engine])
  function reachable(entry: string, forbidden: RegExp) {
    const files = new Set([join(root, entry)])
    for (const file of files)
      for (const name of imports(file)) {
        expect(name, relative(root, file)).not.toMatch(forbidden)
        if (name.startsWith('.')) files.add(resolve(dirname(file), name))
      }
    return files
  }
  const two = reachable('2d.ts', /^(?:three\b|@automataframework\/3d\b|@dimforge\/rapier3d)/)
  reachable('index.ts', /^@dimforge\/rapier2d/)
  reachable('kinds.ts', /^@dimforge\/rapier/)
  for (const name of new Bun.Glob('**/*.ts').scanSync(root)) {
    const file = join(root, name)
    if (imports(file).includes(engine)) expect(two.has(file), file).toBe(true)
  }
  expect(dependencies('physics')[engine]).toBe('0.21.0')
  const lock = readFileSync(join(packages, '../pnpm-lock.yaml'), 'utf8')
  expect([...new Set(lock.match(/@dimforge\/rapier2d-deterministic-compat@[^':\s]+/g))]).toEqual([engine + '@0.21.0'])
})

test('S33 only type imports go from physics to 2d and neither renderer reaches physics', () => {
  for (const name of ['2d', '3d'])
    expect(violations(join(packages, name, 'src/index.ts'), "import '@automataframework/physics/2d'")).toEqual([
      '@automataframework/physics/2d',
    ])
  const file = join(packages, 'physics/src/2d.ts')
  expect(violations(file, "import type {Tilemap2D} from '@automataframework/2d'")).toEqual([])
  expect(violations(file, "import {tilemap2D} from '@automataframework/2d'")).toEqual(['@automataframework/2d'])
})
