import { openStage3D } from '@automataframework/3d'
import { startGame } from '@automataframework/shell'
import { game } from './game.ts'

startGame(game, { stage: openStage3D() })
