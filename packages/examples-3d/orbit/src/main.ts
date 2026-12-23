import { readAsset, startGame } from '@automataframework/shell'
import { play } from '../../camera/src/play.ts'
startGame(await play(readAsset, true))
