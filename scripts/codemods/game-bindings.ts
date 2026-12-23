// Bind the helper functions and decorators used by the checked-in games before rewriting calls.
function helpers(source: string) {
  return source
    .replace(
      /function (spawn|move|reach|follow|showGoal|reload|clock|end|drawPlayers|catchStars|use)\(state: State<(\w+)>\)/g,
      'function $1(state: State<$2>, _inputs: unknown, simulation: Simulation<$2>)',
    )
    .replace(/function (settings|harbour|pack)\(\)/g, 'function $1(simulation: Simulation)')
    .replace('teachJump(memory:', 'teachJump(simulation: Simulation, memory:')
    .replace('teachJump(state.game.memory,', 'teachJump(simulation, state.game.memory,')
    .replace('rules: pack()', 'rules: pack(simulation)')
    .replace('command(state, command, seat) {', 'command(simulation, command, seat) {const state=simulation.state;')
    .replace('restored.game.deaths = lost.game.deaths', 'restored.deaths = lost.deaths')
}

function starter(source: string) {
  return source
    .replace(/function (place|goalContact)\(state: State<Progress>/g, 'function $1(simulation: Simulation<Progress>')
    .replaceAll('place(state,', 'place(simulation,')
    .replace('follow(state)', 'follow(state, _inputs, simulation)')
    .replace('    roomQuery,', '    roomQuery(simulation),')
    .replace('const sweep:', 'export function roomQuery(simulation:Simulation): WorldQuery3D {const sweep:')
    .replace('export const roomQuery: WorldQuery3D = {', 'return {')
    .replace(/(areasAt: \(\) => \[\],\n})/, '$1}')
    .replace("import { figureKinds3D } from '@automataframework/3d/scene'\n", '')
    .replace("import { sectorsKinds3D } from '@automataframework/build-3d/plan'\n", '')
    .replace('    kinds: { ...figureKinds3D, ...sectorsKinds3D },', '')
    .replace('    update(state, input) {', '    systems:{...game.systems, onTick: [() => {')
    .replace(
      'return game.update(state, input)\n    },\n    draw(state) {',
      "},...game.systems?.onTick ?? []],draw: [set('look',[(state,_inputs,simulation) => {",
    )
    .replace('goalContact(state)', 'goalContact(simulation)')
    .replace('game.draw?.(state)\n    },', '}]),...game.systems?.draw ?? []]},')
    .replace("// Keep the shell's figure registry across the asynchronous room loads.", '')
    .replace(
      '// The level is a 320 by 180 floor plan. Its centre is the origin, and 24 pixels make one world unit.\n',
      '',
    )
    .replace('// Keep the figure and camera inside the courtyard.\n', '')
    .replace('import { context, motionLevel', 'import { context, set, motionLevel')
    .replace(
      'import { camera3D,',
      "import { figureKinds3D } from '@automataframework/3d/scene'\nimport { sectorsKinds3D } from '@automataframework/build-3d/plan'\nimport { camera3D,",
    )
    .replace(
      'traits:[player,goal],kinds:[],versions:[],start: () => ({\n    reached:',
      "traits:[player,goal],kinds:Object.entries({...figureKinds3D,...sectorsKinds3D}).map(([name,schema])=>({name,schema,format:1,path:'content'})),versions:[],start: () => ({\n    reached:",
    )
}

function decorators(source: string) {
  return source
    .replace('const { init, update, draw } = game', 'const init = game.start!')
    .replace('game.init = (start, world)', 'game.start = (start, simulation)')
    .replace('return init(start, world)', 'return init(start, simulation)')
    .replaceAll('const update = game.update\n', '')
    .replaceAll(
      'game.update = (state, inputs) => {',
      'game.systems!.onTick = [(simulation) => {const state = simulation.state;',
    )
    .replaceAll(/return update\(state, inputs\)\n\s*}/g, '}, ...game.systems!.onTick ?? []]')
    .replace('game.draw = (state) => {', "game.systems!.draw = [core.set('pose', [(state) => {")
    .replace('draw!(state)\n  }', '}]), ...game.systems!.draw ?? []]')
    .replace('game.draw = ({ game:', "game.systems!.draw = [set('physics', [({ game:")
    .replace('}\nstartGame(game, {\n  stage: async', '}])]\nstartGame(game, {\n  stage: async')
    .replace(/\(simulation\) => \{const state = simulation.state;\s*open.toggle\(\)/, '() => {open.toggle()')
}

function fixture(source: string) {
  return source
    .replace('addVersionStep,', 'type SavedWorld,')
    .replace(
      "addVersionStep('test-game', 'world', 1, ({ game, entities }) => {",
      'function upgradeWorld(value:unknown) { const {game,entities}=value as SavedWorld',
    )
    .replace("})\n\n/** The level's stars", "}\n\n/** The level's stars")
    .replace(
      'traits:[star,player],kinds:[],versions:[],',
      "traits:[star,player],kinds:[],versions:[{part:'world',from:1,step:upgradeWorld}],",
    )
    .replace(
      'function music(state: State<TestGameState>): void {',
      'function music(state: State<TestGameState>, inputs: Inputs): void { recording?.runs.push([1, structuredClone(inputs)])',
    )
    .replace('    recording?.runs.push([1, structuredClone(inputs)])\n', '')
    .replaceAll('stateMachine<State<Folded>>', 'stateMachine<Simulation<Folded>>')
    .replace("(state) => state.store.setKey('sum', state.game.sum + 1)", '(simulation) => {simulation.game.sum += 1}')
    .replace(/((?:moving|holding)\.\w+\([^\n]*?), state\)/g, '$1, simulation)')
    .replace('moving.update(moves, state)', 'moving.update(moves, simulation)')
    .replace('state.store.set({', 'Object.assign(state.game,{')
    .replace('type Game,\n  type State,\n  heldTicks,', 'type GameDefinition,\n  type State,\n  heldTicks,')
    .replaceAll(/\bGame<(GameState|Both)>/g, 'GameDefinition<$1>')
    .replace('init: (start) => ({', 'start: (start, simulation) => ({')
    .replace('...both.init(start),', '...(both.start!(start,simulation) as Both),')
}

export function bindings(file: string, source: string) {
  if (file.endsWith('orbit/src/room.ts'))
    return source
      .replace('    physics.startPhysics3D(engine)\n', '')
      .replace(
        'return { open, toggle: stage.toggle, init,',
        'return { open, toggle: stage.toggle, physicsModule:physics.physicsModule3D(engine), init,',
      )
  let result = source
  if (file.endsWith('camera/src/play.ts'))
    result = result
      .replace('open, toggle, init,', 'open, toggle, physicsModule, init,')
      .replace('traits:[],', 'modules:[physicsModule],traits:[],')
  if (file.endsWith('capsule/src/course.ts') || file.endsWith('physics/src/game.ts'))
    result = result
      .replace('physics.startPhysics3D(engine)', '')
      .replace('traits:[],', 'modules:[physics.physicsModule3D(engine)],traits:[],')
  if (file.endsWith('world/harbour.ts'))
    result = result
      .replace('addSceneBodies3D, startPhysics3D, type PhysicsEngine3D', 'addSceneBodies3D')
      .replace("import type { Settings } from '../settings/settings.ts'\n", '')
      .replace('enter(engine: PhysicsEngine3D, settings: Settings, world: Harbour)', 'enter(world: Harbour)')
      .replace('  startPhysics3D(engine, settings.physics)\n', '')
  if (file.endsWith('sample-3d/src/game.ts'))
    result = result
      .replace('import type { PhysicsEngine3D }', 'import {physicsModule3D, type PhysicsEngine3D }')
      .replace(
        'traits:[],',
        'modules:[physicsModule3D(engine,simulation=>(options ??= settings(simulation)).physics)],traits:[],',
      )
      .replace('    options ??= settings()\n', '')
      .replace('enter(engine, options, world)', 'enter(world)')
  if (file.includes('template')) result = starter(result)
  if (file.includes('test-game')) result = fixture(result)
  if (file.endsWith('physics/src/main.ts')) result = "import { set } from '@automataframework/core'\n" + result
  if (
    file.endsWith('pose/src/play.ts') ||
    file.endsWith('physics/src/main.ts') ||
    file.endsWith('test-game/src/main.ts')
  )
    result = decorators(result)
  if (file.endsWith('sample-3d/src/game.ts'))
    result = result
      .replace('import type { Game, Start, World }', 'import { defineGame, set, type Start, type Simulation }')
      .replace(
        'function init(_: Start, entities: World) {',
        'function start(_: Start, simulation: Simulation) {const entities=simulation.entities;',
      )
      .replace('typeof init', 'typeof start')
      .replace('harbour()', 'harbour(simulation)')
      .replace('settings()', 'settings(simulation)')
  if (file.endsWith('physics/src/game.ts'))
    result = result.replace('(simulation) => {const state = simulation.state;', '({state}) => {')
  if (file.endsWith('seams/src/main.ts')) result = result.replace('type Game }', 'defineGame, set }')
  if (file.includes('test-game') || file.includes('template') || file.includes('sample-3d')) {
    result = helpers(result)
      .replace('type Game,', 'defineGame,')
      .replace(/\bcontent,\s*/, '')
      .replace(
        "import { content } from '@automataframework/core'",
        "import { type Simulation } from '@automataframework/core'",
      )
    if (/\bSimulation\b/.test(result) && !result.includes('type Simulation'))
      result = "import type { Simulation } from '@automataframework/core'\n" + result
  }
  return result
    .replace("set('look',[", "set<Progress, Simulation<Progress>>('look',[")
    .replace(
      'import { context, set, motionLevel',
      "import type { Progress } from './things.ts'\nimport { context, set, motionLevel",
    )
    .replace('import { context, set, motionLevel', 'import { context, set, type Simulation, motionLevel')
    .replace(/\/\/ The squares are things.*\n/, '')
    .replace(/\/\*\* At the start: the yellow.*\n/, '')
}
