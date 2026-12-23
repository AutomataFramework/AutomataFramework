import { startGame } from '@automataframework/shell'
import { course } from './course.ts'
import { play } from '../../pose/src/play.ts'
startGame(await play(course('capsule')))
