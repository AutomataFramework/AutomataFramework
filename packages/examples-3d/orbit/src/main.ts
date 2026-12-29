import { readAsset, startGame } from '@automataframework/shell'
import { play } from '../../camera/src/play.ts'
import { orbitRoom } from './turntable.ts'

const orbit = orbitRoom({
  target3D: { x: 0, y: 1.4, z: 0 },
  distance: 4.6,
  pitchLow: -80,
  pitchHigh: 12,
  fieldOfView: 56,
})
startGame(await play(readAsset, orbit))
