// Fails when a package's source (without tests), or one part of a package, is over its line budget, and prints every
// count so the slice report can show the trend. The whole-package budgets are the slice 1a plan's table; the shell is
// counted part by part (including seats, player-chip and join) from `packages/shell/tests/parts.ts` (spec 2026-12-02-shell-parts-design.md).
// Run: `bun scripts/check-line-budgets.ts [root]`.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { type Part, parts } from '../packages/shell/tests/parts.ts'

/** Folder (under `packages/`) to its line budget, for a package counted whole. The shell is not here. */
export const budgets: Record<string, number> = {
  '2d': 1200,
  'base-3d': 60,
  rooms: 800,
  art: 700,
  'create-automata/src': 300,
  'create-automata/template': 700,
  'create-automata/template-3d': 700,
}

const extensionParts: Part[] = [
  { name: 'ui-stats-screen', budget: 150, features: ['ui-stats-screen'] },
  { name: 'ui-crafting', budget: 200, features: ['ui-crafting'] },
  { name: 'ui-shop', budget: 250, features: ['ui-shop'] },
  { name: 'ui-map-screen', budget: 300, features: ['ui-map-screen'] },
  { name: 'ui-map-geometry', budget: 60, features: ['ui-map-geometry'] },
  { name: 'ui-minimap', budget: 200, features: ['ui-minimap'] },
  { name: 'ui-goal-line', budget: 100, features: ['ui-goal-line'] },
  { name: 'ui-skill-card', budget: 120, features: ['ui-skill-card'] },
  { name: 'ui-skill-tree', budget: 250, features: ['ui-skill-tree'] },
  { name: 'ui-whole-rows', budget: 130, features: ['ui-whole-rows'] },
  { name: 'ui-item-tile', budget: 100, features: ['ui-item-tile'] },
  { name: 'ui-wheel-place', budget: 80, features: ['ui-wheel-place'] },
  { name: 'ui-quick-items', budget: 100, features: ['ui-quick-items'] },
  { name: 'ui-item-wheel', budget: 200, features: ['ui-item-wheel'] },
  { name: 'ui-inventory', budget: 250, features: ['ui-inventory'] },
  { name: 'ui-gear-card', budget: 120, features: ['ui-gear-card'] },
  { name: 'ui-gear-list', budget: 80, features: ['ui-gear-list'] },
  { name: 'ui-equipment', budget: 200, features: ['ui-equipment'] },
  { name: 'ui-items', budget: 40, features: ['ui-items'] },
  { name: 'ui-tip-room', budget: 40, features: ['ui-tip-room'] },
  { name: 'ui-tip-words', budget: 50, features: ['ui-tip-words'] },
  { name: 'ui-journal-goals', budget: 100, features: ['ui-journal-goals'] },
  { name: 'ui-journal-found', budget: 150, features: ['ui-journal-found'] },
  { name: 'ui-journal-talk', budget: 120, features: ['ui-journal-talk'] },
  { name: 'ui-journal-tips', budget: 80, features: ['ui-journal-tips'] },
  { name: 'ui-difficulty-row', budget: 80, features: ['ui-difficulty-row'] },
  { name: 'ui-journal', budget: 120, features: ['ui-journal'] },
  { name: 'ui-skip-hold', budget: 120, features: ['ui-skip-hold'] },
  { name: 'ui-tip-prompt', budget: 120, features: ['ui-tip-prompt'] },

  { name: 'story-check', budget: 40, features: ['story-check'] },
  { name: 'journal-check', budget: 80, features: ['journal-check'] },
  { name: 'tips-check', budget: 80, features: ['tips-check'] },
  { name: 'difficulty', budget: 100, features: ['difficulty'] },
  { name: 'tips', budget: 100, features: ['tips'] },
  { name: 'journal', budget: 120, features: ['journal'] },
  { name: 'camera-steps-3d', budget: 120, features: ['camera-steps-3d'] },
  { name: 'sequences', budget: 300, features: ['sequences'] },
  { name: 'sequences-check', budget: 200, features: ['sequences-check'] },
  { name: 'talk', budget: 300, features: ['talk'] },
  { name: 'talk-check', budget: 80, features: ['talk-check'] },
  { name: 'life', budget: 250, features: ['life'] },
  { name: 'levels', budget: 350, features: ['levels'] },
  { name: 'goals', budget: 200, features: ['goals'] },
  { name: 'items', budget: 300, features: ['items'] },
  { name: 'skills', budget: 150, features: ['skills'] },
  { name: 'trade', budget: 300, features: ['trade'] },
  { name: 'stats', budget: 150, features: ['stats'] },
  { name: 'paths-schema', budget: 150, features: ['paths-schema'] },
  { name: 'maps', budget: 250, features: ['maps'] },
  { name: 'paths', budget: 300, features: ['paths'] },
  { name: 'brains', budget: 400, features: ['brains'] },
  { name: 'paths-check', budget: 80, features: ['paths-check'] },
  { name: 'trade-check', budget: 80, features: ['trade-check'] },
  { name: 'skills-check', budget: 60, features: ['skills-check'] },
  { name: 'maps-check', budget: 60, features: ['maps-check'] },
  { name: 'rest', budget: 250, features: [] },
]

/**
 * Core's parts. Split for step 9 (owner, 2026-12-09 14:23 UTC: "Everywhere, if it goes over budget split it, do not ask
 * me"): game kinds, plain-word mistakes, live changes and episodes took core to 3562 of 3500, so content files are a
 * part of their own. The last part, `rest`, holds every other feature and keeps core's old budget less 500.
 */
const coreParts: Part[] = [
  { name: 'angles', budget: 80, features: ['angles'] },
  { name: 'stage', budget: 220, features: ['stage'] },
  { name: 'manifest', budget: 80, features: ['manifest'] },
  { name: 'extensions', budget: 100, features: ['extensions'] },
  { name: 'content', budget: 800, features: ['content'] },
  // Split for step 10 (the same rule): the save before the newest and why a save cannot be read took `rest` to 3010 of
  // 3000, so the saves are a part of their own and `rest` keeps the rest less 400.
  { name: 'saves', budget: 600, features: ['saves'] },
  { name: 'audio-3d', budget: 100, features: ['audio-3d'] },
  { name: 'audio', budget: 550, features: ['audio'] },
  // Step 10a's game helpers, a part of their own from the start (the same rule): pure, and imported by the rest.
  { name: 'helpers', budget: 450, features: ['maths', 'timers', 'state-machine', 'hints', 'reach'] },
  { name: 'rule-parameters', budget: 150, features: ['rule-parameters'] },
  { name: 'rules', budget: 450, features: ['rules'] },
  { name: 'commands', budget: 80, features: ['commands'] },
  { name: 'mouse-input', budget: 150, features: ['mouse-input'] },
  { name: 'input', budget: 750, features: ['input'] },
  { name: 'world', budget: 250, features: ['world'] },
  { name: 'rollback', budget: 450, features: ['rollback'] },
  { name: 'rest', budget: 2100, features: [] },
]

/** Folder (under `packages/`) to its parts, for a package counted part by part. */
export const parted: Record<string, Part[]> = {
  tools: [
    { name: 'keys', budget: 36, features: ['keys'] },
    { name: 'github', budget: 78, features: ['github'] },
    { name: 'check', budget: 1732, features: ['check'] },
    { name: 'browser', budget: 130, features: ['browser'] },
    { name: 'commands', budget: 904, features: ['commands'] },
    { name: 'command-packs', budget: 60, features: ['command-packs'] },
    { name: 'rest', budget: 120, features: [] },
  ],
  'characters-3d': [
    { name: 'motion-intent', budget: 150, features: ['motion-intent'] },
    { name: 'gait', budget: 250, features: ['gait'] },
    { name: 'body-motion', budget: 200, features: ['body-motion'] },
    { name: 'hands', budget: 150, features: ['hands'] },
    { name: 'face-motion', budget: 150, features: ['face-motion'] },
    { name: 'actions', budget: 200, features: ['actions'] },
    { name: 'motion-layer', budget: 150, features: ['motion-layer'] },
    { name: 'appearance-schema', budget: 250, features: ['appearance-schema'] },
    { name: 'palette', budget: 80, features: ['palette'] },
    { name: 'body-shape', budget: 250, features: ['body-shape'] },
    { name: 'face-shape', budget: 200, features: ['face-shape'] },
    { name: 'garment-fit', budget: 300, features: ['garment-fit'] },
    { name: 'cloth-bind', budget: 150, features: ['cloth-bind'] },
    { name: 'garment-pattern', budget: 150, features: ['garment-pattern'] },
    { name: 'hair-build', budget: 250, features: ['hair-build'] },
    { name: 'atlas', budget: 200, features: ['atlas'] },
    { name: 'author', budget: 250, features: ['author'] },
    { name: 'commands', budget: 250, features: ['commands'] },
    { name: 'rest', budget: 80, features: [] },
  ],
  'vintage-3d': [
    { name: 'settings', budget: 150, features: ['settings'] },
    { name: 'material-shaders', budget: 250, features: ['material-shaders'] },
    { name: 'geometry', budget: 250, features: ['geometry'] },
    { name: 'point-lights', budget: 250, features: ['point-lights'] },
    { name: 'sun-shadow', budget: 250, features: ['sun-shadow'] },
    { name: 'atmosphere', budget: 250, features: ['atmosphere'] },
    { name: 'scene-shaders', budget: 300, features: ['scene-shaders'] },
    { name: 'figure-shaders', budget: 200, features: ['figure-shaders'] },
    { name: 'figure-splats', budget: 250, features: ['figure-splats'] },
    { name: 'transparency', budget: 150, features: ['transparency'] },
    { name: 'edges', budget: 120, features: ['edges'] },
    { name: 'palette', budget: 150, features: ['palette'] },
    { name: 'hybrid-screen', budget: 250, features: ['hybrid-screen'] },
    { name: 'pipeline', budget: 250, features: ['pipeline'] },
    { name: 'look', budget: 150, features: ['look'] },
    { name: 'rest', budget: 60, features: [] },
  ],
  'build-3d': [
    { name: 'jpeg', budget: 300, features: ['jpeg'] },
    { name: 'deflate', budget: 150, features: ['deflate'] },
    { name: 'pictures', budget: 250, features: ['pictures'] },
    { name: 'platform-decode', budget: 200, features: ['platform-decode'] },
    { name: 'inspect-metrics', budget: 200, features: ['inspect-metrics'] },
    { name: 'inspect', budget: 300, features: ['inspect'] },
    { name: 'wav', budget: 200, features: ['wav'] },
    { name: 'expressions', budget: 250, features: ['expressions'] },
    { name: 'plan-schema', budget: 250, features: ['plan-schema'] },
    { name: 'plan-geometry', budget: 200, features: ['plan-geometry'] },
    { name: 'plan-compile', budget: 300, features: ['plan-compile'] },
    { name: 'plan-check', budget: 200, features: ['plan-check'] },
    { name: 'lightmap-unwrap', budget: 250, features: ['lightmap-unwrap'] },
    { name: 'surfaces', budget: 300, features: ['surfaces'] },
    { name: 'plan-decals', budget: 150, features: ['plan-decals'] },
    { name: 'colliders', budget: 200, features: ['colliders'] },
    { name: 'nav', budget: 200, features: ['nav'] },
    { name: 'materials', budget: 250, features: ['materials'] },
    { name: 'kit-primitives', budget: 300, features: ['kit-primitives'] },
    { name: 'kit-builder', budget: 250, features: ['kit-builder'] },
    { name: 'blueprint-schema', budget: 250, features: ['blueprint-schema'] },
    { name: 'blueprint-compile', budget: 300, features: ['blueprint-compile'] },
    { name: 'anatomy-snap', budget: 250, features: ['anatomy-snap'] },
    { name: 'anatomy-pack', budget: 250, features: ['anatomy-pack'] },
    { name: 'anatomy-audit', budget: 250, features: ['anatomy-audit'] },
    { name: 'light-occlusion', budget: 250, features: ['light-occlusion'] },
    { name: 'light-sky', budget: 200, features: ['light-sky'] },
    { name: 'light-trace', budget: 300, features: ['light-trace'] },
    { name: 'light-probes', budget: 200, features: ['light-probes'] },
    { name: 'asset-read', budget: 200, features: ['asset-read'] },
    { name: 'asset-quadrics', budget: 200, features: ['asset-quadrics'] },
    { name: 'asset-simplify', budget: 300, features: ['asset-simplify'] },
    { name: 'asset-impostor', budget: 250, features: ['asset-impostor'] },
    { name: 'asset-collision', budget: 250, features: ['asset-collision'] },
    { name: 'asset-brief', budget: 250, features: ['asset-brief'] },
    { name: 'asset-budget', budget: 150, features: ['asset-budget'] },
    { name: 'picture-classes', budget: 250, features: ['picture-classes'] },
    { name: 'picture-tiling', budget: 120, features: ['picture-tiling'] },
    { name: 'picture-vintage', budget: 150, features: ['picture-vintage'] },
    { name: 'loudness', budget: 200, features: ['loudness'] },
    { name: 'sound-shape', budget: 300, features: ['sound-shape'] },
    { name: 'sound-classes', budget: 200, features: ['sound-classes'] },
    { name: 'asset-source', budget: 200, features: ['asset-source'] },
    { name: 'asset-door', budget: 200, features: ['asset-door'] },
    { name: 'splat-scatter', budget: 300, features: ['splat-scatter'] },
    { name: 'build', budget: 250, features: ['build'] },
    { name: 'commands', budget: 300, features: ['commands'] },
    { name: 'rest', budget: 80, features: [] },
  ],
  'sample-3d': [
    { name: 'settings', budget: 120, features: ['settings'] },
    { name: 'world', budget: 200, features: ['world'] },
    { name: 'player', budget: 200, features: ['player'] },
    { name: 'lanterns', budget: 150, features: ['lanterns'] },
    { name: 'watchman', budget: 150, features: ['watchman'] },
    { name: 'cameras', budget: 120, features: ['cameras'] },
    { name: 'lighting', budget: 150, features: ['lighting'] },
    { name: 'story', budget: 120, features: ['story'] },
    { name: 'view', budget: 250, features: ['view'] },
    { name: 'rest', budget: 120, features: [] },
  ],
  worlds: [
    { name: 'map-plane', budget: 60, features: ['map-plane'] },
    { name: 'paths-3d', budget: 150, features: ['paths-3d'] },
    { name: 'walker-3d', budget: 150, features: ['walker-3d'] },
    { name: 'maps-3d', budget: 120, features: ['maps-3d'] },
    { name: 'solid-parts', budget: 250, features: ['solid-parts'] },
    { name: 'environment-schema', budget: 200, features: ['environment-schema'] },
    { name: 'environment-compile', budget: 300, features: ['environment-compile'] },
    { name: 'environment-check', budget: 120, features: ['environment-check'] },
    { name: 'world-questions', budget: 100, features: ['world-questions'] },
    { name: 'brains-3d', budget: 150, features: ['brains-3d'] },
    { name: 'area-schema', budget: 120, features: ['area-schema'] },
    { name: 'portals', budget: 60, features: ['portals'] },
    { name: 'world-play', budget: 300, features: ['world-play'] },
    { name: 'landing-feel', budget: 150, features: ['landing-feel'] },
    { name: 'built-world', budget: 250, features: ['built-world'] },
    { name: 'rest', budget: 80, features: [] },
  ],
  physics: [
    { name: 'units', budget: 60, features: ['units'] },
    { name: 'layers', budget: 60, features: ['layers'] },
    { name: 'shapes', budget: 150, features: ['shapes'] },
    { name: 'settings', budget: 80, features: ['settings'] },
    { name: 'movement-settings', budget: 120, features: ['movement-settings'] },
    { name: 'snapshot', budget: 60, features: ['snapshot'] },
    { name: 'engine', budget: 60, features: ['engine'] },
    { name: 'world', budget: 200, features: ['world'] },
    { name: 'bodies', budget: 250, features: ['bodies'] },
    { name: 'touches', budget: 120, features: ['touches'] },
    { name: 'part', budget: 100, features: ['part'] },
    { name: 'queries', budget: 200, features: ['queries'] },
    { name: 'scene-bodies', budget: 150, features: ['scene-bodies'] },
    { name: 'floating-capsule', budget: 250, features: ['floating-capsule'] },
    { name: 'movement', budget: 300, features: ['movement'] },
    { name: 'rest', budget: 60, features: [] },
  ],
  '3d': [
    { name: 'maths', budget: 250, features: ['maths'] },
    { name: 'two-bone', budget: 120, features: ['two-bone'] },
    { name: 'scene-schema', budget: 200, features: ['scene-schema'] },
    { name: 'scene-resolve', budget: 250, features: ['scene-resolve'] },
    { name: 'glb', budget: 250, features: ['glb'] },
    { name: 'light-field', budget: 200, features: ['light-field'] },
    { name: 'built-scene', budget: 250, features: ['built-scene'] },
    { name: 'gltf-meshes', budget: 250, features: ['gltf-meshes'] },
    { name: 'gltf-splats', budget: 150, features: ['gltf-splats'] },
    { name: 'gltf-skins', budget: 200, features: ['gltf-skins'] },
    { name: 'gltf-clips', budget: 150, features: ['gltf-clips'] },
    { name: 'scene-check', budget: 150, features: ['scene-check'] },
    { name: 'bone-names', budget: 120, features: ['bone-names'] },
    { name: 'rig', budget: 200, features: ['rig'] },
    { name: 'clips', budget: 200, features: ['clips'] },
    { name: 'pose', budget: 250, features: ['pose'] },
    { name: 'pose-intent', budget: 80, features: ['pose-intent'] },
    { name: 'pose-feet', budget: 200, features: ['pose-feet'] },
    { name: 'pose-reach', budget: 150, features: ['pose-reach'] },
    { name: 'pose-look', budget: 100, features: ['pose-look'] },
    { name: 'pose-solver', budget: 150, features: ['pose-solver'] },
    { name: 'figure-schema', budget: 120, features: ['figure-schema'] },
    { name: 'figure-read', budget: 200, features: ['figure-read'] },
    { name: 'figure-check', budget: 200, features: ['figure-check'] },
    { name: 'camera', budget: 200, features: ['camera'] },
    { name: 'grid', budget: 60, features: ['grid'] },
    { name: 'camera-settings', budget: 250, features: ['camera-settings'] },
    { name: 'controls', budget: 60, features: ['controls'] },
    { name: 'camera-angles', budget: 80, features: ['camera-angles'] },
    { name: 'look-input', budget: 120, features: ['look-input'] },
    { name: 'camera-collision', budget: 100, features: ['camera-collision'] },
    { name: 'spring-arm', budget: 120, features: ['spring-arm'] },
    { name: 'aim-help', budget: 200, features: ['aim-help'] },
    { name: 'camera-feel', budget: 120, features: ['camera-feel'] },
    { name: 'wall-fade', budget: 120, features: ['wall-fade'] },
    { name: 'fade-sweep', budget: 80, features: ['fade-sweep'] },
    { name: 'shoulder-camera', budget: 300, features: ['shoulder-camera'] },
    { name: 'orbit-camera', budget: 250, features: ['orbit-camera'] },
    { name: 'camera-scene', budget: 150, features: ['camera-scene'] },
    { name: 'effect-schema', budget: 250, features: ['effect-schema'] },
    { name: 'effect-settings', budget: 120, features: ['effect-settings'] },
    { name: 'effect-scene', budget: 150, features: ['effect-scene'] },
    { name: 'effect-check', budget: 150, features: ['effect-check'] },
    { name: 'light-areas', budget: 120, features: ['light-areas'] },
    { name: 'retro-light', budget: 100, features: ['retro-light'] },
    { name: 'png', budget: 200, features: ['png'] },
    { name: 'bake-sample', budget: 200, features: ['bake-sample'] },
    { name: 'bake-splats', budget: 200, features: ['bake-splats'] },
    { name: 'glb-write', budget: 200, features: ['glb-write'] },
    { name: 'bake', budget: 200, features: ['bake'] },
    { name: 'backend', budget: 150, features: ['backend'] },
    { name: 'webgpu-skin', budget: 100, features: ['webgpu-skin'] },
    { name: 'webgpu-pipeline', budget: 100, features: ['webgpu-pipeline'] },
    { name: 'backend-webgpu', budget: 300, features: ['backend-webgpu'] },
    { name: 'backend-webgl2', budget: 300, features: ['backend-webgl2'] },
    { name: 'backend-native', budget: 60, features: ['backend-native'] },
    { name: 'backend-open', budget: 60, features: ['backend-open'] },
    { name: 'skin-shaders', budget: 100, features: ['skin-shaders'] },
    { name: 'light-shaders', budget: 150, features: ['light-shaders'] },
    { name: 'surfaces', budget: 80, features: ['surfaces'] },
    { name: 'mesh-surface', budget: 250, features: ['mesh-surface'] },
    { name: 'splat-surface', budget: 300, features: ['splat-surface'] },
    { name: 'look', budget: 150, features: ['look'] },
    { name: 'plain-look', budget: 60, features: ['plain-look'] },
    { name: 'automata-look', budget: 300, features: ['automata-look'] },
    { name: 'shapes', budget: 120, features: ['shapes'] },
    { name: 'assets', budget: 150, features: ['assets'] },
    { name: 'draw-list', budget: 120, features: ['draw-list'] },
    { name: 'draw', budget: 200, features: ['draw'] },
    { name: 'effects', budget: 80, features: ['effects'] },
    { name: 'figures', budget: 200, features: ['figures'] },
    { name: 'fade', budget: 120, features: ['fade'] },
    { name: 'beautify', budget: 200, features: ['beautify'] },
    { name: 'frame-hooks', budget: 80, features: ['frame-hooks'] },
    { name: 'frame-pipeline', budget: 150, features: ['frame-pipeline'] },
    { name: 'stage', budget: 300, features: ['stage'] },
    { name: 'run', budget: 60, features: ['run'] },
    { name: 'rest', budget: 100, features: [] },
  ],
  core: coreParts,
  extensions: extensionParts,
  shell: parts,
}

const counted = /\.(ts|svelte|js|json|html|yml)$/

function lines(dir: string): number {
  if (!existsSync(dir)) return 0
  return readdirSync(dir).reduce((sum, name) => {
    if (['node_modules', 'dist'].includes(name)) return sum
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sum + lines(path)
    return counted.test(name) ? sum + readFileSync(path, 'utf8').split('\n').length - 1 : sum
  }, 0)
}

/** The lines of a parted package's parts. The last part takes what is left, so every file is in exactly one row. */
function partRows(
  root: string,
  packageName: string,
  packageParts: Part[],
): { name: string; lines: number; budget: number }[] {
  const source = join(root, 'packages', packageName, 'src')
  const rows = packageParts.map((part) => ({
    name: `${packageName}/${part.name}`,
    lines: part.features.reduce((sum, feature) => sum + lines(join(source, 'features', feature)), 0),
    budget: part.budget,
  }))
  const last = rows.at(-1)
  if (last) last.lines = lines(source) - rows.slice(0, -1).reduce((sum, row) => sum + row.lines, 0)
  return rows
}

/** The lines of each budgeted folder under `root`, with its budget: whole packages first, then one row per part. */
export function counts(root: string): { name: string; lines: number; budget: number }[] {
  const whole = Object.entries(budgets).map(([name, budget]) => {
    const [pkg = '', sub] = name.split('/')
    return { name, lines: lines(join(root, 'packages', pkg, sub ?? 'src')), budget }
  })
  return [
    ...whole,
    { name: 'examples-3d/pose', lines: lines(join(root, 'packages/examples-3d/pose/src')), budget: 120 },
    { name: 'examples-3d/capsule', lines: lines(join(root, 'packages/examples-3d/capsule/src')), budget: 120 },
    { name: 'examples-3d/figure', lines: lines(join(root, 'packages/examples-3d/figure/src')), budget: 120 },
    { name: 'examples-3d/world', lines: lines(join(root, 'packages/examples-3d/world/src')), budget: 120 },
    { name: 'examples-3d/orbit', lines: lines(join(root, 'packages/examples-3d/orbit/src')), budget: 120 },
    { name: 'examples-3d/camera', lines: lines(join(root, 'packages/examples-3d/camera/src')), budget: 120 },
    { name: 'examples-3d/looks', lines: lines(join(root, 'packages/examples-3d/looks/src')), budget: 120 },
    { name: 'examples-3d/sectors', lines: lines(join(root, 'packages/examples-3d/sectors/src')), budget: 120 },
    { name: 'examples-3d/props', lines: lines(join(root, 'packages/examples-3d/props/src')), budget: 120 },
    ...Object.entries(parted).flatMap(([packageName, packageParts]) => partRows(root, packageName, packageParts)),
  ]
}

if (import.meta.main) {
  const rows = counts(process.argv[2] ?? process.cwd())
  for (const row of rows) console.log(`${row.name.padEnd(28)} ${String(row.lines).padStart(6)} of ${row.budget}`)
  const over = rows.filter((row) => row.lines > row.budget)
  for (const row of over)
    console.error(`${row.name} is over its budget: ${row.lines} lines, the most is ${row.budget}.`)
  process.exit(over.length > 0 ? 1 : 0)
}
