import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { references } from '../../../scripts/module-paths.ts'
import { rendererFolders } from '../../../tests/lib/renderer-folders.ts'
import layers from '../modules.json' with { type: 'json' }

const root = resolve(import.meta.dirname, '..')
const source = join(root, 'src')
const read = (path: string) => readFileSync(path, 'utf8')
function files(directory: string) {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.(ts|svelte|js)$/.test(path))
    .map((path) => join(directory, path))
}
function imports(path: string) {
  return [...read(path).matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/g)].map(
    (match) => match[1]!,
  )
}
test('only the environment loaders import the float picture decoders', () => {
  const repository = resolve(root, '../..')
  const sources = new Bun.Glob('**/*.{ts,tsx,mts,js,mjs,cjs,svelte}')
  const found: string[] = []
  for (const file of sources.scanSync({ cwd: repository })) {
    if (/(^|[\\/])(node_modules|dist|coverage|test-results)[\\/]/.test(file)) continue
    for (const name of imports(join(repository, file))) {
      const decoder = /\/loaders\/(HDRLoader|EXRLoader)(?:\.js)?$/.exec(name)
      if (decoder) found.push(file.split(sep).join('/') + ' ' + decoder[1])
    }
  }
  expect(found.toSorted()).toEqual([
    'packages/3d/src/environment/loaders.ts EXRLoader',
    'packages/3d/src/environment/loaders.ts HDRLoader',
  ])
})
test('BFY-24 drawing stays independent of effects and lighting', () => {
  expect(imports(join(source, 'draw/landing.ts')).filter((name) => name.startsWith('.'))).toEqual(['./commands.ts'])
  for (const file of ['draw/draw.ts', 'draw/commands.ts', 'draw/index.ts']) {
    for (const name of imports(join(source, file))) {
      expect(name).not.toMatch(/(?:effects|light|retro|modern|particles|grade|beautify|landing|puff)/)
    }
  }
})
test('3D-4 no dependency on the 2D renderer', () => {
  const manifest = JSON.parse(read(join(root, 'package.json')))
  expect(Object.keys(manifest.devDependencies)).toEqual(['@types/three'])
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual([
    '@automataframework/core',
    '@pmndrs/klipp',
    'fflate',
    'three',
    'three-mesh-bvh',
    'zod',
  ])
  for (const file of [...files(source), ...files(import.meta.dirname)]) {
    expect(
      imports(file).filter(
        (name) => /^(?:@automataframework\/2d|pixi\.js)(?:\/|$)/.test(name) || name.includes('/2d/src/'),
      ),
    ).toEqual([])
  }
})
test('3D-5 no cost to games using other packages', () => {
  for (const folder of ['core', '2d', 'shell', 'extensions', 'rooms', 'art']) {
    for (const file of files(join(root, '..', folder, 'src'))) {
      expect(
        imports(file).filter((name) => name.startsWith('@automataframework/3d') || name.includes('/3d/src/')),
      ).toEqual([])
    }
  }
})
function domain(file: string) {
  const [part, nested] = relative(source, file).split(sep)
  if (part === 'lens' && nested === 'focus') return 'lens/focus'
  if (part === 'light' && nested === 'spots') return 'light/spots'
  if (part === 'lens' && nested === 'filters') return 'lens/filters'
  if (part === 'particles' && nested === 'compute') return 'particles/compute'
  if (part === 'material-draw' && nested === 'passes') return 'material-draw/passes'
  if (part === 'sky' && (nested === 'clock' || nested === 'gradient')) return 'sky/' + nested
  if (
    part === 'look-engine' ||
    part === 'lens' ||
    part === 'reflections' ||
    part === 'shadows' ||
    part === 'visibility' ||
    part === 'global-light'
  )
    return part + '/' + nested
  if (part === 'bake' && (nested === 'stretch' || nested === 'surface')) return 'bake/' + nested
  return part === 'cameras' && (nested === 'drawing' || nested === 'photo') ? 'cameras/' + nested : part!
}
const sceneParts = new Set([
  'geometry',
  'glb',
  'models',
  'skinned-cloud',
  'blueprints',
  'materials',
  'appearance/later',
  'appearance',
  'atmospheres/later',
  'atmospheres',
  'atmosphere-views',
  'sky/clock',
  'look-presets',
  'prefabs',
  'scene',
  'scene/sectors',
  'scene/components',
  'scene/paint',
  'scene/volumes',
  'scene/placed',
  'reflections/probes',
  'rig',
  'rig-fit',
  'pose',
  'figure-content',
  'camera-settings',
  'camera-physical',
  'camera-content',
  'animation/solvers',
  'animation',
  'cameras',
  'cameras/photo',
  'cameras/sway',
  'follow-look',
  'follow-look/first-person',
  'camera-modes',
  'camera-rig',
  'camera-rig/targets',
  'effects',
  'light',
  'built-scene',
  'check-poses',
  'layer-raster',
  'layer-leaks',
])
const bakeParts = new Set(['bake/stretch', 'bake/surface', 'bake', 'bake-write'])
const drawingParts = new Set([
  'surfaces',
  'sprites',
  'motion',
  'draw/load',
  'draw',
  'cameras/drawing',
  'material-draw/passes',
  'material-draw',
  'detail-levels',
  'decals',
  'particles',
  'particles/compute',
  'look-definition',
  'uniform-layout',
  'look-engine/presets',
  'look-engine/quality',
  'look-engine/baked-light',
  'look-engine/surface',
  'look-engine/features',
  ...rendererFolders.shared,
  'look-engine/fit',
  'look-engine/state',
  'look-engine/graph',
  'figure-draw/parts',
  'figure-draw/cloth',
  'figure-draw/overlays',
  'figure-draw/deform',
  'figure-draw',
  'figure-draw/render',
  'figure-draw/view-mask',
  'figure-draw/splats/order',
  'figure-draw/splats',
  'render-graph/geometry',
  'render-graph/surfaces',
  'render-graph/order',
  'render-graph',
  'render-graph/passes',
  'render-graph/cards',
  'render-graph/execution',
  'shadows/static',
  'shadows/soft',
  'shadows/capsule',
  'shafts',
  'render-graph/stages/lighting',
  'sky',
  'fog/grid',
  'fog-volumes',
  'light-volumes',
  'lens/focus',
  'light/spots',
  'fog',
  'clouds',
  'weather',
  'environment',
  'global-light/probes',
  'global-light/screen',
  'foliage',
  'foliage/grass',
  'reflections/pyramid',
  'visibility/cull',
  'visibility/indirect',
  'reflections/screen',
  'lens/motion',
  'render-graph/stages/atmosphere',
  'render-graph/stages',
  'render-graph/shadows',
  'render-graph/sky',
  'lens/filters',
  'lens/upscale',
  'filters',
  'stage/cards',
  'stage/shards',
  'stage/frame',
  'stage/pipelines',
  'stage/pipeline-select',
  'primitives',
  'picking',
  'editor',
  'stage/inspect',
  'stage/look',
  'stage',
  'views',
  'reflections/planar',
  'scene-loading',
  'module',
  'look/later',
  'look',
  'look/weather',
])
const retro = [...rendererFolders.vintage, 'painted']
const physical = rendererFolders.modern
const lookParts = new Set(
  [...retro, ...physical].flatMap((part) =>
    files(join(source, part)).map((file) => relative(source, dirname(file)).split(sep).join('/')),
  ),
)
const shaderParts = new Set(
  files(join(source, 'shaders')).map((file) => relative(source, dirname(file)).split(sep).join('/')),
)
test('each look loads only its own shader family, including lazy renderer imports', () => {
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  for (const [entry, mode, other] of [
    ['vintage', 'retro', 'physical'],
    ['modern', 'physical', 'retro'],
  ] as const) {
    const reachable = new Set([join(source, 'look-engine', mode, 'nodes.ts')])
    for (const file of reachable) {
      if (!file.endsWith('.ts')) continue
      for (const { path } of scanner.scanImports(read(file)))
        if (path.startsWith('.')) reachable.add(resolve(dirname(file), path))
    }
    expect(reachable).toContain(join(source, 'shaders/forward', mode + '.ts'))
    const forbidden = join(source, 'shaders', other) + sep
    expect(
      [...reachable].filter((file) => file.startsWith(forbidden)),
      entry,
    ).toEqual([])
  }
})
test('retro and physical shaders depend only on their own layers and shared helpers', () => {
  const shared = ['decals', 'geometry', 'encode', 'splat', 'screen', 'surface', 'figure-surface', 'spots']
  const groups = [
    ['retro', 'painted', 'grid'],
    ['physical', 'film', 'fog', 'sky', 'water', 'occlusion'],
  ]
  const shaders = join(source, 'shaders')
  for (const layer of [...groups.flat(), ...shared]) {
    const group = groups.find((parts) => parts.includes(layer))
    const allowed = group ? [...group, ...shared, 'shared'] : [layer, 'shared']
    for (const file of files(join(shaders, layer)))
      for (const name of imports(file)) {
        if (!name.startsWith('.')) continue
        const target = relative(shaders, resolve(dirname(file), name)).split(sep)[0]!
        if (target === '..') expect(resolve(dirname(file), name)).toStartWith(join(source, 'uniform-layout') + sep)
        else expect(allowed, file + ' imports ' + name).toContain(target)
      }
  }
})
test('3D-6 and FIG-8 entry points stay inside their named layers', () => {
  expect([...sceneParts, ...bakeParts, ...drawingParts, ...lookParts, ...shaderParts].toSorted()).toEqual(
    layers.toSorted(),
  )
  // The shared lamp adapter packs shader rows. The rest of light stays portable.
  const lampAdapter = join(source, 'light/lamps.ts')
  const presets = join(root, 'presets/materials')
  const filesOfStock = new Set(
    readdirSync(presets)
      .filter((file) => file.endsWith('.json'))
      .map((file) => join(presets, file)),
  )
  const photoPresets = new Set(
    ['none', 'mono', 'sepia', 'warm', 'cool', 'vivid'].map((name) =>
      join(root, 'presets/filters/photo-' + name + '.json'),
    ),
  )
  const portable = new Set(
    [
      'draw/figure',
      'draw/batches',
      'figure-draw/parts/layers',
      'figure-draw/api',
      'figure-draw/parts/register',
      'figure-draw/parts/update',
      'figure-draw/index',
      'look/later/notes',
      'look/later/rules',
      'look/notes',
      'look/grade',
      'look/appearance-settings',
    ].map((file) => join(source, file + '.ts')),
  )
  for (const file of files(source)) {
    const part = domain(file)
    const look =
      part === 'look.ts'
        ? [
            ...retro,
            ...physical,
            'look-engine/state',
            'look-engine/graph',
            'look-engine/presets',
            'look-engine/features',
          ]
        : retro.includes(part)
          ? retro
          : physical.includes(part)
            ? physical
            : undefined
    const scene =
      portable.has(file) || file === join(source, 'scene.ts') || (sceneParts.has(part) && file !== lampAdapter)
    const bake = file === join(source, 'bake.ts') || bakeParts.has(part)
    if (scene || bake)
      expect(read(file).replace("z.enum(['open', 'step', 'door', 'window', 'partition'])", '')).not.toMatch(
        /\b(?:document|window|navigator)\b|GPU|WebGL/,
      )
    for (const name of imports(file)) {
      if (name.startsWith('.')) {
        const path = resolve(dirname(file), name)
        const target = domain(path)
        if (look) {
          const entry = ['stage', 'module', 'figure-draw', 'sprites', 'light', 'surfaces', 'geometry'].includes(target)
            ? relative(source, path).split(sep).join('/')
            : target
          expect(
            [
              ...look,
              ...rendererFolders.shared,
              'uniform-layout',
              'look-engine/quality',
              'look-engine/baked-light',
              'look-engine/surface',
              'index.ts',
              'scene.ts',
              'materials',
              'draw',
              'render-graph',
              ...(file === join(source, 'look-engine/grid/grid.ts') ? ['weather'] : []),
              ...(file === join(source, 'sky/gradient/cube.ts') ? ['sky', 'geometry/attachment.ts'] : []),
              ...(file === join(source, part, 'nodes.ts') && part.startsWith('look-engine/')
                ? [
                    ...(path === join(source, 'decals/draw.ts') ? ['decals'] : []),
                    'clouds',
                    'weather',
                    'environment',
                    'global-light/probes',
                    'look-engine/features',
                    'shadows/static',
                    'shadows/soft',
                    'shadows/capsule',
                    'lens/motion',
                  ]
                : []),
              'shaders',
              'look',
              'appearance',
              'sprites/batch.ts',
              'figure-draw/render/geometry.ts',
              'figure-draw/view-mask/index.ts',
              'look-definition',
              'surfaces/world.ts',
              'light/lamps.ts',
              'light/spots',
              'figure-draw/render/shared.ts',
              'figure-draw/splats/buffers.ts',
              'figure-draw/splats/split.ts',
            ],
            file + ' imports ' + name,
          ).toContain(entry)
          continue
        }
        expect(
          (file === join(source, 'look/stock.ts') && filesOfStock.has(path)) ||
            (file === join(source, 'filters/photo.ts') && photoPresets.has(path)) ||
            portable.has(path) ||
            (['look-engine/state', 'look-engine/surface'].includes(part) &&
              [...retro, ...physical].includes(target) &&
              read(file)
                .split('\n')
                .some(
                  (line) =>
                    (line.startsWith('import type ') || line.includes('typeof import(')) &&
                    line.includes("'" + name + "'"),
                )) ||
            (['look-engine/quality', 'look-engine/baked-light', 'look-engine/surface', 'look-engine/presets'].includes(
              part,
            ) &&
              ['index.ts', 'scene.ts'].includes(target)) ||
            (sceneParts.has(target) && (path !== lampAdapter || (!scene && !bake))) ||
            (bake && bakeParts.has(target)) ||
            (!scene && !bake && (target === 'shaders' || drawingParts.has(target))),
          file + ' imports ' + name,
        ).toBe(true)
      } else if (name === 'fflate' || name.startsWith('fflate/')) {
        expect(file).toBe(join(source, 'bake/read.ts'))
        expect(name).toBe('fflate')
      } else if (name.startsWith('node:')) throw Error(file + ' imports ' + name)
      else if (scene || bake) expect(['@automataframework/core', 'zod']).toContain(name)
    }
  }
})

test('PHY-28 and PHY-83 two-bone uses only core and maths and avoids native transcendental functions', () => {
  const file = join(source, 'geometry/two-bone.ts')
  for (const name of imports(file)) {
    if (name.startsWith('.')) expect(domain(resolve(dirname(file), name))).toBe('geometry')
    else expect(name).toBe('@automataframework/core')
  }
  read(file)
    .split('\n')
    .forEach((line, index) => {
      expect(line, `${relative(source, file)}:${index + 1}`).not.toMatch(/\bMath\.(sin|cos|tan|atan2|acos|exp|pow)\b/)
    })
})

test('animation solvers keep platform trigonometry out of replay hashes', () => {
  for (const part of ['animation/solvers', 'rig-fit'])
    for (const file of files(join(source, part)))
      expect(read(file), relative(source, file)).not.toMatch(/\bMath\s*\.\s*(?!(?:sqrt|PI)\b)\w+/)
})

const adapter = join(source, 'cameras/drawing/adapter.ts')
test('only the drawing adapter imports the camera library, through its core entry', () => {
  const workspace = resolve(root, '../..')
  const found: string[] = []
  for (const path of new Bun.Glob('packages/**/src/**/*.{ts,js,svelte}').scanSync({ cwd: workspace })) {
    if (path.split(/[\\/]/).includes('node_modules')) continue
    const file = join(workspace, path)
    for (const name of imports(file)) {
      if (name.startsWith('@pmndrs/klipp')) {
        expect(file).toBe(adapter)
        found.push(name)
      }
      if (name.startsWith('.') && resolve(dirname(file), name) === adapter)
        expect(file).toBe(join(source, 'cameras/drawing/prepare.ts'))
    }
  }
  expect(found).toEqual(['@pmndrs/klipp'])
  expect(read(adapter)).not.toMatch(/performance\.now|Math\.random/)
})
const cameraParts = new Set([
  'camera-settings',
  'camera-content',
  'cameras',
  'cameras/drawing',
  'cameras/photo',
  'follow-look',
  'camera-modes',
  'camera-rig',
  'light',
])
test('CAM-3 and BFY-16 light areas and camera calculations have no platform trig or shared mutable state', () => {
  const problems: string[] = []
  for (const file of files(source).filter(
    (path) => cameraParts.has(domain(path)) && path !== join(source, 'cameras/camera.ts'),
  )) {
    const code = read(file)
    if (file === join(source, 'light/lamps.ts')) expect(code).toContain('sine(phase)')
    else if (file !== join(source, 'cameras/angles.ts'))
      expect(
        imports(file).includes('@automataframework/core') && /\b(?:sine|cosine|angleOf|arcCosine)\b/.test(code),
      ).toBe(false)
    const collections = Array.from(
      code.matchAll(/^(?:export )?const (\w+)[^=\n]*= (?:new (?:Map|Set|Array)\b|\[|\{)/gm),
      (match) => match[1]!,
    )
    for (const [index, line] of code.split('\n').entries()) {
      const writes = collections.some((name) =>
        new RegExp(
          `\\b${name}(?:\\.(?:set|add|delete|clear|push|pop|shift|unshift|splice|sort|reverse|fill)\\(|(?:\\[.+?\\]|\\.\\w+)\\s*=(?!=))`,
        ).test(line),
      )
      if (
        writes ||
        (domain(file) === 'light' && /\b(?:Date|performance|Math\.random)\b/.test(line)) ||
        /^(?:export )?(?:let|var)\b|\bMath\.(?:sin|cos|tan|atan2|acos|asin|exp|pow|hypot)\b/.test(line)
      )
        problems.push(`${relative(source, file)}:${index + 1} ${line}`)
    }
  }
  expect(problems).toEqual([])
})

test('PHY-28 and FIG-13 pose arithmetic and its transitive maths imports stay exact', () => {
  const exact = (file: string) =>
    ['rig', 'pose'].includes(domain(file)) ||
    ['figure-content/read.ts', 'figure-content/play.ts', 'geometry/index.ts', 'geometry/matrix.ts'].some(
      (path) => file === join(source, path),
    )
  const reachable = new Set(files(source).filter(exact))
  for (const file of reachable) {
    if (exact(file)) expect(read(file), relative(source, file)).not.toMatch(/\bMath\s*\.\s*(?!(?:sqrt|floor)\b)\w+/)
    for (const name of imports(file)) if (name.startsWith('.')) reachable.add(resolve(dirname(file), name))
  }
})

function checkBakeEntry(load = read) {
  const reachable = new Set([join(source, 'bake.ts')])
  for (const file of reachable) {
    for (const { value: name } of references(file, load(file))) {
      if (/^(?:node:|(?:navcat|math)(?:\/|$))/.test(name)) throw Error(file + ' imports ' + name)
      reachable.add(Bun.resolveSync(name === 'fflate' ? 'fflate/browser' : name, dirname(file)))
    }
  }
}

const portableBakeParts = [...bakeParts, 'check-poses', 'layer-raster', 'layer-leaks']

test('the full bake entry loads without Node or navigation dependencies', () => {
  const entry = JSON.parse(read(join(root, 'package.json'))).exports['./bake']
  expect(entry.browser ?? entry.import).toBe('./dist/bake.js')
  checkBakeEntry()
  const reader = join(source, 'bake/read.ts')
  expect(() => checkBakeEntry((file) => (file === reader ? "import 'node:fs'" : read(file)))).toThrow('imports node:fs')
  for (const part of portableBakeParts)
    for (const file of files(join(source, part))) expect(read(file), relative(source, file)).not.toMatch(/\bBuffer\b/)
})

test('BAKE-10 bake sums use only portable Math operations', () => {
  for (const part of portableBakeParts)
    for (const file of files(join(source, part))) {
      for (const [, member] of read(file).matchAll(/\bMath\s*\.\s*(\w+)/g))
        expect(
          bakeParts.has(part)
            ? ['sqrt', 'floor', 'fround', 'imul', 'PI']
            : ['sqrt', 'floor', 'ceil', 'round', 'max', 'min', 'abs', 'PI'],
          file,
        ).toContain(member!)
    }
})

test('RST-85 the renderer needs no WebGL2 extensions', () => {
  for (const file of files(source)) expect(read(file), relative(source, file)).not.toMatch(/\bgetExtension\b/)
})

test('RST-45 shared settings and grade data have no shader or renderer dependencies', () => {
  for (const file of files(source)) {
    for (const name of imports(file)) {
      expect(name).not.toMatch(/^@automataframework\/3d\/(modern|vintage)$/)
      if ([join(source, 'look/appearance-settings.ts'), join(source, 'look/grade.ts')].includes(file))
        expect(name).not.toContain('shader')
    }
  }
})
