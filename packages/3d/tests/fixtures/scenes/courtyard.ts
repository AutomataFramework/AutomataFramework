import { scene3D } from '../../../src/scene.ts'
export const courtyard = scene3D({
  format: 1,
  id: 'courtyard',
  kind: 'scene3D',
  prefabs: {
    lamp: {
      objects: [
        { id: 'post', model: 'crate' },
        {
          id: 'bulb',
          parent: 'post',
          position3D: { x: 0, y: 2, z: 0 },
          model: 'crate',
          scale3D: { x: 0.4, y: 0.4, z: 0.4 },
        },
      ],
    },
  },
  objects: [
    { id: 'floor', scale3D: { x: 2, y: 1, z: 2 } },
    {
      id: 'box',
      parent: 'floor',
      position3D: { x: 0.5, y: 0, z: 0 },
      rotation3D: { x: 0, y: 0.3826834, z: 0, w: 0.9238795 },
      model: 'crate',
    },
    {
      id: 'east',
      prefab: 'lamp',
      position3D: { x: 3, y: 0, z: 0 },
      overrides: { bulb: { position3D: { x: 0, y: 2.2, z: 0 } } },
    },
    { id: 'west', prefab: 'lamp', position3D: { x: -3, y: 0, z: 0 } },
    { id: 'doorway', region: { shape: 'box', size3D: { x: 1.2, y: 2, z: 0.4 } } },
  ],
})
