import { startGame } from '@automataframework/shell'
import { play } from '../../camera/src/play.ts'
const { game, options } = await play(true)
startGame(game, options)
