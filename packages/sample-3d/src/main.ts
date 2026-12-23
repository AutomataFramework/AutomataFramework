import { readYard } from './features/view/read.ts'
import { loadPhysics3D } from '@automataframework/physics'
import { startGame } from '@automataframework/shell'
import { extensions } from './features/settings/settings.ts'
import { lanternYard } from './game.ts'

startGame(lanternYard(await loadPhysics3D()), { extensions, read: readYard })
