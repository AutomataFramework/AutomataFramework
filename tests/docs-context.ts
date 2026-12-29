// Each excerpt runs in its own module. Supply the game objects the surrounding prose assumes.
const shared = `
import type * as Core from '@automataframework/core'
declare const simulation: Core.Simulation, renderer: Core.Renderer
declare const host: Core.SimulationHost
declare const position3D: Core.Vector3D
`
const cast = `
import * as scene from '@automataframework/3d/scene'
import * as cast from '@automataframework/characters'
declare const ground: Parameters<typeof cast.proceduralLayer>[2]
`
const contexts: Record<string, string> = {
  'skills_direct-a-performance_SKILL.md-1': cast,
  'skills_direct-a-performance_SKILL.md-2': cast,
  'skills_code-or-json_SKILL.md-1': "import { scene2D, placeOf2D } from '@automataframework/2d'",
  'skills_choose-a-look_SKILL.md-1': `
  type Vintage = NonNullable<Parameters<typeof vintageLook>[0]>
  type Modern = NonNullable<Parameters<typeof modernLook>[0]>
  declare const source: NonNullable<Vintage['textures']>, palette: NonNullable<Vintage['palette']>
  declare const scene: NonNullable<Modern['scene']>, materials: NonNullable<Modern['materials']>, lightField: NonNullable<Modern['lightField']>`,
  'skills_choose-a-look_SKILL.md-2': `
  import { render } from '@automataframework/3d'
  const stage = renderer.shared(render)`,
  '2d-1': 'declare const player: Core.Vector2D & { facingLeft: boolean }',
  '2d-2': 'declare const engine: ReturnType<typeof import("@automataframework/core").createEngine>',
  '2d-4': 'declare const columns: number, rows: number, drawMap: (left: number, top: number, size: number) => void',
  '3d-1': 'declare const pose: Parameters<typeof drawFigure>[2]',
  '3d-4': 'declare const meshBytes: Uint8Array, splatBytes: Uint8Array',
  'characters-3': 'declare const files: import("@automataframework/characters/author").FigureFiles',
  'characters-4':
    'declare const base: Parameters<typeof defaultAppearance>[0], mesh: Parameters<typeof buildOutfit>[0]',
  'characters-5': 'declare const state: Core.State<object>',
  'characters-6': 'declare const actor: Core.Entity, ground: Parameters<typeof proceduralLayer>[2], tick: number',
  'cloth-2': 'declare const actor: Core.Entity',
  'core-2': `
 declare const arrivals: Core.RollbackMessage[], readMyInput: () => Core.PlayerInput
 declare function relay(packet: Core.RollbackMessage): void
 declare function compare(tick: number, hash: string): void
 declare function present(...effects: unknown[]): void`,
  'core-12': "import { trait } from '@automataframework/core'\nconst cloud = trait('cloud', { speed: 1 })",
  'core-13': 'declare const lamp: number',
  'core-14': 'declare const manifest: NonNullable<Parameters<typeof createAssetServer>[0]["manifest"]>',
  'core-15':
    'declare const files: Parameters<typeof applyTransaction>[0], id: string, kinds: Parameters<typeof applyTransaction>[2]',
  'core-19':
    'declare const plan: Core.EnginePlan, content: Core.ContentSet, play: Parameters<typeof createTimeTravel>[2]',
  'core-20': 'declare const gameWindow: Window, token: string',
  'core-21': 'declare const client: Core.RemoteClient',
  'extensions-1': 'declare const read: Parameters<typeof loadGame>[0]',
  'extensions-2': "import { gridNeighbours, findRoute, gridEstimate } from '@automataframework/extensions/paths'",
  'extensions-3':
    "import { pathsSchema, createPathMap, createBlockers, createWalk, requestRoute, followRoute2D } from '@automataframework/extensions/paths'",
  'extensions-9':
    'declare const manager: Parameters<typeof registerItemActions>[0], pack: Parameters<typeof registerItemActions>[1]',
  'shell-1': `import type { ShellExtension } from '@automataframework/shell'
 declare const atlas: Core.Extension, atlasUi: ShellExtension`,
  'shell-3': 'declare const frames: Core.Inputs[]',
  'world-builder-1': 'declare const jpegBytes: Uint8Array, meshes: Parameters<typeof uvCoverage>[1]',
  'world-builder-2':
    'declare const world: Parameters<typeof bakeLight>[0]["world"], shell: Parameters<typeof bakeLight>[0]["shell"]',
  'worlds-1':
    'declare const assets: Core.AssetServer\ndeclare let current: Parameters<Parameters<typeof environmentLoader>[1]>[0]',
}
const helpers = `
import { clamp, inverseLerp, lerp, tween, ease, distance2D, moveToward2D, nearestIndex2D, wasPressed,
 timerDone, timerAfter, ticksFromSeconds, timerShare, timerLeft, randomInteger, randomPick, chance,
 stateMachine, playSound, hint, heldTicks, ticksPerSecond, nextLit, addItem, createRuleManager, createRuleMemory } from '@automataframework/core'
declare const state: Core.State<{ health: number, place: Core.Vector2D, dashReady: number, lucky: boolean,
 stack: string[], lit: number, memory: ReturnType<typeof createRuleMemory> }>
const rules = createRuleManager()
`
export function context(name: string) {
  return (
    shared +
    (/^(core-2$|shell-|extensions-(8|9|10|11)|worlds-)/.test(name) ? 'declare const game: Core.Game<object>\n' : '') +
    (name.startsWith('world-builder') ? '' : 'declare const world: Core.World\n') +
    (/^core-([4-9]|1[01])$/.test(name) ? helpers : (contexts[name] ?? '')) +
    '\n'
  )
}
