import { goalsUi } from '@automataframework/extensions/ui/goals'
import { itemsUi } from '@automataframework/extensions/ui/items'
import { journalUi } from '@automataframework/extensions/ui/journal'
import { mapsUi } from '@automataframework/extensions/ui/maps'
import { tradeUi } from '@automataframework/extensions/ui/trade'
import { startGame } from '@automataframework/shell'
import { extensions, stolenHour } from './game.ts'

startGame(stolenHour, { extensions, ui: [goalsUi, journalUi, itemsUi, mapsUi, tradeUi] })
