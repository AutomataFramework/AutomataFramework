// The owner's rule (2026-12-02 13:06 UTC): "for things that have both 2D and 3D like shape, we shouldn't use things like
// "shape" because how will the user know if it's 2D or 3D". A name for something that has, or will have, a 2D and a 3D
// form ends in `2D` or `3D`, as Godot names `Sprite2D` and `Node3D`: `shape2D`, `drawSprite2D`, `position2D`. A name
// with no dimension (`screenSize`, `frameStats`) stays bare. This reads what each package gives a game and fails,
// naming the export, when a name could be either.
import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { parseSync } from 'rolldown/utils'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const packages = join(import.meta.dir, '..', 'packages')
const globals = typescriptGlobals()

function typescriptGlobals() {
  // Ask Node for the project's libraries because TypeScript's sync API needs pipes Bun lacks on Linux.
  const files = execFileSync('node', ['node_modules/typescript/bin/tsc', '--listFilesOnly', '-p', 'tsconfig.json'], {
    encoding: 'utf8',
  })
  const names = new Set<string>()
  for (const file of files.split(/\r?\n/)) {
    if (!/[\\/]lib\.es[\w.]*\.d\.ts$/.test(file)) continue
    const { program, errors } = parseSync(file, readFileSync(file, 'utf8'))
    if (errors.length) throw Error(file + ': ' + errors[0]!.message)
    for (const node of program.body) {
      if (node.type === 'VariableDeclaration') {
        for (const { id } of node.declarations) if (id.type === 'Identifier') names.add(id.name)
      } else if ('id' in node && node.id?.type === 'Identifier') names.add(node.id.name)
    }
  }
  return names
}

/** Names that are the same in 2D and 3D, with why. Everything else carries the suffix. */
const dimensionFree: Record<string, string> = {
  BodyType: 'One set of body types for both physics engines.',
  PhysicsSource: 'The simulation or host shared by both physics engines.',
  LedgerLine: 'A spending record in the art ledger.',
  Matrix4: 'The number specifies the matrix size.',
  // Both 2D and 3D implement the same renderer strategy.
  Stage: 'Renderer-independent stage',
  createStats: 'shared frame counter',
  fitScale: 'scale of the canvas in a page box',
  insideView: 'page box clipped to the shared view',
  viewOf: 'shared canvas fit rule',
  OpenStage: 'Renderer-independent stage factory',
  screenSize: "the game's size in screen pixels, which are flat in a 3D game too",
  frameStats: 'how fast frames go, whatever is drawn in them',
  FrameStats: 'the type frameStats gives back',
}

/** Words for things with a 2D and a 3D form. A name holding one of them, outside a dimension's package, says which. */
const bothForms = new Set([
  'area',
  'body',
  'camera',
  'capsule',
  'circle',
  'collider',
  'label',
  'light',
  'line',
  'mesh',
  'physics',
  'pose',
  'position',
  'rect',
  'region',
  'rotation',
  'shape',
  'sprite',
  'stage',
  'text',
  'velocity',
])

/** Every name a package's `src/index.ts` exports, values and types. */
export function exportsOf(source: string, filePath?: string): string[] {
  const names = new Set<string>()
  const entry = filePath && resolve(filePath)
  const seen = new Set<string>()
  const scanner = new Bun.Transpiler({ loader: 'ts' })

  function collect(text: string, path?: string) {
    if (path) seen.add(path)
    for (const name of scanner.scan(text).exports) {
      if (name !== 'default' || path === entry) names.add(name)
    }
    for (const [, name] of text.matchAll(/\bexport\s+(?:type|interface)\s+(\w+)/g)) {
      if (name) names.add(name)
    }
    for (const [, block, list] of text.matchAll(/\bexport\s+(type\s*)?\{([^}]*)\}/g)) {
      for (const part of list?.split(',') ?? []) {
        if (!block && !/^\s*type\s+/.test(part)) continue
        const name = part.trim().split(/\s+/).pop()
        if (name) names.add(name)
      }
    }
    if (!path) return
    for (const [, relative] of text.matchAll(/\bexport\s+(?:type\s+)?\*\s*from\s*['"](\.\.?\/[^'"]+)['"]/g)) {
      if (!relative) continue
      const target = Bun.resolveSync(relative, dirname(path))
      if (!seen.has(target)) collect(readFileSync(target, 'utf8'), target)
    }
  }

  collect(source, entry)
  return [...names].toSorted()
}

const words = (name: string): string[] =>
  name
    .replace(/[23]D$/, '')
    .split(/(?=[A-Z])|_/)
    .map((word) => word.toLowerCase())

/** What is wrong with a package's names, as plain sentences. `dimension` is '2D' or '3D' for those packages. */
export function nameProblems(folder: string, names: string[]): string[] {
  const dimension = folder === '2d' ? '2D' : folder === '3d' ? '3D' : null
  return names.flatMap((name) => {
    if (globals.has(name)) return [`@automataframework/${folder} shadows the TypeScript global "${name}".`]
    if (Object.hasOwn(dimensionFree, name)) return []
    if (dimension !== null) {
      if (name.endsWith(dimension)) return []
      return [
        `@automataframework/${folder} gives "${name}", which does not say it is ${dimension}: call it ${name}${dimension}.`,
      ]
    }
    if (/[23]D$/.test(name)) return []
    const both = words(name).find((word) => bothForms.has(word))
    return both === undefined
      ? []
      : [`@automataframework/${folder} gives "${name}", and a ${both} can be 2D or 3D: end its name in 2D or 3D.`]
  })
}

test('every name a package gives a game says 2D or 3D when it could be either', () => {
  const entries = [
    'index.ts',
    '2d.ts',
    'scene.ts',
    'bake.ts',
    'kinds.ts',
    'play.ts',
    'vintage.ts',
    'modern.ts',
    'render.ts',
  ]
  const problems = readdirSync(packages).flatMap((folder) => {
    return entries.flatMap((entry) => {
      const index = join(packages, folder, 'src', entry)
      if (!existsSync(index)) return []
      const names = exportsOf(readFileSync(index, 'utf8'), index)
      if (folder === '3d' && entry === 'scene.ts') {
        // Sector footprints remain planar even when the scene has height.
        const planar = names.filter((name) => name.endsWith('2D'))
        expect(planar).toEqual([
          'Point2D',
          'Polygon2D',
          'crossProduct2D',
          'crosses2D',
          'insideLoop2D',
          'intersects2D',
          'loopEdges2D',
          'loopsMeet2D',
          'onSegment2D',
          'signedArea2D',
        ])
        return nameProblems(
          folder,
          names.filter((name) => !planar.includes(name)),
        )
      }
      return nameProblems(folder, names)
    })
  })
  expect(problems).toEqual([])
})

test('the check refuses bare names and lets explicit and dimension-free ones through', () => {
  expect(nameProblems('2d', ['shape', 'drawSprite', 'shape2D', 'drawSprite2D', 'screenSize'])).toEqual([
    '@automataframework/2d gives "shape", which does not say it is 2D: call it shape2D.',
    '@automataframework/2d gives "drawSprite", which does not say it is 2D: call it drawSprite2D.',
  ])
  expect(nameProblems('3d', ['shape', 'mesh3D'])).toEqual([
    '@automataframework/3d gives "shape", which does not say it is 3D: call it shape3D.',
  ])
  expect(
    nameProblems('core', ['Stage', 'OpenStage', 'position', 'position2D', 'drawFrame', 'cameraShake', 'otherStage']),
  ).toEqual([
    '@automataframework/core gives "position", and a position can be 2D or 3D: end its name in 2D or 3D.',
    '@automataframework/core gives "cameraShake", and a camera can be 2D or 3D: end its name in 2D or 3D.',
    '@automataframework/core gives "otherStage", and a stage can be 2D or 3D: end its name in 2D or 3D.',
  ])
  expect(exportsOf("export { a, b as c } from './x.ts'\nexport type { D, E as F } from './y.ts'\n")).toEqual([
    'D',
    'F',
    'a',
    'c',
  ])
})

test('physics names say which dimension', () => {
  expect(nameProblems('physics', ['addBody', 'startPhysics', 'addBody3D'])).toEqual([
    '@automataframework/physics gives "addBody", and a body can be 2D or 3D: end its name in 2D or 3D.',
    '@automataframework/physics gives "startPhysics", and a physics can be 2D or 3D: end its name in 2D or 3D.',
  ])
})
test('camera shots and controls name their dimension', () => {
  expect(nameProblems('3d', ['shoulderShot', 'controls'])).toHaveLength(2)
  expect(nameProblems('3d', ['shoulderShot3D', 'controls3D'])).toEqual([])
})

test('effects name their dimension', () => {
  expect(nameProblems('3d', ['lamp', 'lightArea', 'effects'])).toHaveLength(3)
  expect(nameProblems('3d', ['lamp3D', 'lightArea3D', 'effects3D'])).toEqual([])
})
test('relative star exports expose bare values and types through cycles', () => {
  const directory = mkdtempSync(join(tmpdir(), 'dimension-names-'))
  try {
    const index = join(directory, 'index.ts')
    const source = "export * from './part.ts'"
    writeFileSync(index, source)
    writeFileSync(
      join(directory, 'part.ts'),
      `
      export * from './index.ts'
      export const shape = 1
      export interface Mesh {}
      export type * from './types.ts'
      export { type Area as Pose } from './types.ts'
    `,
    )
    writeFileSync(
      join(directory, 'types.ts'),
      'export type Position = number\ntype Local = number\nexport type { Local as Area }',
    )
    const names = exportsOf(source, index)
    expect(names).toEqual(['Area', 'Mesh', 'Pose', 'Position', 'shape'])
    expect(nameProblems('3d', names)).toHaveLength(5)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

const entryNames3D = (entry: string) => {
  const path = join(packages, '3d', 'src', entry)
  return exportsOf(readFileSync(path, 'utf8'), path)
}

test('a public alias cannot hide a TypeScript global', () => {
  expect(nameProblems('core', exportsOf('export type { Selection as Pick }'))).toEqual([
    '@automataframework/core shadows the TypeScript global "Pick".',
  ])
})

test('3D entries expose public values and types to the naming check', () => {
  expect(entryNames3D('vintage.ts')).toEqual(expect.arrayContaining(['vintageLook3D', 'VintageSettings3D']))
  expect(entryNames3D('modern.ts')).toEqual(expect.arrayContaining(['modernLook3D', 'ModernLookOptions3D']))
  const drawing = entryNames3D('index.ts')
  expect(drawing).toEqual(
    expect.arrayContaining(['module3D', 'render3D', 'Render3D', 'drawScene3D', 'LookDefinition3D']),
  )
  const scene = entryNames3D('scene.ts')
  expect(scene).toEqual(
    expect.arrayContaining([
      'compose3D',
      'Matrix4',
      'project3D',
      'Shot3D',
      'scene3D',
      'Scene3D',
      'resolveScene3D',
      'ResolvedScene3D',
      'writeScene3D',
      'cameras3D',
      'CameraSettings3D',
      'forward3D',
      'createShoulderCamera3D',
      'ShoulderCamera3D',
      'sceneLighting3D',
      'SceneLighting3D',
      'effectCheck3D',
    ]),
  )
})
