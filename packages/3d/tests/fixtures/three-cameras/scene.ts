import type { Scene3D } from '../../../src/scene.ts'
export const threeCameras: Scene3D = {
  format: 1,
  kind: 'scene3D',
  id: 'three-cameras',
  objects: [
    { id: 'yard', components: { camera3D: { mode: 'shoulder', default: true } } },
    {
      id: 'hall',
      position3D: { x: 6, y: 2, z: 0 },
      region: { shape: 'box', size3D: { x: 14, y: 4, z: 8 } },
      components: { camera3D: { mode: 'rail', rail: 'hall-rail', priority: 1, widen: 0 } },
    },
    {
      id: 'hall-rail',
      position3D: { x: 0, y: 3, z: 3 },
      components: {
        rail3D: {
          points3D: [
            { x: 0, y: 0, z: 0 },
            { x: 6, y: 0, z: 0 },
            { x: 12, y: 0, z: 0 },
          ],
        },
      },
    },
    {
      id: 'room',
      position3D: { x: 18, y: 2, z: 0 },
      region: { shape: 'box', size3D: { x: 10, y: 4, z: 10 } },
      components: { camera3D: { mode: 'orbit', settings: { distance: 18, fieldOfView: 20 } } },
    },
    { id: 'lamp', position3D: { x: 18, y: 2, z: -4 }, components: { aimTarget3D: { radius: 0.5 } } },
  ],
}
