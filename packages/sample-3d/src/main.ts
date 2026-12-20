import { openStage3D } from '@automataframework/3d'
import { loadPhysics3D } from '@automataframework/physics'
import { startGame } from '@automataframework/shell'
import { extensions } from './features/settings/settings.ts'
import { lanternYard } from './game.ts'

startGame(lanternYard(await loadPhysics3D()), { stage: openStage3D(), extensions })
