import { maps } from '@automataframework/extensions/maps'
import { mapsUi } from '@automataframework/extensions/ui/maps'
import { goalsUi } from '@automataframework/extensions/ui/goals'
import { levels } from '@automataframework/extensions/levels'
import { life } from '@automataframework/extensions/life'
import { paths } from '@automataframework/extensions/paths'
import { trade } from '@automataframework/extensions/trade'
import { tradeUi } from '@automataframework/extensions/ui/trade'
import { stats } from '@automataframework/extensions/stats'
import { statsUi } from '@automataframework/extensions/ui/stats'
import { skills } from '@automataframework/extensions/skills'
import { skillsUi } from '@automataframework/extensions/ui/skills'
import { hudEvent, hudWhile, death, shake, cue, hitFlash, fade, signpost } from '@automataframework/core'
import '@fontsource/opendyslexic/400.css'
import '@fontsource/opendyslexic/700.css'
import { events, startGame, playerColours } from '@automataframework/shell'
import { testPlatform } from './platform.ts'
import { testGame, showPack, market, wayfind } from './game.ts'
import { helpersHash } from './helpers-agree.ts'
import { items } from '@automataframework/extensions/items'
import { itemsUi } from '@automataframework/extensions/ui/items'
import { goals } from '@automataframework/extensions/goals'
import { journal } from '@automataframework/extensions/journal'
import { tips } from '@automataframework/extensions/tips'
import { difficulty } from '@automataframework/extensions/difficulty'
import { difficultyUi } from '@automataframework/extensions/ui/difficulty'
import { journalUi } from '@automataframework/extensions/ui/journal'
import { tipsUi } from '@automataframework/extensions/ui/tips'
import { extensionOptions } from './extension.ts'
import { withThings } from './things.ts'

const journalOptions = { extensions: [journal, tips, goals], ui: [journalUi, tipsUi] }
const game = testGame(() => playerColours.get())
const task = new URLSearchParams(location.search).get('task')
if (task) {
  game.systems!.onTick = [
    (simulation) => {
      const state = simulation.state
      const goal = task === 'changing' ? (state.tick < 30 ? '' : state.tick < 90 ? 'bread' : 'baker') : task
      Object.assign(state.game, { goal, order: 'loaves', loaves: 12500 })
    },
    ...(game.systems!.onTick ?? []),
  ]
}
if (new URLSearchParams(location.search).has('hud-film')) {
  game.systems!.onTick = [
    (simulation) => {
      const state = simulation.state
      if (state.tick < 5) hudWhile(simulation, 'combat')
      if (state.tick === 29) hudEvent(simulation, 'hit')
    },
    ...(game.systems!.onTick ?? []),
  ]
}
const repeat = new URLSearchParams(location.search).has('repeat')
if (repeat || new URLSearchParams(location.search).has('film')) {
  game.systems!.onTick = [
    (simulation) => {
      const state = simulation.state
      if (repeat && state.tick === 24) {
        signpost(simulation, 'first', 25)
        death(simulation, 25)
        cue(simulation, 'starCaught')
      }
      // The replay pauses on the hit. Tick 30 samples zero on both shake axes, so show the hit on tick 31.
      if (repeat && state.tick === 30) {
        shake(simulation, 1)
        hitFlash(simulation, 0.8)
      }
      if (state.tick === 89) {
        simulation.game.health = 40
        signpost(simulation, 'bridge', 90)
        cue(simulation, 'starCaught', { side: 'right' })
      }
      if (state.tick === 90) hitFlash(simulation, 0.8)
    },
    ...(game.systems!.onTick ?? []),
  ]
}

// The shell journeys opt into a door, a sign and three deaths without changing the ordinary game or its goldens.
if (new URLSearchParams(location.search).has('pieces')) {
  const opening = new URLSearchParams(location.search).has('opening')
  game.systems!.onTick = [
    (simulation) => {
      const state = simulation.state
      const tick = state.tick + 1
      if (opening && tick === 1) signpost(simulation, 'bridge', 0)
      if (tick === 30) fade(simulation, tick, 18, 6, 18)
      if (tick === 90) signpost(simulation, 'bridge', tick)
      if ([10, 20, 30].includes(tick)) Object.assign(state.game, { life: { deaths: tick / 10 } })
    },
    ...(game.systems!.onTick ?? []),
  ]
}

// `?throw` makes the game's own code fail on tick 100, to show the screens carry on.
if (new URLSearchParams(location.search).has('throw')) (globalThis as { throwAt?: number }).throwAt = 100
// `?helpers` lets a journey run the game helpers' 600-tick script in this browser's engine (step 10a, criterion 7).
if (new URLSearchParams(location.search).has('helpers')) Object.assign(globalThis, { helpersHash })

// What a game's own code hears on the shell's events, in order, for the tests to read.
const heard: string[] = []
Object.assign(globalThis, { heard })
for (const name of ['pause', 'resume', 'win', 'lose', 'padLost'] as const) events.on(name, () => heard.push(name))

// `?edition=ultimate` plays the Ultimate Edition, which opens episode two; with none it is the Standard Edition.
const edition = new URLSearchParams(location.search).get('edition') ?? undefined
// `?inside` plays in a part of the page, not the whole of it, as a game shown inside another page's layout does.
const inside = new URLSearchParams(location.search).has('inside') ? document.createElement('div') : undefined
if (inside) {
  inside.style.cssText = 'position:relative;width:300px;height:400px;margin:20px'
  document.body.append(inside)
}
// `?strip` puts the controls strip in a part of its own under the game, with a pane between them, as an example with a
// pane under its game does on an upright phone.
const strip = new URLSearchParams(location.search).has('strip') ? document.createElement('div') : undefined
if (strip) {
  const pane = document.createElement('div')
  pane.className = 'pane'
  pane.style.cssText = 'width:300px;height:60px;margin:0 20px'
  strip.style.cssText = 'width:300px;margin:0 20px'
  document.body.append(pane, strip)
}
// `?things=N` adds things to use by the square's start (step 10a): see `things.ts`.
const platform = testPlatform(withThings(game, location.search))
const { events: ownEvents } = startGame(platform.game, {
  ...platform.options,
  ...(new URLSearchParams(location.search).has('plainName') ? { messages: {} } : {}),
  ...(new URLSearchParams(location.search).has('uiOnly') ? { ui: extensionOptions.ui } : {}),
  ...(new URLSearchParams(location.search).has('extension') ? extensionOptions : {}),
  ...(new URLSearchParams(location.search).has('levels') || location.pathname.endsWith('/levels/')
    ? { extensions: [difficulty], ui: [difficultyUi] }
    : {}),
  ...(wayfind ? { extensions: [life, levels, paths, maps, goals, items], ui: [goalsUi, mapsUi, itemsUi] } : {}),
  ...(market
    ? { extensions: [items, trade, skills, stats], ui: [tradeUi, skillsUi, statsUi] }
    : showPack
      ? { extensions: [items], ui: [itemsUi] }
      : {}),
  ...(new URLSearchParams(location.search).has('journal') ? journalOptions : {}),
  ...(edition ? { edition } : {}),
  ...(inside ? { root: inside } : {}),
  ...(strip ? { strip } : {}),
})

if (new URLSearchParams(location.search).has('feedback')) Object.assign(globalThis, { ownEvents })

// A journey's stand-in pop-up (`standInPopup` in the fixture): its words in the page's language, said once on this
// game's own events, as the first screen after start-up shows.
const standIn = (globalThis as { standInPopup?: Record<string, string> }).standInPopup
if (standIn) {
  const said = ({ name }: { name: string }): void => {
    if (name === 'pick-language') return
    ownEvents.off('screen', said)
    ownEvents.emit('popup', { word: standIn[document.documentElement.lang] ?? standIn['en'] ?? '' })
  }
  ownEvents.on('screen', said)
}

if (new URLSearchParams(location.search).has('online-frame'))
  Object.assign(globalThis, { onlineFrame: async () => (await import('./online-frame.ts')).onlineFrame() })
