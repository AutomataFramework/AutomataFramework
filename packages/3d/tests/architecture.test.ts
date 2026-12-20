import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import { parted } from '../../../scripts/check-line-budgets.ts'

const root = resolve(import.meta.dirname, '..')
const source = join(root, 'src')
const layers = parted['3d']!.flatMap((part) => part.features)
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
  expect(parted['3d']).toHaveLength(55)
  expect(layers.slice(layers.indexOf('spring-arm'), layers.indexOf('cutscene-check') + 1)).toEqual([
    'spring-arm',
    'aim-help',
    'camera-feel',
    'shoulder-camera',
    'wall-fade',
    'orbit-camera',
    'rail',
    'rail-camera',
    'camera-blend',
    'camera-scene',
    'camera-director',
    'cutscene-camera',
    'cutscene-steps',
    'cutscene-check',
  ])
  expect(layers.indexOf('effects')).toBe(layers.indexOf('draw') + 1)
  expect(imports(join(source, 'features/effects/landing.ts')).filter((name) => name.startsWith('.'))).toEqual([
    '../draw/draw.ts',
  ])
  expect(layerProblems(source, layers)).toEqual([])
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
  'maths',
  'two-bone',
  'scene-schema',
  'scene-resolve',
  'glb',
  'gltf-meshes',
  'gltf-splats',
  'gltf-skins',
  'gltf-clips',
  'scene-check',
  'bone-names',
  'rig',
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
  'shoulder-camera',
  'wall-fade',
  'orbit-camera',
  'rail',
  'rail-camera',
  'camera-blend',
  'camera-scene',
  'camera-director',
  'cutscene-camera',
  'cutscene-steps',
  'cutscene-check',
  'effect-schema',
  'effect-settings',
  'effect-scene',
  'effect-check',
  'light-areas',
])
const bakeParts = new Set<string>()
const drawingParts = new Set([
  'backend',
  'backend-webgpu',
  'backend-webgl2',
  'backend-open',
  'surfaces',
  'mesh-surface',
  'splat-surface',
  'look',
  'plain-look',
  'automata-look',
  'shapes',
  'assets',
  'draw',
  'effects',
  'stage',
  'run',
])
test('3D-6 and FIG-8 entry points stay inside their named layers', () => {
  expect([...sceneParts, ...bakeParts, ...drawingParts].toSorted()).toEqual(layers.toSorted())
  for (const file of files(source)) {
    const part = feature(file)
    const scene = file === join(source, 'scene.ts') || sceneParts.has(part)
    const bake = file === join(source, 'bake.ts') || bakeParts.has(part)
    if (scene || bake) expect(read(file)).not.toMatch(/\b(?:document|window|navigator)\b|GPU|WebGL/)
    for (const name of imports(file)) {
      if (name.startsWith('.')) {
        const target = feature(resolve(dirname(file), name))
        expect(
          sceneParts.has(target) || (bake && bakeParts.has(target)) || (!scene && !bake && drawingParts.has(target)),
          file + ' imports ' + name,
        ).toBe(true)
      } else if (name.startsWith('node:')) expect(bakeParts.has(part)).toBe(true)
      else if (scene) expect(['@automataframework/core', 'zod']).toContain(name)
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

test('CAM-3 rail calculations import only their scene layers and core', () => {
  for (const [part, allowed] of [
    ['rail', ['maths']],
    [
      'cutscene-steps',
      [
        'maths',
        'scene-resolve',
        'camera-settings',
        'camera-angles',
        'rail',
        'camera-scene',
        'camera-director',
        'cutscene-camera',
      ],
    ],
    ['cutscene-check', ['scene-schema', 'camera-scene']],
    ['cutscene-camera', ['maths', 'scene-resolve', 'camera', 'camera-settings', 'camera-blend', 'camera-director']],
    ['camera-blend', ['maths', 'camera', 'camera-settings', 'camera-angles']],
    [
      'camera-director',
      [
        'camera',
        'camera-settings',
        'look-input',
        'aim-help',
        'shoulder-camera',
        'orbit-camera',
        'rail-camera',
        'camera-blend',
        'camera-scene',
      ],
    ],
    ['rail-camera', ['maths', 'camera', 'camera-settings', 'camera-angles', 'rail']],
  ] as const) {
    for (const file of files(join(source, 'features', part))) {
      for (const name of imports(file)) {
        if (name.startsWith('.')) expect<string[]>([part, ...allowed]).toContain(feature(resolve(dirname(file), name)))
        else expect(name).toBe('@automataframework/core')
      }
    }
  }
})

test('CAM-2 no workspace package depends on klipp', () => {
  for (const path of new Bun.Glob('**/package.json').scanSync({ cwd: resolve(root, '../..'), onlyFiles: true })) {
    if (path.split('/').some((folder) => ['node_modules', 'dist', '.git'].includes(folder))) continue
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
  'shoulder-camera',
  'wall-fade',
  'orbit-camera',
  'rail',
  'rail-camera',
  'camera-blend',
  'camera-scene',
  'camera-director',
  'cutscene-camera',
  'cutscene-steps',
  'cutscene-check',
  'photo-filters',
  'photo-camera',
])
test('CAM-3 and BFY-16 light areas and camera calculations have no platform trig or shared mutable state', () => {
  const problems: string[] = []
  for (const file of files(source).filter(
    (path) => cameraParts.has(feature(path)) || feature(path) === 'light-areas',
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
        (feature(file) === 'light-areas' && /\b(?:Date|performance|Math\.random)\b/.test(line)) ||
        /^(?:export )?(?:let|var)\b|\bMath\.(?:sin|cos|tan|atan2|acos|asin|exp|pow|hypot)\b/.test(line)
      )
        problems.push(`${relative(source, file)}:${index + 1} ${line}`)
    }
  }
  expect(problems).toEqual([])
})
