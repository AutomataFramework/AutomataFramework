import { startGame } from '@automataframework/shell'
import { course } from './course.ts'
import { play } from '../../pose/src/play.ts'
const { game, options } = await play(course('capsule'))
startGame(game, options)
