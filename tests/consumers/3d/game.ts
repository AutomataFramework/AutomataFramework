import { defineGame } from '@automataframework/core'
import { openStage3D, plainLook3D } from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/3d/vintage'
import { modernLook3D } from '@automataframework/3d/modern'

export const game = defineGame({ start: () => ({ score: 0 }) })
export const stage = openStage3D({ looks: [plainLook3D, vintageLook3D(), modernLook3D()] })
