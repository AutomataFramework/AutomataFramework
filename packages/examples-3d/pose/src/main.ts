import { startGame } from '@automataframework/shell'
import { course } from '../../capsule/src/course.ts'
import { play } from './play.ts'
const source = course('pose', (intent) => {
  const wave = intent.action?.kind === 'wave'
  intent.face.eyeLead = wave ? 0.45 : 0
  intent.face.lids = { left: wave ? 1 : 0, right: 0 }
  intent.face.browLift = { left: wave ? -0.3 : 0, right: wave ? 0.9 : 0 }
  intent.right.spread = wave ? 1 : 0
  intent.right.fingers = wave ? { thumb: 0.5, ring: 1, pinky: 1 } : {}
})
const { game, options } = await play(source)
startGame(game, options)
