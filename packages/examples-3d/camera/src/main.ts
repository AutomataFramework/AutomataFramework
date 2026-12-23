import { readAsset, startGame } from '@automataframework/shell'
import { play } from './play.ts'
startGame(await play(readAsset, false))
