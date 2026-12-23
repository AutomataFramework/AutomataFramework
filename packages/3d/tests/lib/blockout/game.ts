import { hostOf } from '@automataframework/core'
import { fixtureRenderer } from '../renderer.ts'
import { scene3D, resolveScene3D } from '../../../src/scene.ts'
import type { Game, Manifest } from '@automataframework/core'
import { clear3D, camera3D, drawBox3D, drawCapsule3D, drawPlane3D } from '../../../src/index.ts'
export const manifest: Manifest = {
  format: 1,
  id: 'blockout',
  name: 'Blockout',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  content: [],
  assets: [],
}
export function blockout(reverse = false, offset = 0): Game<number> {
  const boxes = [
    { id: 'wall', position3D: { x: -1, y: 1.6, z: -1 }, scale3D: { x: 4, y: 3.2, z: 2 } },
    {
      id: 'crate',
      position3D: { x: -0.3, y: 1, z: 1.2 },
      scale3D: { x: 2, y: 2, z: 2 },
      rotation3D: { x: 0, y: Math.sin(0.24), z: 0, w: Math.cos(0.24) },
    },
    { id: 'step', position3D: { x: -4, y: 0.65, z: 1 }, scale3D: { x: 1.3, y: 1.3, z: 1.3 } },
  ]
  const scene = resolveScene3D(
    scene3D({
      format: 1,
      id: 'blockout',
      kind: 'scene3D',
      objects: [
        { id: 'floor', position3D: { x: 0, y: 0, z: 0 }, scale3D: { x: 14, y: 1, z: 10 } },
        ...(reverse ? boxes.toReversed() : boxes),
        { id: 'player', position3D: { x: 2.6, y: 1.6, z: 0 }, scale3D: { x: 1.6, y: 1.6, z: 1.6 } },
      ],
    }),
  )
  const styles = new Map([
    ['floor', { draw: drawPlane3D, color: '#8cabc0', owner: 1 }],
    ['wall', { draw: drawBox3D, color: '#4986bc', owner: 2 }],
    ['crate', { draw: drawBox3D, color: '#ff854c', owner: 3 }],
    ['step', { draw: drawBox3D, color: '#5edac4', owner: 4 }],
    ['player', { draw: drawCapsule3D, color: '#ffd262', owner: 5 }],
  ])
  return {
    init: () => 0,
    update: (state) => state,
    draw(state) {
      const renderer = fixtureRenderer(hostOf(state))
      clear3D(renderer, '#25344c')
      camera3D(renderer, { position3D: { x: offset, y: 4, z: 10 }, target3D: { x: offset, y: 1, z: 0 } })
      for (const item of scene.objects) {
        const { position3D, rotation3D, scale3D, id } = item
        const { draw, color, owner } = styles.get(id)!
        draw(renderer, { position3D, rotation3D, scale3D, color, owner })
      }
    },
  }
}
