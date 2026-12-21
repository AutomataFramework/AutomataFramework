import { startGame } from '@automataframework/shell'
import { play } from './play.ts'
const { game, options } = await play(false)
startGame(game, options)
