import { survival, showStars } from './score.ts'
import { presentationFlagOn } from '@automataframework/core'
import type { LookPort, Renderer, Simulation, SimulationView } from '@automataframework/core'
import { type MapFile, registerMapActions, updateMap } from '@automataframework/extensions/maps'
import { createLevels, updateLevels, type Levels } from '@automataframework/extensions/levels'
import { createLife, type Life } from '@automataframework/extensions/life'
import { completeGoal } from '@automataframework/extensions/goals'
import { hudEvent } from '@automataframework/core'
import { registerSkillActions } from '@automataframework/extensions/skills'
import { registerStatActions } from '@automataframework/extensions/stats'
import { registerShopActions, registerRecipeActions } from '@automataframework/extensions/trade'
import { giveItem, registerItemActions, type ItemsFile } from '@automataframework/extensions/items'
import { setDifficulty, difficultyOf, type DifficultyFile } from '@automataframework/extensions/difficulty'
import { startJournal, teachJump } from './journal.ts'
import {
  clear2D,
  drawCircle2D,
  drawRect2D,
  module2D,
  stage2D,
  drawText2D,
  shape2D,
  view2D,
} from '@automataframework/2d'
import {
  defineGame,
  group,
  type Start,
  type Inputs,
  type RuleMemory,
  type State,
  addItem,
  type SavedWorld,
  buzz,
  checkpoint,
  feedback,
  hint,
  wasPressed,
  playersJoined,
  playersLeft,
  popup,
  notice,
  signpost,
  marker,
  clamp,
  clearFiredRules,
  hostOf,
  createRuleManager,
  createRuleMemory,
  cue,
  isDown,
  listenFrom2D,
  length2D,
  lose,
  playBackground,
  playMusic,
  playSound,
  playing,
  position2D,
  secondsFromTicks,
  set,
  stick,
  ticksFromSeconds,
  timed,
  trait,
  win,
} from '@automataframework/core'
// The Node replay has no shell or display.

/**
 * Catch every star before the time runs out. Each player moves their own square with their own keys; the first player
 * can also hold a finger or the mouse on the picture, move with a two-finger scroll and jump with a right click.
 * Player 1 is a square, player 2 a circle, so they differ by shape.
 *
 * Built the way every game is (patterns: Entity-Component-System and Component for the things, State and Facade for
 * the store behind `state.game`, Update Method for the systems, Observer for the HUD that listens to the store): the
 * stars and the players are entities in the world, and the score, the time and the episode are in the store.
 */
type Level = { stars: [number, number][]; seconds: number }
/** `episode` is the one played; `carried` is the stars caught in the episodes before it, handed on by `carry`. */
type TestGameState = {
  travel?: { levels: Levels; life: Life }
  rules?: RuleMemory
  talks?: {
    open: Record<number, { speaker: string; words: string; line: number; choices?: { open: boolean; words: string }[] }>
  }
  cycle?: number
  changed?: number
  level?: string
  memory?: RuleMemory
  deaths?: number
  health?: number
  score: number
  ticksLeft: number
  seconds: number
  episode: string
  carried: number
}

/** A star to catch: drawn by the 2d draw system from its `position2D` (the middle) and its `shape2D`. */
const star = trait('star')
/** A player's square: whose it is, and how many ticks Jump was held. Its `position2D` is its top left corner. */
const player = trait('player', { number: 0, jumping: 0 })

const size = 16
const picture = { width: 640, height: 360 }
/** How a star looks: read by `spawn` and by the step that moves an old save's stars into the world. */
const starShape = { kind: 'circle', width: 0, height: 0, radius: 9, color: '#ffd23f' } as const

/**
 * Version 1 of this game kept its stars and its players' squares in the store (`bodies`, `stars`); version 2 keeps them
 * in the world. An old save moves forward here: the stars first, then the players, as `spawn` makes them. A star's
 * `[x, y]` was its middle and a body's `x, y` its top left corner, as `position2D` means them now.
 */
type OldGame = { bodies?: { x: number; y: number; jumping: number }[]; stars?: [number, number][] }
function upgradeWorld(value: unknown) {
  const { game, entities } = value as SavedWorld
  const { bodies = [], stars = [], ...rest } = game as OldGame
  return {
    game: rest,
    entities: [
      ...entities,
      ...stars.map(([x, y]) => ({ star: true, position2D: { x, y }, shape2D: { ...starShape } })),
      ...bodies.map(({ x, y, jumping }, number) => ({ player: { number, jumping }, position2D: { x, y } })),
    ],
  }
}

/** The level's stars and one square per player, once, as the game starts (never on a load: a load brings them back). */
export const wayfind =
  globalThis.location?.pathname.endsWith('/map/') || new URLSearchParams(globalThis.location?.search).has('wayfind')
export const market =
  globalThis.location?.pathname.endsWith('/market/') || new URLSearchParams(globalThis.location?.search).has('market')
export const showPack =
  market ||
  globalThis.location?.pathname.endsWith('/items/') ||
  new URLSearchParams(globalThis.location?.search).has('pack')

function soundTests(simulation: Simulation): void {
  const tests = globalThis as { soundBurst?: number; asksEachStep?: number; steps?: number; showNotice?: boolean }
  if (tests.showNotice) {
    tests.showNotice = false
    notice(simulation, 'stars', { icon: 'star' })
  }
  tests.steps = (tests.steps ?? 0) + 1
  if ((tests.soundBurst ?? 0) > 0 && tests.steps % 4 === 0) {
    tests.soundBurst = (tests.soundBurst ?? 0) - 1
    playSound(simulation, tests.steps % 8 === 0 ? 'wind' : 'music-two', { pitch: 0 })
  }
  for (let ask = 0; ask < (tests.asksEachStep ?? 0); ask += 1) playSound(simulation, 'point')
}

export function testGame(colours: () => readonly string[] = () => []) {
  function spawn(state: State<TestGameState>, _inputs: unknown, simulation: Simulation<TestGameState>): void {
    // Episode two has its own level.
    const level = simulation.content<Level>('level', state.game.episode === 'two' ? 'level-2' : 'level')
    for (const [x, y] of level.stars) simulation.entities.spawn(star, position2D({ x, y }), shape2D(starShape))
    for (const { id: number } of state.players)
      simulation.entities.spawn(
        player({ number, jumping: 0 }),
        position2D({ x: 40, y: number < 3 ? 170 + number * 60 : 110 }),
      )
  }

  /**
   * A level file changed while the game runs (`npm run dev`): the stars still out move to where the file says, the
   * squares stay where they are, and the stars already caught stay caught (the first ones the file lists).
   */
  function reload(state: State<TestGameState>, _inputs: unknown, simulation: Simulation<TestGameState>): void {
    const level = simulation.content<Level>('level', state.game.episode === 'two' ? 'level-2' : 'level')
    for (const entity of simulation.entities.query(star)) entity.destroy()
    for (const [x, y] of level.stars.slice(state.game.score))
      simulation.entities.spawn(star, position2D({ x, y }), shape2D(starShape))
  }

  /**
   * Each episode's music, and the wind under it, asked every step from the state: asking for what already plays does
   * nothing, so after a load, a Continue or a retry the episode's own track plays by itself. A sound only writes a line in
   * a list, so a replay plays the same.
   */
  function music(state: State<TestGameState>, inputs: Inputs, simulation: Simulation): void {
    recording?.runs.push([1, structuredClone(inputs)])
    if (isDown(simulation, 'placed')) {
      if (state.tick === 30 || state.tick === 90)
        playSound(simulation, 'point', {
          mark: 'point',
          markKind: 'pickup',
          position2D: { x: state.tick === 30 ? -100 : 100, y: 0 },
          pitch: 0,
        })
      return
    }
    playMusic(simulation, state.game.episode === 'two' ? 'music-two' : 'music')
    playBackground(simulation, 'wind')
    soundTests(simulation)
  }

  /**
   * Used by the tests, and never by a player: `soundBurst` asks for a long sound as an effect every fourth step, the
   * wind and the second tune in turn (each then waits 8 steps, past the 0.1 s gap), that many times, so more than 16
   * would play at once; `asksEachStep` asks for that many effects every step, to time playing a frame's list. Neither
   * touches the state.
   */

  /** Each player's square walks toward the finger (player 1) or along their own stick, and counts the ticks of Jump. */
  function move(state: State<TestGameState>, _inputs: unknown, simulation: Simulation<TestGameState>): void {
    if (playersLeft(simulation).length)
      for (const entity of simulation.entities.query(player))
        if (playersLeft(simulation).includes(entity.get(player)!.number)) entity.destroy()
    for (const number of playersJoined(simulation))
      simulation.entities.spawn(player({ number, jumping: 0 }), position2D({ x: 40, y: 110 + number * 50 }))
    if (state.players.some((one) => one.id === 1) && state.tick === 1 && state.places === 4)
      popup(simulation, 'jump', { player: 1 })
    simulation.entities.query(player, position2D).updateEach(([who, at]) => {
      const pointing = who.number === 0 && isDown(simulation, 'pointer')
      const [towardX, towardY] = pointing
        ? [stick(simulation, 'pointer')[0] - at.x - size / 2, stick(simulation, 'pointer')[1] - at.y - size / 2]
        : stick(simulation, 'move', who.number)
      const length = length2D({ x: towardX, y: towardY })
      if (length > 0) {
        at.x += (towardX / Math.max(1, length)) * 3
        at.y += (towardY / Math.max(1, length)) * 3
        // The square stays in the 640 by 360 picture: held against an edge, it waits there.
        at.x = clamp(at.x, 0, picture.width - size)
        at.y = clamp(at.y, 0, picture.height - size)
      }
      if (who.number === 0) {
        const center = { x: at.x + size / 2, y: at.y + size / 2 }
        const town = state.game.travel && simulation.content<MapFile>('map', 'town')
        const bridge = town?.floors?.find((floor) => floor.id === 'bridge')
        const height = bridge && center.x >= picture.width / 2 ? bridge.from : 0
        if (bridge) marker(simulation, { kind: 'player', position3D: { x: center.x, y: height, z: center.y } })
        else marker(simulation, { kind: 'player', position2D: center })
        if (state.game.rules && town?.fog && town.source?.type === 'geometry')
          updateMap(
            simulation,
            town,
            state.game.rules,
            { ...center, height },
            simulation.content('mapGeometry', town.source.geometry),
          )
      }
      if (isDown(simulation, 'jump', who.number)) who.jumping += 1
    })
  }

  /**
   * A star a square touches is caught: it leaves the world, the score goes up through the store, it is a checkpoint
   * (the shell autosaves), and it is cued. Two
   * stars caught on one tick are cued star by star, then player, so their cues can come in another order than before the
   * stars were things (#95); who catches what, and the score, are the same.
   */
  function catchStars(state: State<TestGameState>, _inputs: unknown, simulation: Simulation<TestGameState>): void {
    const squares = simulation.entities.query(player, position2D).map((entity) => entity.get(position2D))
    for (const entity of simulation.entities.query(star, position2D)) {
      const at = entity.get(position2D)
      if (at === undefined) continue
      const catcher = squares.find(
        (square) =>
          square !== undefined && length2D({ x: at.x - square.x - size / 2, y: at.y - square.y - size / 2 }) < 14,
      )
      if (catcher === undefined) continue
      entity.destroy()
      simulation.game.score = state.game.score + 1
      // Each star is worth keeping: the shell autosaves at the end of this step (on the step that wins, it does not).
      checkpoint(simulation)
      playSound(simulation, 'point')
      // Seen and heard: shown as words, played as a sound, and read aloud, as the player has them on.
      cue(simulation, 'starCaught', { side: at.x < catcher.x ? 'left' : 'right' })
    }
  }

  /** The HUD must show the whole seconds the frame they change, with no call from the game (C4). */
  function clock(state: State<TestGameState>, _inputs: unknown, simulation: Simulation<TestGameState>): void {
    // Named, so the debug window shows its own time (`timed`).
    timed(simulation, 'count down', () => {
      simulation.game.ticksLeft = state.game.ticksLeft - 1
      state.game.seconds = Math.max(0, Math.ceil(secondsFromTicks(state.game.ticksLeft)))
    })
  }

  /** Every star caught wins, and buzzes the phone; the time running out loses. */
  function end(state: State<TestGameState>, _inputs: unknown, simulation: Simulation<TestGameState>): void {
    if (simulation.entities.query(star).length === 0) {
      buzz(simulation, 80)
      win(simulation)
    } else if (state.game.ticksLeft <= 0) {
      state.game.deaths = (state.game.deaths ?? 0) + 1
      lose(simulation)
    }
  }

  /**
   * Each player's square, or circle for player 2, in that player's colour for the palette that is on (the colours that
   * matter follow the palette), with their number over it, and the score in the corner.
   */
  function drawPlayers(simulation: SimulationView<TestGameState>, renderer: Renderer): void {
    if (isDown(simulation, 'placed')) listenFrom2D(renderer, { x: 0, y: 0 }, 200)
    const squares = simulation
      .query(player, position2D)
      .map((entity) => [entity.get(player), entity.get(position2D)] as const)
    for (const [who, at] of squares) {
      if (who === undefined || at === undefined) continue
      const colour = colours()[who.number] ?? '#ffffff'
      if (who.number === 0) drawRect2D(renderer, at.x, at.y, size, size, colour)
      else drawCircle2D(renderer, at.x + size / 2, at.y + size / 2, size / 2, colour)
      drawText2D(renderer, `${who.number + 1}`, at.x + 4, at.y - 14, { size: 12, color: '#ffffff' })
    }
    drawText2D(renderer, `${simulation.game.score}`, 12, 340, { size: 14, color: '#ffffff' })
  }

  const inventory = showPack || wayfind ? createRuleManager() : undefined
  let registered = false
  function pack(simulation: Simulation) {
    const file = simulation.content<ItemsFile>('items', 'items')
    if (inventory && !registered) {
      registerItemActions(inventory, file)
      if (market) {
        registerSkillActions(inventory, simulation.content('skills', 'tree'))
        registerStatActions(inventory, simulation.content('stats', 'progress'))
        registerShopActions(inventory, [simulation.content('shop', 'smith')], file)
        registerRecipeActions(inventory, [simulation.content('recipes', 'forge')], file)
        for (const [trigger, name, id] of [
          ['use', 'shop.open', 'smith'],
          ['bench', 'recipes.open', 'forge'],
          ['skill.arm', 'stats.earn', 'first'],
        ] as const) {
          inventory.registerTrigger(trigger)
          inventory.addRule({
            id,
            trigger,
            repeat: 'always',
            when: [],
            // oxlint-disable-next-line no-thenable
            then: [{ type: 'custom', name, params: { id } }],
          })
        }
      }
      registered = true
    }
    const rules = createRuleMemory()
    for (const item of file.items)
      if (!market || !['ore', 'coins', 'axe'].includes(item.id)) giveItem(file, rules, item.id, item.stack)
    if (market) giveItem(file, rules, 'coins', 14)
    return rules
  }
  // Only ?rules adds facts to the saved state. The usual test game's recordings keep their hashes.
  const extension = new URLSearchParams(globalThis.location?.search).has('extension-score')
  const story = new URLSearchParams(globalThis.location?.search).has('story')
  const rules = new URLSearchParams(globalThis.location?.search).has('rules') ? createRuleManager() : undefined
  rules?.registerTrigger('use')
  rules?.addRule({
    id: 'open-gate',
    trigger: 'use',
    when: [{ type: 'item', name: 'key', atLeast: 1 }],
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    then: [{ type: 'setFlag', name: 'open', value: true }],
  })

  // Only the local journey asks for the actual per-tick inputs to replay in Node.
  const recording = (globalThis as { localRecording?: { start: Start; runs: [number, Inputs][] } }).localRecording
  const levels =
    new URLSearchParams(globalThis.location?.search).has('levels') || globalThis.location?.pathname.endsWith('/levels/')
  const fallback = new URLSearchParams(globalThis.location?.search).has('fallback')
  const fallbackStage = {
    name: 'fallback-stage',
    after: ['2d'],
    build() {},
    async openRenderer(renderer: Renderer) {
      Object.assign(renderer.shared(stage2D), { shakesItself: () => false })
    },
  }
  const graphicsTest = {
    name: 'graphics-test',
    build() {},
    async openRenderer(renderer: Renderer) {
      let quality = ''
      const looks: LookPort = {
        names: () => ['test'],
        current: () => 'test',
        choose() {},
        qualities: () => ['low', 'medium', 'high'],
        setQuality(level) {
          quality = level
        },
        lowered: () => [{ setting: 'bloom', reason: quality + ' budget' }],
      }
      Object.assign(renderer.shared(stage2D), { looks })
    },
  }
  return defineGame<[], TestGameState>({
    modules: extension
      ? [module2D(), survival]
      : globalThis.location?.search.includes('lowered')
        ? [module2D(), graphicsTest]
        : [module2D(), ...(fallback ? [fallbackStage] : [])],
    traits: [star, player],
    kinds: [],
    versions: [{ part: 'world', from: 1, step: upgradeWorld }],
    version: 2,
    holds: (state, seat) => !!state.game.talks?.open[seat],
    ...(levels ? { plus: () => ({}) } : {}),
    command(simulation, command, seat) {
      const state = simulation.state
      const travel = state.game.travel
      if (travel && state.game.rules && command.name.startsWith('map.')) {
        const manager = createRuleManager()
        registerMapActions(manager, [simulation.content('map', 'town')], () => travel)
        return manager.command(simulation, state.game.rules, command, { tick: state.tick, player: seat })
      }
      if (levels && command.name === 'difficulty.set' && state.game.memory) {
        const file = simulation.content<DifficultyFile>('difficulty', 'levels')
        setDifficulty(file, state.game.memory, String(command.params?.level))
        state.game.changed = (state.game.changed ?? 0) + 1
        state.game.level = difficultyOf(file, state.game.memory)
        return
      }
      if (
        inventory &&
        state.game.rules &&
        (market || command.name.startsWith('items.') || command.name.startsWith('equipment.'))
      )
        return inventory.command(simulation, state.game.rules, command, { tick: state.tick, player: seat })
      const open = state.game.talks?.open
      const talk = open?.[seat]
      if (!talk || !open) return
      if (command.name === 'talk.next') {
        talk.line++
        talk.words = new URLSearchParams(globalThis.location?.search).has('long') ? 'directions' : 'delivery'
        talk.choices = [
          { words: 'bread', open: false },
          { words: 'goal', open: true },
        ]
      } else if (command.name === 'talk.choose' && command.params?.index === 1) delete open[seat]
    },
    retry(restored, lost) {
      restored.deaths = lost.deaths ?? 0
      return restored
    },
    carry: (state) => ({ stars: state.game.carried + state.game.score }),
    start(start, simulation) {
      if (recording) Object.assign(recording, { start: structuredClone(start), runs: [] })
      if (rules) clearFiredRules(hostOf(simulation.state))
      const level = simulation.content<Level>('level', start.episode === 'two' ? 'level-2' : 'level')
      return {
        ...('ownEvents' in globalThis ? { health: 100 } : {}),
        ...(levels ? { memory: createRuleMemory(), cycle: start.plus?.cycle ?? 0 } : {}),
        ...(wayfind
          ? {
              travel: {
                levels: createLevels('town'),
                life: createLife(3, { level: 'town', position2D: { x: 40, y: 170 } }),
              },
            }
          : {}),
        ...(inventory ? { rules: pack(simulation) } : {}),
        ...(new URLSearchParams(globalThis.location?.search).has('journal') ? startJournal() : {}),
        ...(rules ? { memory: createRuleMemory() } : {}),
        episode: start.episode ?? 'one',
        // It starts knowing how many stars were caught in the episodes before it.
        carried: (start.carried as { stars?: number } | undefined)?.stars ?? 0,
        score: 0,
        ticksLeft: ticksFromSeconds(level.seconds),
        seconds: level.seconds,
      }
    },
    systems: {
      onTick: [
        (simulation) => {
          const state = simulation.state
          if (state.game.travel && state.game.rules) {
            const route = state.game.travel.levels
            if (state.tick === 1) hudEvent(simulation, 'goal.changed')
            if (wasPressed(simulation, 'jump'))
              completeGoal(simulation, simulation.content('goals', 'quest'), state.game.rules, 'east')
            if (updateLevels(simulation, state, route)) {
              for (const body of simulation.entities.query(player, position2D)) body.get(position2D)!.x = 460
              completeGoal(simulation, simulation.content('goals', 'quest'), state.game.rules, 'east')
            }
            marker(simulation, {
              kind: 'goal',
              position2D: {
                x: route.now === 'gate' || globalThis.location?.search.includes('nearby') ? 380 : 1050,
                y: 140,
              },
            })
          }
          if (globalThis.location?.pathname.endsWith('/items/')) {
            hint(simulation, { label: 'read', thing: 'sign', at: { x: 320, y: 150 }, lit: true })
            if (wasPressed(simulation, 'use')) signpost(simulation, 'bridge', state.tick)
          }
          if (market && inventory && state.game.rules) {
            hint(simulation, { label: 'smith', thing: 'smith', at: { x: 320, y: 150 }, lit: true })
            for (const action of ['use', 'bench'])
              if (wasPressed(simulation, action))
                inventory.fire(simulation, state.game.rules, action, { tick: state.tick, player: 0 })
          }
          if (state.tick === 10 && 'pairTalk' in globalThis) {
            const line = { speaker: 'stars', words: 'bridge', line: 0 }
            simulation.game.talks = { open: { 0: line, 1: { ...line, words: 'delivery' } } }
          }
          if (state.tick === 5 && state.game.memory && new URLSearchParams(globalThis.location?.search).has('journal'))
            teachJump(simulation, state.game.memory, state.tick)
          if (story) {
            if (state.tick === 5) {
              if (new URLSearchParams(globalThis.location?.search).has('quiet')) {
                notice(simulation, 'goal')
                feedback(simulation, { type: 'sign', words: 'baker', at: state.tick, ticks: 100 })
              }
              cue(simulation, 'starCaught', { side: 'left' })
              feedback(simulation, { type: 'line', speaker: 'stars', words: 'bridge', at: state.tick, ticks: 240 })
            }
            if (wasPressed(simulation, 'use') && !state.game.talks)
              simulation.game.talks = { open: { 0: { speaker: 'stars', words: 'bridge', line: 0 } } }
          }
          const hit = globalThis as { testHealth?: number }
          if (hit.testHealth !== undefined) {
            simulation.game.health = hit.testHealth
            delete hit.testHealth
          }
          if (rules && state.game.memory) {
            if (state.tick === 0) addItem(state.game.memory, 'key')
            rules.fire(simulation, state.game.memory, 'use', { tick: state.tick })
          }
          // Used by the tests: the game's own code failing, so the screens around it must carry on.
          if ((globalThis as { throwAt?: number }).throwAt === state.tick + 1)
            throw new Error('The test game broke on purpose.')
        },
      ],
      start: [set('spawn', [spawn])],
      reload: [set('move stars', [reload])],
      update: [
        set('music', [music]),
        set('move', [move]),
        set('catch stars', [catchStars], { after: 'move' }),
        set('clock', [clock], { after: 'catch stars', when: playing }),
      ],
      late: [set('end', [end])],
      // The stars by the 2d draw system; the players by hand, since each player's mark has its own shape and number.
      onPrepare: [
        (_simulation, renderer) => {
          const view = view2D(renderer)
          clear2D(renderer, '#1c2b3a')
          if (extension && presentationFlagOn(_simulation, showStars.id))
            drawRect2D(renderer, 32, 40, 16, 16, '#ffde55')
          drawRect2D(renderer, view.left, 330, view.right - view.left, view.bottom - 330, '#2f4a3a')
          if (globalThis.location?.search.includes('mark')) drawRect2D(renderer, 0, 0, 8, 8, '#ff00ff')
        },
        group('draw players', [drawPlayers], { after: ['draw entities 2D'] }),
      ],
    },
  })
}
export const game = testGame()
