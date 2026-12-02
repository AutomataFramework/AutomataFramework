// The blockout in the shell, the way a 3D game's main file reads. `?cap=30` caps it at 30 frames a second.
import { stage3d } from '@automataframework/3d'
import { loadPhysics } from '@automataframework/physics'
import { startGame } from '@automataframework/shell'
import { game } from './game.ts'
import { messages } from './words.ts'

await loadPhysics()
const cap = new URLSearchParams(location.search).get('cap') === '30' ? 30 : 60
startGame(game, { stage: stage3d({ cap }), messages })
