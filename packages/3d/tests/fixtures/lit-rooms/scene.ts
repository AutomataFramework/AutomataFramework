import { effectComponents3D, sceneKind3D } from '../../../src/scene.ts'
export const litRooms = sceneKind3D({ components: effectComponents3D }).schema.parse({
  format: 1,
  id: 'lit-rooms',
  kind: 'scene3D',
  objects: [
    {
      id: 'quay',
      region: { shape: 'box', size3D: { x: 12, y: 6, z: 8 } },
      components: { lightArea3D: { lighting: 'quay-dusk' } },
    },
    {
      id: 'hall',
      position3D: { x: 9, y: 0, z: 0 },
      region: { shape: 'box', size3D: { x: 8, y: 4, z: 4 } },
      components: { lightArea3D: { lighting: 'hall-lamps', priority: 2 } },
    },
    { id: 'arch', region: { shape: 'sphere', radius: 2 }, components: { lightArea3D: { lighting: 'arch-shade' } } },
    { id: 'lantern-2', parent: 'hall', position3D: { x: 1, y: 1, z: 0 }, components: { lamp3D: { lamp: 'lantern' } } },
    { id: 'lantern-1', parent: 'hall', components: { lamp3D: { lamp: 'lantern', on: false } } },
    { id: 'beam', parent: 'hall', position3D: { x: -1, y: 1, z: 0 }, components: { lamp3D: { lamp: 'beam' } } },
  ],
})
