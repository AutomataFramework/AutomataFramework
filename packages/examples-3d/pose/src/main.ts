import { readAsset, startGame } from '@automataframework/shell'
import { course } from '../../capsule/src/course.ts'
import { play } from './play.ts'
const source = course(readAsset, 'pose', (intent) => {
  const wave = intent.action?.kind === 'wave'
  intent.face.eyeLead = wave ? 0.45 : 0
  intent.face.lids = { left: wave ? 1 : 0, right: 0 }
  intent.face.browLift = { left: wave ? -0.3 : 0, right: wave ? 0.9 : 0 }
  intent.right.spread = wave ? 0.47 : 0
  if (intent.action?.kind !== 'reach' || !intent.lookAt3D) return []
  const target = { position3D: intent.lookAt3D }
  return [{ id: 'watch-box', type: 'lookAt', joint: 'head', target, maxDegrees: 25 }]
})
startGame(await play(readAsset, source))
