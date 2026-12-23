import { defineGame } from '@automataframework/core'
import { module3D, plainLook3D, drawBox3D, render3D } from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/3d/vintage'
import { modernLook3D } from '@automataframework/3d/modern'

export const game = defineGame({
  modules: [module3D({ looks: [plainLook3D(), vintageLook3D(), modernLook3D()] })],
  start: () => ({ score: 0 }),
  systems: {
    onPrepare: [
      (_simulation, renderer) => {
        renderer.shared(render3D).setLook('plain')
        drawBox3D(renderer, { position3D: { x: 0, y: 0, z: 0 } })
      },
    ],
  },
})
