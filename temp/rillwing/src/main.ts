import { startGame } from '@automataframework/shell'
import { rillwing } from './game.ts'
import { buildWorld, water } from './world/index.ts'

// A phone shows the same rock in a quarter of the paint, and opens sooner.
const sharp = Math.max(screen.width, screen.height) > 1000
startGame(rillwing({ scene: buildWorld(sharp ? 2048 : 1024), water }))
