import { loadPhysics3D } from '@automataframework/physics'
import { readAsset, startGame } from '@automataframework/shell'
import { hushyard } from './game.ts'

startGame(await hushyard(await loadPhysics3D(), async (file) => (await readAsset('built/yard/' + file)).json()))
