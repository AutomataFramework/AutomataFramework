import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'

const root = resolve(import.meta.dirname, '..')
const source = join(root, 'src')
const layers = [
  'maths',
  'two-bone',
  'scene-schema',
  'scene-resolve',
  'glb',
  'light-field',
  'built-scene',
  'gltf-meshes',
  'gltf-splats',
  'gltf-skins',
  'gltf-clips',
  'scene-check',
  'bone-names',
  'backend',
  'grade',
  'grade-shaders',
  'look-settings',
  'bone-rows',
  'rig',
  'clips',
  'pose',
  'pose-intent',
  'pose-feet',
  'pose-reach',
  'pose-look',
  'pose-solver',
  'figure-schema',
  'figure-read',
  'figure-check',
  'camera',
  'grid',
  'camera-settings',
  'controls',
  'camera-angles',
  'look-input',
  'camera-collision',
  'spring-arm',
  'aim-help',
  'camera-feel',
  'wall-fade',
  'fade-sweep',
  'shoulder-camera',
  'orbit-camera',
  'camera-scene',
  'effect-schema',
  'effect-settings',
  'effect-scene',
  'effect-check',
  'light-areas',
  'retro-light',
  'png',
  'bake-visibility',
  'bake-sample',
  'bake-splats',
  'glb-write',
  'bake',
  'webgpu-skin',
  'webgpu-pipeline',
  'backend-webgpu',
  'backend-webgl2',
  'backend-native',
  'backend-open',
  'skin-shaders',
  'light-shaders',
  'surfaces',
  'mesh-surface',
  'splat-surface',
  'look',
  'plain-look',
  'automata-look',
  'shapes',
  'assets',
  'draw-list',
  'draw',
  'effects',
  'figure-live',
  'figures',
  'fade',
  'beautify',
  'frame-hooks',
  'frame-pipeline',
  'stage',
  'run',
]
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
test('3D-1 and 3D-2 each part uses only earlier features', () => {
  expect(layers).toHaveLength(83)
  expect(layers.slice(layers.indexOf('frame-hooks'), layers.indexOf('stage'))).toEqual([
    'frame-hooks',
    'frame-pipeline',
  ])
  expect(layers[layers.indexOf('backend-open') - 1]).toBe('backend-native')
  expect(layers[layers.indexOf('draw') - 1]).toBe('draw-list')
  expect(layers.slice(layers.indexOf('spring-arm'), layers.indexOf('camera-scene') + 1)).toEqual([
    'spring-arm',
    'aim-help',
    'camera-feel',
    'wall-fade',
    'fade-sweep',
    'shoulder-camera',
    'orbit-camera',
    'camera-scene',
  ])
  expect(layers.indexOf('effects')).toBe(layers.indexOf('draw') + 1)
  expect(imports(join(source, 'features/effects/landing.ts')).filter((name) => name.startsWith('.'))).toEqual([
    '../draw/draw.ts',
  ])
  expect(layerProblems(source, layers)).toEqual([])
})
test('BFY-24 draw imports no Beautify features', () => {
  for (const file of files(join(source, 'features/draw'))) {
    for (const name of imports(file)) {
      if (name.startsWith('.'))
        expect(feature(resolve(dirname(file), name)), name).not.toMatch(
          /^(?:effect-|light-|retro-|modern-|particles$|grades$|beautify)/,
        )
    }
  }
})
test('3D-4 no dependency on the 2D renderer', () => {
  const manifest = JSON.parse(read(join(root, 'package.json')))
  expect(manifest.devDependencies ?? {}).toEqual({})
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual(['@automataframework/core', 'zod'])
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
const feature = (file: string) => relative(source, file).split(sep)[1] ?? ''

const sceneParts = new Set([
  'grade',
  'grade-shaders',
  'look-settings',
  'maths',
  'two-bone',
  'scene-schema',
  'scene-resolve',
  'glb',
  'light-field',
  'built-scene',
  'gltf-meshes',
  'gltf-splats',
  'gltf-skins',
  'gltf-clips',
  'scene-check',
  'bone-names',
  'rig',
  'clips',
  'pose',
  'pose-intent',
  'pose-feet',
  'pose-reach',
  'pose-look',
  'pose-solver',
  'figure-schema',
  'figure-read',
  'figure-check',
  'camera',
  'grid',
  'camera-settings',
  'controls',
  'camera-angles',
  'look-input',
  'camera-collision',
  'spring-arm',
  'aim-help',
  'camera-feel',
  'wall-fade',
  'fade-sweep',
  'shoulder-camera',
  'orbit-camera',
  'camera-scene',
  'effect-schema',
  'effect-settings',
  'effect-scene',
  'effect-check',
  'light-areas',
  'retro-light',
])
const bakeParts = new Set(['png', 'bake-visibility', 'bake-sample', 'bake-splats', 'glb-write', 'bake'])
const drawingParts = new Set([
  'backend',
  'bone-rows',
  'webgpu-skin',
  'webgpu-pipeline',
  'backend-webgpu',
  'backend-webgl2',
  'backend-native',
  'backend-open',
  'skin-shaders',
  'light-shaders',
  'surfaces',
  'mesh-surface',
  'splat-surface',
  'look',
  'plain-look',
  'automata-look',
  'shapes',
  'assets',
  'draw-list',
  'draw',
  'effects',
  'figure-live',
  'figures',
  'fade',
  'beautify',
  'frame-hooks',
  'frame-pipeline',
  'stage',
  'run',
])
test('3D-6 and FIG-8 entry points stay inside their named layers', () => {
  expect([...sceneParts, ...bakeParts, ...drawingParts].toSorted()).toEqual(layers.toSorted())
  const portable = new Set(
    [
      'bone-rows/rows',
      'backend/texture',
      'backend/batch',
      'draw-list/figure',
      'draw-list/layers',
      'figure-live/api',
      'figure-live/index',
    ].map((file) => join(source, 'features', file + '.ts')),
  )
  for (const file of files(source)) {
    const part = feature(file)
    const scene = portable.has(file) || file === join(source, 'scene.ts') || sceneParts.has(part)
    const bake = file === join(source, 'bake.ts') || bakeParts.has(part)
    if (scene || bake)
      expect(read(file).replace("z.enum(['open', 'step', 'door', 'window', 'partition'])", '')).not.toMatch(
        /\b(?:document|window|navigator)\b|GPU|WebGL/,
      )
    for (const name of imports(file)) {
      if (name.startsWith('.')) {
        const path = resolve(dirname(file), name)
        const target = feature(path)
        expect(
          portable.has(path) ||
            sceneParts.has(target) ||
            (bake && bakeParts.has(target)) ||
            (!scene && !bake && drawingParts.has(target)),
          file + ' imports ' + name,
        ).toBe(true)
      } else if (name.startsWith('node:')) expect(bakeParts.has(part)).toBe(true)
      else if (scene || bake) expect(['@automataframework/core', 'zod']).toContain(name)
    }
  }
})

test('PHY-28 and PHY-83 two-bone uses only core and maths and avoids native transcendental functions', () => {
  expect(layers.slice(0, 2)).toEqual(['maths', 'two-bone'])
  for (const file of files(join(source, 'features', 'two-bone'))) {
    for (const name of imports(file)) {
      if (name.startsWith('.')) expect(['maths', 'two-bone']).toContain(feature(resolve(dirname(file), name)))
      else expect(name).toBe('@automataframework/core')
    }
    read(file)
      .split('\n')
      .forEach((line, index) => {
        expect(line, `${relative(source, file)}:${index + 1}`).not.toMatch(/\bMath\.(sin|cos|tan|atan2|acos|exp|pow)\b/)
      })
  }
})

test('CAM-2 no workspace package depends on klipp', () => {
  for (const path of new Bun.Glob('**/package.json').scanSync({ cwd: resolve(root, '../..'), onlyFiles: true })) {
    if (path.split(/[\\/]/).some((folder) => ['node_modules', 'dist', '.git'].includes(folder))) continue
    expect(read(resolve(root, '../..', path))).not.toContain('@pmndrs/klipp')
  }
})
const cameraParts = new Set([
  'camera-settings',
  'controls',
  'camera-angles',
  'look-input',
  'camera-collision',
  'spring-arm',
  'aim-help',
  'camera-feel',
  'wall-fade',
  'fade-sweep',
  'shoulder-camera',
  'orbit-camera',
  'rail',
  'rail-camera',
  'camera-blend',
  'camera-scene',
  'camera-director',
  'photo-filters',
  'photo-camera',
])
test('CAM-3 and BFY-16 light areas and camera calculations have no platform trig or shared mutable state', () => {
  const problems: string[] = []
  for (const file of files(source).filter(
    (path) => cameraParts.has(feature(path)) || ['light-areas', 'retro-light'].includes(feature(path)),
  )) {
    const code = read(file)
    if (feature(file) !== 'camera-angles')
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
        (['light-areas', 'retro-light'].includes(feature(file)) &&
          /\b(?:Date|performance|Math\.random)\b/.test(line)) ||
        /^(?:export )?(?:let|var)\b|\bMath\.(?:sin|cos|tan|atan2|acos|asin|exp|pow|hypot)\b/.test(line)
      )
        problems.push(`${relative(source, file)}:${index + 1} ${line}`)
    }
  }
  expect(problems).toEqual([])
})

test('PHY-28 and FIG-13 pose arithmetic and its transitive maths imports stay exact', () => {
  const parts = new Set(['rig', 'clips', 'pose', ...layers.filter((part) => part.startsWith('pose-')), 'figure-read'])
  const reachable = new Set(files(source).filter((file) => parts.has(feature(file))))
  for (const file of reachable) {
    if (parts.has(feature(file)) || feature(file) === 'maths')
      expect(read(file), relative(source, file)).not.toMatch(/\bMath\s*\.\s*(?!(?:sqrt|floor)\b)\w+/)
    for (const name of imports(file)) if (name.startsWith('.')) reachable.add(resolve(dirname(file), name))
  }
})

test('BAKE-10 bake sums use only portable Math operations', () => {
  for (const part of bakeParts)
    for (const file of files(join(source, 'features', part))) {
      for (const [, member] of read(file).matchAll(/\bMath\s*\.\s*(\w+)/g))
        expect(['sqrt', 'floor', 'fround', 'imul', 'PI'], file).toContain(member!)
    }
})

test('RST-85 the renderer needs no WebGL2 extensions', () => {
  for (const file of files(source)) expect(read(file), relative(source, file)).not.toMatch(/\bgetExtension\b/)
})

test('RST-45 shared settings and grade data have no shader or renderer dependencies', () => {
  for (const file of files(source)) {
    for (const name of imports(file)) {
      expect(name).not.toMatch(/(modern|vintage)-3d/)
      if (['look-settings', 'grade'].includes(feature(file))) expect(name).not.toContain('shader')
    }
  }
})
