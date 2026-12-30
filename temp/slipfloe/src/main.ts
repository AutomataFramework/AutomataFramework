import { loadPhysics2D } from '@automataframework/physics/2d'
import { playerColours, startGame } from '@automataframework/shell'
import { slipfloe } from './game.ts'

startGame(slipfloe(await loadPhysics2D(), playerColours.get))
