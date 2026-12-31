import {
  addItem,
  checkpoint,
  faceFrom,
  hint,
  hostOf,
  marker,
  notice,
  signpost,
  wasPressed,
} from '@automataframework/core'
import { goalsUi } from '@automataframework/extensions/ui/goals'
import { itemsUi } from '@automataframework/extensions/ui/items'
import { journalUi } from '@automataframework/extensions/ui/journal'
import { mapsUi } from '@automataframework/extensions/ui/maps'
import { skillsUi } from '@automataframework/extensions/ui/skills'
import { statsUi } from '@automataframework/extensions/ui/stats'
import { tradeUi } from '@automataframework/extensions/ui/trade'
import { playerColours, startGame } from '@automataframework/shell'
import { extensions } from './extensions.ts'
import { testGame } from '../test-game/src/game.ts'
import EmptyMenu from './EmptyMenu.svelte'
import ShopTab from './ShopTab.svelte'

const game = testGame(() => playerColours.get())
const context = new URLSearchParams(location.search)
game.systems!.onTick = [
  (simulation) => {
    const { tick, game: state } = simulation.state
    if (context.has('replay') && [96, 144, 300].includes(tick + 1)) checkpoint(simulation)
    if (context.has('radar')) {
      faceFrom(hostOf(simulation.state), {
        position2D: { x: 48, y: 178 },
        degrees: Number(document.documentElement.dataset['heading'] ?? 0),
      })
      marker(simulation, { kind: 'entity', position2D: { x: 80, y: 162 } })
    }
    if (context.has('markers')) {
      marker(simulation, { kind: 'waypoint', label: 'northGate', position2D: { x: 220, y: 26 } })
      marker(simulation, { kind: 'entity', glyph: 'key', label: 'ore', position2D: { x: 430, y: 250 } })
      marker(simulation, { kind: 'entity', id: 'coins', position2D: { x: 80, y: 38 } })
    }
    const action = document.documentElement.dataset['action'] ?? context.get('action')
    if (action) {
      if (action === 'sign' && wasPressed(simulation, 'use')) signpost(simulation, 'bridge', tick)
      const forge = action === 'forge'
      hint(simulation, {
        label: forge ? 'open' : action === 'sign' ? 'read' : 'talk',
        thing: forge ? 'forge' : action === 'sign' ? 'sign' : 'smith',
        at: { x: 320, y: 150 },
        lit: true,
      })
    }
    if (tick !== 1) return
    if (context.has('sign')) signpost(simulation, 'bridge', tick)
    if (context.has('pickup') && state.rules) {
      addItem(state.rules, 'star')
      notice(simulation, 'starCaught', { icon: 'spark' })
    }
  },
  ...(game.systems!.onTick ?? []),
]

startGame(game, {
  extensions,
  ui: [itemsUi, mapsUi, goalsUi, journalUi, skillsUi, statsUi, { ...tradeUi, tabs: { shop: ShopTab } }].map(
    (feature) =>
      context.has('empty-menu') && feature.tabs
        ? Object.assign({}, feature, {
            tabs: Object.fromEntries(Object.keys(feature.tabs).map((name) => [name, EmptyMenu])),
          })
        : feature,
  ),
})

if (context.has('measure-map'))
  void import('./map-budget.ts').then(({ measureMap }) => Object.assign(window, { measureMap }))
