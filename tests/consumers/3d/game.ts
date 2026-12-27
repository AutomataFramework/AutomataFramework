import { defineGame } from '@automataframework/core'
import { module3D, plainLook, drawBox, render } from '@automataframework/3d'
import { vintageLook } from '@automataframework/3d/vintage'
import { modernLook } from '@automataframework/3d/modern'

export { automataBase } from '@automataframework/base-figures'
export { motion } from '@automataframework/characters'
export { sectors } from '@automataframework/world-builder/plan'

export const game = defineGame({
  modules: [module3D({ looks: [plainLook(), vintageLook(), modernLook()] })],
  start: () => ({ score: 0 }),
  systems: {
    onPrepare: [
      (_simulation, renderer) => {
        renderer.shared(render).setLook('plain')
        drawBox(renderer, { position3D: { x: 0, y: 0, z: 0 } })
      },
    ],
  },
})
