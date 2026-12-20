import { environment3D } from '../../../src/index.ts'
export const harbour = environment3D({
  format: 1,
  id: 'harbour',
  kind: 'environment3D',
  map: { origin3D: { x: -20, y: 0, z: -20 }, scale: 8, legend: [{ id: 'place', label: 'place', icon: 'pin' }] },
  pieces: {
    bench: {
      parts: [
        { shape: 'box', size3D: { x: 1.6, y: 0.08, z: 0.4 }, position3D: { x: 0, y: 0.45, z: 0 }, color: '#8a5a3c' },
        { shape: 'cylinder', radius: 0.04, height: 0.45, position3D: { x: -0.7, y: 0.22, z: 0 }, color: '#3b3f46' },
      ],
    },
    oak: { model: 'tree-oak', surface: 'splat', collider: [{ shape: 'cylinder', radius: 0.3, height: 3 }] },
  },
  sectors: [
    {
      id: 'quay',
      name: 'quay-name',
      legend: 'place',
      position3D: { x: 0, y: 0, z: 0 },
      size3D: { x: 12, y: 4, z: 8 },
      floor: 'stone',
      pieces: [
        { id: 'bench-north', piece: 'bench', position3D: { x: 2, y: 0, z: -3 } },
        { id: 'tree', piece: 'oak', position3D: { x: 3, y: 0, z: 0 } },
      ],
    },
    { id: 'yard', position3D: { x: 14, y: 0, z: 0 }, size3D: { x: 10, y: 4, z: 8 }, floor: 'gravel' },
  ],
  portals: [
    {
      id: 'gate',
      from: 'quay',
      to: 'yard',
      position3D: { x: 7, y: 0, z: 0 },
      size3D: { x: 1.2, y: 2.2, z: 0.3 },
      door: { closed: true },
    },
  ],
})
