import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parts } from '../../packages/shell/tests/parts.ts'
import { budgets, counts, parted } from '../../scripts/check-line-budgets.ts'

/** Plants a file of `lines` lines in `packages/<sub>` under `root` (a new one when not given), and returns the root. */
function plant(lines: number, sub = '2d/src', root = mkdtempSync(join(tmpdir(), 'budget-'))): string {
  mkdirSync(join(root, 'packages', sub), { recursive: true })
  writeFileSync(join(root, 'packages', sub, 'big.ts'), 'x\n'.repeat(lines))
  return root
}
const over = (root: string) =>
  counts(root)
    .filter((row) => row.lines > row.budget)
    .map((row) => row.name)

test('a package at its budget passes and one line more fails', () => {
  // 2d since step 9: core is counted part by part now, as the shell is.
  expect(over(plant(budgets['2d'] ?? 0))).toEqual([])
  expect(over(plant((budgets['2d'] ?? 0) + 1))).toEqual(['2d'])
})

test('stylesheets count toward the same budget as the code', () => {
  const root = plant(120, 'examples-3d/figure/src')
  writeFileSync(join(root, 'packages/examples-3d/figure/src/banner.css'), 'kbd { box-sizing: border-box; }\n')
  expect(over(root)).toEqual(['examples-3d/figure'])
})

test('standalone shell styles count once and cannot exceed their own limit', () => {
  const root = plant(120, 'shell/src/features/hud-bar')
  const sheet = join(root, 'packages/shell/src/features/hud-bar/bar.css')
  writeFileSync(sheet, 'x\n'.repeat(30))
  expect(over(root)).toEqual([])
  expect(counts(root).reduce((sum, row) => sum + row.lines, 0)).toBe(150)
  writeFileSync(sheet, 'x\n'.repeat(31))
  expect(over(root)).toEqual(['shell/hud-bar-styles'])
})

test("core's content part has its own budget apart from the rest of core", () => {
  expect(over(plant(251, 'sample-3d/src/features/view'))).toEqual(['sample-3d/view'])
  expect(over(plant(101, 'core/src/features/audio-3d'))).toEqual(['core/audio-3d'])
  expect(over(plant(81, '3d/src/features/frame-hooks'))).toEqual(['3d/frame-hooks'])
  expect(over(plant(221, 'core/src/features/stage'))).toEqual(['core/stage'])
  expect(over(plant(121, 'shell/src/features/mixdown'))).toEqual(['shell/mixdown'])
  expect(over(plant(61, 'shell/src/features/stage-open'))).toEqual(['shell/stage-open'])
  expect(over(plant(801, 'core/src/features/content'))).toEqual(['core/content'])
  expect(over(plant(601, 'core/src/features/saves'))).toEqual(['core/saves'])
  expect(over(plant(451, 'core/src/features/rules'))).toEqual(['core/rules'])
  expect(over(plant(121, 'extensions/src/features/camera-steps-3d'))).toEqual(['extensions/camera-steps-3d'])
  expect(over(plant(251, 'extensions/src/features/life'))).toEqual(['extensions/life'])
  expect(over(plant(351, 'extensions/src/features/levels'))).toEqual(['extensions/levels'])
  expect(over(plant(81, 'shell/src/features/retry-point'))).toEqual(['shell/retry-point'])
  expect(over(plant(201, 'extensions/src/features/goals'))).toEqual(['extensions/goals'])
  expect(over(plant(101, 'extensions/src/features/ui-item-tile'))).toEqual(['extensions/ui-item-tile'])
  expect(over(plant(81, 'extensions/src/features/ui-wheel-place'))).toEqual(['extensions/ui-wheel-place'])
  expect(over(plant(101, 'extensions/src/features/ui-quick-items'))).toEqual(['extensions/ui-quick-items'])
  expect(over(plant(201, 'extensions/src/features/ui-item-wheel'))).toEqual(['extensions/ui-item-wheel'])
  expect(over(plant(131, 'extensions/src/features/ui-whole-rows'))).toEqual(['extensions/ui-whole-rows'])
  expect(over(plant(121, 'extensions/src/features/ui-skill-card'))).toEqual(['extensions/ui-skill-card'])
  expect(over(plant(251, 'extensions/src/features/ui-skill-tree'))).toEqual(['extensions/ui-skill-tree'])
  expect(over(plant(101, 'extensions/src/features/ui-goal-line'))).toEqual(['extensions/ui-goal-line'])
  expect(over(plant(61, 'extensions/src/features/ui-map-geometry'))).toEqual(['extensions/ui-map-geometry'])
  expect(over(plant(201, 'extensions/src/features/ui-minimap'))).toEqual(['extensions/ui-minimap'])
  expect(over(plant(301, 'extensions/src/features/ui-map-screen'))).toEqual(['extensions/ui-map-screen'])
  expect(over(plant(251, 'extensions/src/features/ui-shop'))).toEqual(['extensions/ui-shop'])
  expect(over(plant(201, 'extensions/src/features/ui-crafting'))).toEqual(['extensions/ui-crafting'])
  expect(over(plant(151, 'extensions/src/features/ui-stats-screen'))).toEqual(['extensions/ui-stats-screen'])
  expect(over(plant(251, 'extensions/src/features/ui-inventory'))).toEqual(['extensions/ui-inventory'])
  expect(over(plant(121, 'extensions/src/features/ui-gear-card'))).toEqual(['extensions/ui-gear-card'])
  expect(over(plant(81, 'extensions/src/features/ui-gear-list'))).toEqual(['extensions/ui-gear-list'])
  expect(over(plant(201, 'extensions/src/features/ui-equipment'))).toEqual(['extensions/ui-equipment'])
  expect(over(plant(41, 'extensions/src/features/ui-items'))).toEqual(['extensions/ui-items'])
  expect(over(plant(41, 'extensions/src/features/ui-tip-room'))).toEqual(['extensions/ui-tip-room'])
  expect(over(plant(51, 'extensions/src/features/ui-tip-words'))).toEqual(['extensions/ui-tip-words'])
  expect(over(plant(101, 'extensions/src/features/ui-journal-goals'))).toEqual(['extensions/ui-journal-goals'])
  expect(over(plant(151, 'extensions/src/features/ui-journal-found'))).toEqual(['extensions/ui-journal-found'])
  expect(over(plant(121, 'extensions/src/features/ui-journal-talk'))).toEqual(['extensions/ui-journal-talk'])
  expect(over(plant(81, 'extensions/src/features/ui-journal-tips'))).toEqual(['extensions/ui-journal-tips'])
  expect(over(plant(81, 'extensions/src/features/ui-difficulty-row'))).toEqual(['extensions/ui-difficulty-row'])
  expect(over(plant(121, 'extensions/src/features/ui-journal'))).toEqual(['extensions/ui-journal'])
  expect(over(plant(121, 'extensions/src/features/ui-skip-hold'))).toEqual(['extensions/ui-skip-hold'])
  expect(over(plant(121, 'extensions/src/features/ui-tip-prompt'))).toEqual(['extensions/ui-tip-prompt'])
  expect(over(plant(301, 'extensions/src/features/items'))).toEqual(['extensions/items'])
  expect(over(plant(151, 'extensions/src/features/skills'))).toEqual(['extensions/skills'])
  expect(over(plant(301, 'extensions/src/features/trade'))).toEqual(['extensions/trade'])
  expect(over(plant(151, 'extensions/src/features/stats'))).toEqual(['extensions/stats'])
  expect(over(plant(151, 'extensions/src/features/paths-schema'))).toEqual(['extensions/paths-schema'])
  expect(over(plant(251, 'extensions/src/features/maps'))).toEqual(['extensions/maps'])
  expect(over(plant(301, 'extensions/src/features/paths'))).toEqual(['extensions/paths'])
  expect(over(plant(401, 'extensions/src/features/brains'))).toEqual(['extensions/brains'])
  expect(over(plant(2601, 'core/src'))).toEqual(['core/rest'])
})

test('the template has its own budget apart from the make-a-game code', () => {
  expect(over(plant(700, 'create-automata/template-3d'))).toEqual([])
  expect(over(plant(701, 'create-automata/template-3d'))).toEqual(['create-automata/template-3d'])
  expect(over(plant(701, 'create-automata/template'))).toEqual(['create-automata/template'])
  expect(over(plant(301, 'create-automata/src'))).toEqual(['create-automata/src'])
})

test('tests are not counted', () => {
  expect(over(plant(10_000, 'core/tests'))).toEqual([])
})

test('the real repo is under every budget', () => {
  expect(over(join(import.meta.dir, '../..'))).toEqual([])
})

test('a shell part at its budget passes and one line more fails, by its name', () => {
  expect(over(plant(550, 'shell/src/features/theme'))).toEqual([])
  expect(over(plant(101, 'shell/src/features/debug-rows'))).toEqual(['shell/debug-rows'])
  expect(over(plant(101, 'shell/src/features/look-drag'))).toEqual(['shell/look-drag'])
  expect(over(plant(81, 'shell/src/features/edge-pointer'))).toEqual(['shell/edge-pointer'])
  expect(over(plant(251, 'shell/src/features/root-input'))).toEqual(['shell/root-input'])
  expect(over(plant(81, 'shell/src/features/loading-art'))).toEqual(['shell/loading-art'])
  expect(over(plant(551, 'shell/src/features/theme'))).toEqual(['shell/look'])
})

test('a full part does not block its neighbour', () => {
  const root = plant(550, 'shell/src/features/theme')
  plant(500, 'shell/src/features/remap', root)
  expect(over(root)).toEqual([])
})

test('every part full at once passes: no one number gates the shell', () => {
  const root = mkdtempSync(join(tmpdir(), 'budget-'))
  for (const part of parts) plant(part.budget, `shell/src/features/${part.features[0]}`, root)
  expect(over(root)).toEqual([])
  expect(budgets.shell).toBeUndefined()
})

test('what is in no part is counted in the last part', () => {
  expect(over(plant(851, 'shell/src/lib'))).toEqual(['shell/start'])
  expect(over(plant(851, 'shell/src/features/brand-new'))).toEqual(['shell/start'])
})

test("the shell's rows add up to the whole", () => {
  const root = plant(10, 'shell/src/features/theme')
  plant(5, 'shell/src/lib', root)
  plant(7, 'shell/src/features/brand-new', root)
  const shellRows = counts(root).filter((row) => row.name.startsWith('shell/'))
  expect(shellRows.reduce((sum, row) => sum + row.lines, 0)).toBe(22)
})

test("the shell has all feature rows, in the table's order", () => {
  expect(
    counts(plant(0))
      .filter((row) => row.name.startsWith('shell'))
      .map((row) => row.name),
  ).toEqual([
    'shell/setting-names',
    'shell/formats',
    'shell/game-formats',
    'shell/base',
    'shell/pause-holders',
    'shell/online-port',
    'shell/online-play',
    'shell/settings',
    'shell/motion-port',
    'shell/seats',
    'shell/player-chip',
    'shell/look',
    'shell/signal-colours',
    'shell/safe-box',
    'shell/edge-pointer',
    'shell/touch-arcs',
    'shell/touch-places',
    'shell/hint-row',
    'shell/touch-drop',
    'shell/page',
    'shell/press-to-start',
    'shell/turn',
    'shell/turn-card',
    'shell/input',
    'shell/rumble',
    'shell/sound',
    'shell/mixdown',
    'shell/shows',
    'shell/hud-show',
    'shell/shown-frame',
    'shell/film-layer',
    'shell/frame-copy',
    'shell/speech',
    'shell/access',
    'shell/feel',
    'shell/level-fade',
    'shell/signpost',
    'shell/touch-aside',
    'shell/scroll-bar',
    'shell/position-dots',
    'shell/modals',
    'shell/progress',
    'shell/notice-room',
    'shell/notices',
    'shell/pieces',
    'shell/loading-art',
    'shell/loading',
    'shell/local-input',
    'shell/room-session',
    'shell/host',
    'shell/startup',
    'shell/hud-count',
    'shell/clear-row',
    'shell/hud-bar',
    'shell/hud-bar-styles',
    'shell/hit-marks',
    'shell/ring-room',
    'shell/ring-wings',
    'shell/ring-fit',
    'shell/ring-layout',
    'shell/sound-badge',
    'shell/heard-sounds',
    'shell/sound-marks',
    'shell/goal-marks',

    'shell/hud-slots',
    'shell/hud-words',
    'shell/notice-lane',
    'shell/hud-values',
    'shell/select-button',
    'shell/hud',
    'shell/live',
    'shell/card-place',
    'shell/live-card',
    'shell/pad-pictures',
    'shell/banner-hints',
    'shell/hint-pages',
    'shell/banner',
    'shell/strip',
    'shell/hint-place',
    'shell/hint-hold',
    'shell/hint-list',
    'shell/hint-markers',
    'shell/hint-look',
    'shell/hint-button',
    'shell/hints',
    'shell/letters',
    'shell/languages',
    'shell/floating-stick',
    'shell/touch',
    'shell/capture',
    'shell/controls',
    'shell/controls-styles',
    'shell/player-controls',
    'shell/save-picture',
    'shell/saves',
    'shell/saves-styles',
    'shell/fold',
    'shell/replay',
    'shell/save-choice',
    'shell/save-buttons',
    'shell/film',
    'shell/row-notes',
    'shell/slider',
    'shell/join',
    'shell/lobby',
    'shell/lobby-styles',
    'shell/focus-moves',
    'shell/credits',
    'shell/resume-count',
    'shell/access-rows',
    'shell/subtitle-room',
    'shell/subtitles',
    'shell/screens',
    'shell/screens-styles',
    'shell/tab-strip',
    'shell/select-stack',
    'shell/select-menu',
    'shell/extension-overlays',
    'shell/dialogue-box',
    'shell/story-overlays',
    'shell/play-overlays',
    'shell/root-input',
    'shell/root',
    'shell/flow',
    'shell/plus-offer',
    'shell/speed',
    'shell/round',
    'shell/preload',
    'shell/look-drag',
    'shell/pointer',
    'shell/play-input',
    'shell/retry-point',
    'shell/episode-run',
    'shell/play',
    'shell/ask-first',
    'shell/screen-focus',
    'shell/navigation-options',
    'shell/room-navigation',
    'shell/navigate',
    'shell/wheel-input',
    'shell/story-port',
    'shell/game-port',
    'shell/debug-frame',
    'shell/debug-rows',
    'shell/debug',
    'shell/uncovered-view',
    'shell/fit',
    'shell/watch',
    'shell/api',
    'shell/downloads',
    'shell/facade',
    'shell/load-files',
    'shell/room-loader',
    'shell/full-gate',
    'shell/first-steps',
    'shell/kit',
    'shell/extension-start',
    'shell/story-start',
    'shell/stage-open',
    'shell/start',
  ])
})

test('extensions keep separate budgets for features, checks and entries', () => {
  expect(over(plant(81, 'core/src/features/manifest'))).toEqual(['core/manifest'])
  expect(over(plant(101, 'core/src/features/extensions'))).toEqual(['core/extensions'])
  const limits = {
    life: 250,
    levels: 350,
    goals: 200,
    items: 300,
    skills: 150,
    trade: 300,
    stats: 150,
    'paths-schema': 150,
    maps: 250,
    paths: 300,
    brains: 400,
    'paths-check': 80,
    'trade-check': 80,
    'skills-check': 60,
    'maps-check': 60,
  }
  for (const [name, limit] of Object.entries(limits)) {
    const folder = 'extensions/src/features/' + name
    expect(over(plant(limit, folder))).toEqual([])
    expect(over(plant(limit + 1, folder))).toEqual(['extensions/' + name])
  }
  expect(over(plant(251, 'extensions/src/entries'))).toEqual(['extensions/rest'])
})

test('world and angles each fail one line above their own budget', () => {
  expect(over(plant(151, 'worlds/src/features/walker-3d'))).toEqual(['worlds/walker-3d'])
  expect(over(plant(151, 'worlds/src/features/paths-3d'))).toEqual(['worlds/paths-3d'])
  expect(over(plant(201, 'physics/src/features/world'))).toEqual(['physics/world'])
  expect(over(plant(81, 'core/src/features/angles'))).toEqual(['core/angles'])
})

test('two-bone fails one line above its own budget', () => {
  expect(over(plant(80, '3d/src/features/effects'))).toEqual([])
  expect(over(plant(81, '3d/src/features/effects'))).toEqual(['3d/effects'])
  expect(over(plant(120, '3d/src/features/two-bone'))).toEqual([])
  expect(over(plant(121, '3d/src/features/two-bone'))).toEqual(['3d/two-bone'])
})

test('mouse and look input have independent budgets', () => {
  expect(over(plant(151, 'core/src/features/mouse-input'))).toEqual(['core/mouse-input'])
  expect(over(plant(121, '3d/src/features/look-input'))).toEqual(['3d/look-input'])
})

test('FIG-8 catches an oversized rig', () => {
  expect(over(plant(201, '3d/src/features/rig'))).toEqual(['3d/rig'])
})

test('camera collision and the spring arm have independent budgets', () => {
  expect(over(plant(100, '3d/src/features/camera-collision'))).toEqual([])
  expect(over(plant(101, '3d/src/features/camera-collision'))).toEqual(['3d/camera-collision'])
  expect(over(plant(120, '3d/src/features/spring-arm'))).toEqual([])
  expect(over(plant(121, '3d/src/features/spring-arm'))).toEqual(['3d/spring-arm'])
  expect(over(plant(200, '3d/src/features/aim-help'))).toEqual([])
  expect(over(plant(201, '3d/src/features/aim-help'))).toEqual(['3d/aim-help'])
  expect(over(plant(150, '3d/src/features/camera-scene'))).toEqual([])
  expect(over(plant(151, '3d/src/features/camera-scene'))).toEqual(['3d/camera-scene'])
  expect(over(plant(80, '3d/src/features/fade-sweep'))).toEqual([])
  expect(over(plant(81, '3d/src/features/fade-sweep'))).toEqual(['3d/fade-sweep'])
  expect(over(plant(300, '3d/src/features/shoulder-camera'))).toEqual([])
  expect(over(plant(301, '3d/src/features/shoulder-camera'))).toEqual(['3d/shoulder-camera'])
  expect(over(plant(120, '3d/src/features/wall-fade'))).toEqual([])
  expect(over(plant(121, '3d/src/features/wall-fade'))).toEqual(['3d/wall-fade'])
  expect(over(plant(250, '3d/src/features/orbit-camera'))).toEqual([])
  expect(over(plant(251, '3d/src/features/orbit-camera'))).toEqual(['3d/orbit-camera'])
  expect(over(plant(120, '3d/src/features/camera-feel'))).toEqual([])
  expect(over(plant(121, '3d/src/features/camera-feel'))).toEqual(['3d/camera-feel'])
})

test('effects schema has its own budget', () => {
  expect(over(plant(251, '3d/src/features/effect-schema'))).toEqual(['3d/effect-schema'])
})
test('each scene effects part has its own budget', () => {
  for (const [name, budget] of [
    ['effect-scene', 150],
    ['effect-check', 150],
    ['light-areas', 120],
    ['retro-light', 100],
  ] as const) {
    expect(over(plant(budget, '3d/src/features/' + name))).toEqual([])
    expect(over(plant(budget + 1, '3d/src/features/' + name))).toEqual(['3d/' + name])
  }
})

test('clips, pose and figures have separate line budgets', () => {
  for (const [part, budget] of [
    ['clips', 200],
    ['pose', 250],
    ['pose-intent', 80],
    ['pose-feet', 200],
    ['pose-reach', 150],
    ['pose-look', 100],
    ['pose-solver', 150],
    ['figure-schema', 120],
    ['figure-read', 200],
    ['figure-check', 200],
    ['figure-live', 200],
    ['figures', 200],
    ['beautify', 200],
    ['bone-rows', 150],
    ['grade', 150],
    ['grade-shaders', 120],
    ['look-settings', 150],
    ['skin-shaders', 100],
    ['light-shaders', 150],
    ['webgpu-skin', 100],
    ['webgpu-pipeline', 100],
    ['backend-native', 60],
    ['draw-list', 120],
    ['frame-pipeline', 150],
    ['fade', 120],
  ] as const) {
    expect(over(plant(budget, '3d/src/features/' + part))).toEqual([])
    expect(over(plant(budget + 1, '3d/src/features/' + part))).toEqual(['3d/' + part])
  }
})

test('each 3D bake part has 200 lines', () => {
  for (const part of ['png', 'bake-visibility', 'bake-sample', 'bake-splats', 'glb-write', 'bake']) {
    expect(over(plant(200, '3d/src/features/' + part))).toEqual([])
    expect(over(plant(201, '3d/src/features/' + part))).toEqual(['3d/' + part])
  }
})

test('RST-1 tools keep 3,064 lines across seven parts and 60 for command packs', () => {
  const root = plant(60, 'tools/src/features/command-packs')
  const rows = counts(root).filter((row) => row.name.startsWith('tools/'))
  const original = rows.filter((row) => row.name !== 'tools/command-packs')
  expect(budgets['tools']).toBeUndefined()
  expect(original.map((row) => row.name)).toEqual([
    'tools/keys',
    'tools/github',
    'tools/pixel-art',
    'tools/check',
    'tools/browser',
    'tools/commands',
    'tools/rest',
  ])
  expect(original.reduce((sum, row) => sum + row.budget, 0)).toBe(3064)
  expect(rows.find((row) => row.name === 'tools/command-packs')).toEqual({
    name: 'tools/command-packs',
    budget: 60,
    lines: 60,
  })
  expect(over(plant(61, 'tools/src/features/command-packs'))).toEqual(['tools/command-packs'])
  for (const { name, budget } of original) {
    const folder = name === 'tools/rest' ? 'tools/src/lib' : name.replace('tools/', 'tools/src/features/')
    expect(over(plant(budget + 1, folder))).toEqual([name])
  }
})

for (const folder of [
  'examples-3d/pose',
  'examples-3d/capsule',
  'examples-3d/seams',
  'examples-3d/figure',
  'examples-3d/modern',
  'examples-3d/troupe',
  'examples-3d/looks',
  'examples-3d/sectors',
  'examples-3d/world',
  'examples-3d/orbit',
  'examples-3d/camera',
  'examples-3d/props',
])
  test(folder + ' counts only source up to 120 lines', () => {
    const root = plant(120, folder + '/src')
    plant(121, folder + '/tests', root)
    plant(121, folder + '/public', root)
    expect(over(root)).toEqual([])
    expect(over(plant(121, folder + '/src', root))).toEqual([folder])
  })

test('sector compiler parts have separate budgets', () => {
  expect(over(plant(251, 'build-3d/src/features/plan-schema'))).toEqual(['build-3d/plan-schema'])
  expect(over(plant(201, 'build-3d/src/features/plan-geometry'))).toEqual(['build-3d/plan-geometry'])
  expect(over(plant(301, 'build-3d/src/features/plan-compile'))).toEqual(['build-3d/plan-compile'])
  expect(over(plant(201, 'build-3d/src/features/plan-check'))).toEqual(['build-3d/plan-check'])
})

test('build-3d/lightmap-unwrap budget', () => {
  expect(over(plant(250, 'build-3d/src/features/lightmap-unwrap'))).toEqual([])
  expect(over(plant(251, 'build-3d/src/features/lightmap-unwrap'))).toEqual(['build-3d/lightmap-unwrap'])
})

test('build-3d/surfaces budget', () => {
  expect(over(plant(300, 'build-3d/src/features/surfaces'))).toEqual([])
  expect(over(plant(301, 'build-3d/src/features/surfaces'))).toEqual(['build-3d/surfaces'])
})

test('build-3d/colliders budget', () => {
  expect(over(plant(200, 'build-3d/src/features/colliders'))).toEqual([])
  expect(over(plant(201, 'build-3d/src/features/colliders'))).toEqual(['build-3d/colliders'])
})

test('build-3d/nav budget', () => {
  expect(over(plant(200, 'build-3d/src/features/nav'))).toEqual([])
  expect(over(plant(201, 'build-3d/src/features/nav'))).toEqual(['build-3d/nav'])
})

test('worlds/built-world budget', () => {
  expect(over(plant(250, 'worlds/src/features/built-world'))).toEqual([])
  expect(over(plant(251, 'worlds/src/features/built-world'))).toEqual(['worlds/built-world'])
})

test('3d/built-scene budget', () => {
  expect(over(plant(250, '3d/src/features/built-scene'))).toEqual([])
  expect(over(plant(251, '3d/src/features/built-scene'))).toEqual(['3d/built-scene'])
})

test('build-3d/light-occlusion budget', () => {
  expect(over(plant(250, 'build-3d/src/features/light-occlusion'))).toEqual([])
  expect(over(plant(251, 'build-3d/src/features/light-occlusion'))).toEqual(['build-3d/light-occlusion'])
})

test('build-3d/light-sky budget', () => {
  expect(over(plant(200, 'build-3d/src/features/light-sky'))).toEqual([])
  expect(over(plant(201, 'build-3d/src/features/light-sky'))).toEqual(['build-3d/light-sky'])
})

test('build-3d/light-trace budget', () => {
  expect(over(plant(300, 'build-3d/src/features/light-trace'))).toEqual([])
  expect(over(plant(301, 'build-3d/src/features/light-trace'))).toEqual(['build-3d/light-trace'])
})

test('build-3d/light-probes budget', () => {
  expect(over(plant(200, 'build-3d/src/features/light-probes'))).toEqual([])
  expect(over(plant(201, 'build-3d/src/features/light-probes'))).toEqual(['build-3d/light-probes'])
})

test('Vintage parts stay within their individual budgets', () => {
  for (const [part, limit] of Object.entries({
    settings: 150,
    'material-shaders': 250,
    geometry: 250,
    'point-lights': 250,
    'sun-shadow': 250,
    atmosphere: 250,
    'scene-shaders': 300,
    'figure-shaders': 200,
    'figure-splats': 250,
    transparency: 150,
    edges: 120,
    'hybrid-screen': 250,
    adapter: 120,
    pipeline: 250,
    look: 150,
    rest: 60,
  })) {
    const folder = 'vintage-3d/src' + (part === 'rest' ? '' : '/features/' + part)
    expect(over(plant(limit, folder))).toEqual([])
    expect(over(plant(limit + 1, folder))).toEqual(['vintage-3d/' + part])
  }
})

test('3d/light-field budget', () => {
  expect(over(plant(200, '3d/src/features/light-field'))).toEqual([])
  expect(over(plant(201, '3d/src/features/light-field'))).toEqual(['3d/light-field'])
})

test('build-3d/splat-scatter budget', () => {
  expect(over(plant(300, 'build-3d/src/features/splat-scatter'))).toEqual([])
  expect(over(plant(301, 'build-3d/src/features/splat-scatter'))).toEqual(['build-3d/splat-scatter'])
})

test('build-3d/build budget', () => {
  expect(over(plant(250, 'build-3d/src/features/build'))).toEqual([])
  expect(over(plant(251, 'build-3d/src/features/build'))).toEqual(['build-3d/build'])
})

test('RST-120 characters-3d counts each authoring part and the three entries separately', () => {
  const characterParts = {
    'motion-intent': 150,
    gait: 250,
    'body-motion': 200,
    hands: 150,
    'face-motion': 150,
    actions: 200,
    'motion-layer': 150,
    speech: 120,
    'live-pair': 250,
    troupe: 300,
    'outfit-schema': 200,
    'appearance-schema': 250,
    palette: 80,
    'body-shape': 250,
    'face-shape': 200,
    'garment-panels': 250,
    'garment-fit': 300,
    'garment-seams': 150,
    secondary: 200,
    flexion: 120,
    'cloth-bind': 150,
    'cloth-draw': 150,
    'garment-drape': 250,
    'cloth-tube': 250,
    'garment-envelope': 200,
    'boot-last': 250,
    'garment-bind': 120,
    'garment-patch': 200,
    'garment-cast': 60,
    'garment-fitting': 60,
    'garment-pattern': 150,
    'garment-tailor': 300,
    'garment-trim': 300,
    'garment-collar': 200,
    footwear: 250,
    'garment-finish': 250,
    'hair-texture': 80,
    scalp: 250,
    'hair-build': 250,
    'skin-paint': 100,
    atlas: 200,
    'body-cover': 150,
    outfit: 150,
    author: 250,
    commands: 250,
    rest: 80,
  }
  const rows = counts(process.cwd()).filter(({ name }) => name.startsWith('characters-3d/'))
  expect(rows.map(({ name }) => name)).toEqual(Object.keys(characterParts).map((part) => 'characters-3d/' + part))
  for (const [part, limit] of Object.entries(characterParts)) {
    const folder = 'characters-3d/src' + (part === 'rest' ? '' : '/features/' + part)
    expect(over(plant(limit, folder))).toEqual([])
    expect(over(plant(limit + 1, folder))).toEqual(['characters-3d/' + part])
  }
})

test('expressions budget', () =>
  expect(over(plant(251, 'build-3d/src/features/expressions'))).toEqual(['build-3d/expressions']))

test('kit-primitives budget', () =>
  expect(over(plant(301, 'build-3d/src/features/kit-primitives'))).toEqual(['build-3d/kit-primitives']))

test('kit-builder budget', () =>
  expect(over(plant(251, 'build-3d/src/features/kit-builder'))).toEqual(['build-3d/kit-builder']))

test('blueprint-schema budget', () =>
  expect(over(plant(251, 'build-3d/src/features/blueprint-schema'))).toEqual(['build-3d/blueprint-schema']))

test('blueprint-compile budget', () =>
  expect(over(plant(301, 'build-3d/src/features/blueprint-compile'))).toEqual(['build-3d/blueprint-compile']))

test('build-3d/asset-read budget', () =>
  expect(over(plant(201, 'build-3d/src/features/asset-read'))).toEqual(['build-3d/asset-read']))

test('build-3d/asset-quadrics budget', () =>
  expect(over(plant(201, 'build-3d/src/features/asset-quadrics'))).toEqual(['build-3d/asset-quadrics']))
test('build-3d/asset-simplify budget', () =>
  expect(over(plant(301, 'build-3d/src/features/asset-simplify'))).toEqual(['build-3d/asset-simplify']))
test('build-3d/asset-impostor budget', () =>
  expect(over(plant(251, 'build-3d/src/features/asset-impostor'))).toEqual(['build-3d/asset-impostor']))
test('build-3d/asset-collision budget', () =>
  expect(over(plant(251, 'build-3d/src/features/asset-collision'))).toEqual(['build-3d/asset-collision']))

test('build-3d/asset-budget budget', () =>
  expect(over(plant(151, 'build-3d/src/features/asset-budget'))).toEqual(['build-3d/asset-budget']))
test('build-3d/asset-source budget', () =>
  expect(over(plant(201, 'build-3d/src/features/asset-source'))).toEqual(['build-3d/asset-source']))

test('RST-120 picture conversion replaces the Vintage palette part', () => {
  expect(over(plant(151, 'build-3d/src/features/picture-palette'))).toEqual(['build-3d/picture-palette'])
  expect(parted['vintage-3d']!.some((part) => part.name === 'palette')).toBe(false)
})
test('build-3d/asset-door budget', () =>
  expect(over(plant(203, 'build-3d/src/features/asset-door'))).toEqual(['build-3d/asset-door']))

test('plan-decals budget', () =>
  expect(over(plant(151, 'build-3d/src/features/plan-decals'))).toEqual(['build-3d/plan-decals']))

test('materials budget', () =>
  expect(over(plant(251, 'build-3d/src/features/materials'))).toEqual(['build-3d/materials']))

test('anatomy-snap budget', () =>
  expect(over(plant(251, 'build-3d/src/features/anatomy-snap'))).toEqual(['build-3d/anatomy-snap']))

test('anatomy-pack budget', () =>
  expect(over(plant(251, 'build-3d/src/features/anatomy-pack'))).toEqual(['build-3d/anatomy-pack']))

test('anatomy-audit budget', () =>
  expect(over(plant(251, 'build-3d/src/features/anatomy-audit'))).toEqual(['build-3d/anatomy-audit']))

test('Modern parts stay within their individual budgets', () => {
  for (const [part, limit] of Object.entries({
    'render-graph': 300,
    'frame-targets': 200,
    'tier-table': 150,
    'dynamic-resolution': 150,
    'gpu-timing': 120,
    'material-settings': 200,
    'pbr-shaders': 300,
    'pbr-shaders-low': 250,
    'pbr-surface': 250,
    'skinned-pbr': 150,
    'skinned-splats': 250,
    lightmaps: 200,
    'irradiance-volumes': 200,
    look: 200,
    'height-fog': 120,
    water: 300,
    'water-low': 150,
    exposure: 150,
    'tone-map': 150,
    bloom: 200,
    'motion-vectors': 150,
    'temporal-aa': 250,
    fxaa: 100,
    'ambient-occlusion': 250,
    'image-light': 250,
    'sun-sky': 200,
    'shadow-cascades': 300,
    'shadow-filter': 150,
    'light-clusters': 300,
    'forward-lights': 150,
    rest: 60,
  })) {
    const folder = 'modern-3d/src' + (part === 'rest' ? '' : '/features/' + part)
    expect(over(plant(limit, folder))).toEqual([])
    expect(over(plant(limit + 1, folder))).toEqual(['modern-3d/' + part])
  }
})

test('build-3d lightmaps and measure have separate limits', () => {
  for (const [name, budget] of Object.entries({ lightmaps: 250, measure: 200 })) {
    const folder = 'build-3d/src/features/' + name
    expect(over(plant(budget, folder))).toEqual([])
    expect(over(plant(budget + 1, folder))).toEqual(['build-3d/' + name])
  }
})

test('RST-120 the live figure and seams example fit their own source budgets', () => {
  const rows = counts(join(import.meta.dirname, '../..'))
  for (const [name, budget] of [
    ['3d/figure-live', 200],
    ['3d/gltf-meshes', 250],
    ['3d/gltf-splats', 150],
    ['3d/glb-write', 200],
    ['3d/bake-splats', 200],
    ['3d/backend', 150],
    ['3d/draw', 200],
    ['3d/figures', 200],
    ['examples-3d/seams', 120],
    ['3d/rest', 100],
  ] as const) {
    const row = rows.find((entry) => entry.name === name)!
    expect(row.budget).toBe(budget)
    expect(row.lines).toBeGreaterThan(0)
    expect(row.lines).toBeLessThanOrEqual(budget)
  }
})

test('pixel processing, the rest of art and the marked-picture checks have separate limits', () => {
  expect(over(plant(1800, 'art/src/pixels'))).toEqual([])
  expect(over(plant(1801, 'art/src/pixels'))).toEqual(['art/pixels'])
  expect(over(plant(701, 'art/src/lib'))).toEqual(['art/rest'])
  expect(over(plant(41, 'build-3d/src/features/pixel-art'))).toEqual(['build-3d/pixel-art'])
})
