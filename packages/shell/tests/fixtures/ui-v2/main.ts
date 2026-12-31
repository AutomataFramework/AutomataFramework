import { addItem, notice, signpost } from '@automataframework/core'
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
import ShopTab from './ShopTab.svelte'

const game = testGame(() => playerColours.get())
const context = new URLSearchParams(location.search)
game.systems!.onTick = [
  (simulation) => {
    const { tick, game: state } = simulation.state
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
  ui: [itemsUi, mapsUi, goalsUi, journalUi, skillsUi, statsUi, { ...tradeUi, tabs: { shop: ShopTab } }],
})

if (context.has('measure-map'))
  void import('./map-budget.ts').then(({ measureMap }) => Object.assign(window, { measureMap }))
