import { loadPhysics2D } from '@automataframework/physics/2d'
import { difficultyUi } from '@automataframework/extensions/ui/difficulty'
import { goalsUi } from '@automataframework/extensions/ui/goals'
import { journalUi } from '@automataframework/extensions/ui/journal'
import { statsUi } from '@automataframework/extensions/ui/stats'
import { tipsUi } from '@automataframework/extensions/ui/tips'
import { startGame } from '@automataframework/shell'
import { extensions, tidebell } from './game.ts'

startGame(tidebell(await loadPhysics2D()), { extensions, ui: [goalsUi, journalUi, tipsUi, difficultyUi, statsUi] })
