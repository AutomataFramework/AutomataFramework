import { defineGame } from '@automataframework/core'
import {
  module3D,
  plainLook,
  drawBox,
  render,
  extendLook,
  type LookDefinition,
  type LookExtension,
} from '@automataframework/3d'
import { createLook, vintage, modern } from '@automataframework/3d/look'

export { automataBase } from '@automataframework/base-figures'
export { motion } from '@automataframework/characters'
export { sectors } from '@automataframework/world-builder/plan'

const extension: LookExtension = {
  name: 'sample',
  nodes: (nodes, { orthographic }) =>
    orthographic ? nodes : [...nodes, { name: 'sample.edge', reads: [], writes: [], build: () => ({}) }],
  fit: (_gpu, _passes, base) => base,
  material: (_material, _owner, base) => base,
}
const sample: LookDefinition = extendLook(createLook(vintage), extension)

export const game = defineGame({
  modules: [module3D({ looks: [plainLook(), createLook(vintage), createLook(modern), sample] })],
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
