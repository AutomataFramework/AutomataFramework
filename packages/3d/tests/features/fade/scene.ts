import { type Renderer } from '@automataframework/core'
import { camera3D, clear3D, drawBox3D, drawModel3D } from '../../../src/index.ts'
import { manifest } from '../../fixtures/orbit-room/game.ts'
import type { Manifest } from '@automataframework/core'

export const room: Manifest = {
  ...manifest,
  size: [320, 240],
  assets: [{ kind: 'model3D', id: 'piece', role: 'piece', surface: 'splat', path: 'piece.glb' }],
}
export function draw(renderer: Renderer, fade?: number, splats = false) {
  camera3D(renderer, { position3D: { x: 0, y: 0, z: 6 }, target3D: { x: 0, y: 0, z: 0 }, near: 1, far: 20 })
  clear3D(renderer, '#83c2db')
  drawBox3D(renderer, { position3D: { x: 0, y: 0, z: 0 }, color: '#ffe39a', owner: 1 })
  drawBox3D(renderer, {
    position3D: { x: 1, y: 0, z: 3 },
    scale3D: { x: 0.36, y: 0.6, z: 0.3 },
    color: '#62aa71',
    owner: 2,
  })
  if (fade === -1) return
  const placement = { position3D: { x: 0, y: 0, z: 2 }, owner: 3, fade }
  if (splats) drawModel3D(renderer, 'piece', placement)
  else drawBox3D(renderer, { ...placement, color: '#e66956', scale3D: { x: 3.2, y: 2.3, z: 0.4 } })
}
