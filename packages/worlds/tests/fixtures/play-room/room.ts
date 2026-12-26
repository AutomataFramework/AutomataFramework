import type { Scene3D } from '@automataframework/3d/scene'
import type { Area3D } from '../../../src/index.ts'

function area(id: string, x: number, z: number, area3D: Area3D) {
  return {
    id,
    position3D: { x, y: 1.1, z },
    region: { shape: 'box' as const, size3D: { x: 1, y: 12, z: 1 } },
    components: { area3D },
  }
}
export const room: Scene3D = {
  format: 2,
  id: 'room',
  kind: 'scene3D',
  objects: [
    {
      id: 'floor',
      position3D: { x: -2, y: -0.5, z: -2 },
      components: {
        body3D: {
          type: 'static',
          shapes: [{ id: 'slab', shape: 'box', size3D: { x: 8, y: 1, z: 10 }, ground: 'stone' }],
        },
      },
    },
    { id: 'start', position3D: { x: -2, y: 3, z: 0 }, components: { start3D: {} } },
    { id: 'void', position3D: { x: 8, y: 3, z: 0 }, components: { start3D: {} } },
    area('flag', 0, 0, { kind: 'checkpoint', sound: 'checkpoint' }),
    area('exit', -3.5, 0, { kind: 'door', to: 'cellar', arrive: 'stairs' }),
    area('light', -4, -2, { kind: 'gravity', scale: 0.3 }),
    area('lighter', -3, -2, { kind: 'gravity', scale: 0.2 }),
    area('spikes', -1, -2, { kind: 'danger', amount: 1 }),
    area('pit', 1, -2, { kind: 'death' }),
    area('roof', -4, -5, { kind: 'win', goal: 'reach' }),
    area('escape', -1, -5, { kind: 'final', goal: 'escape' }),
    area('second', 1, -5, { kind: 'checkpoint', sound: 'second' }),
  ],
}
