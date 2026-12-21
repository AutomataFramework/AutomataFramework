import { startGame } from '@automataframework/shell'
import { course } from '../../capsule/src/course.ts'
import { play } from './play.ts'
const { game, options } = await play(course('pose'))
startGame(game, options)
