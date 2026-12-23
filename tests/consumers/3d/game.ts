import { defineGame } from '@automataframework/core'
import { openStage3D, plainLook3D } from '@automataframework/3d'

export const game = defineGame({ start: () => ({ score: 0 }) })
export const stage = openStage3D({ looks: [plainLook3D] })
