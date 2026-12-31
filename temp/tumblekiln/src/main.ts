import { startGame } from '@automataframework/shell'
import { tumblekiln } from './game.ts'
import { buildWorld } from './world/index.ts'

// A phone shows the same tiles in a quarter of the paint, and opens sooner.
const sharp = Math.max(screen.width, screen.height) > 1000
startGame(tumblekiln(buildWorld(sharp)))
