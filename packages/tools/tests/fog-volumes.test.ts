import { expect, test } from 'bun:test'
import { volumeProblems } from '../src/check-content/render/volumes.ts'

for (const kind of ['scene3D', 'prefab3D'])
  test(kind + ' requires uniform sphere and cone scale and permits stretched boxes', () => {
    for (const shape of ['sphere', 'cone', 'box'])
      for (const x of [1, 2]) {
        const value = {
          id: 'room',
          objects: [{ id: 'fog', scale3D: { x, y: 1, z: 1 }, components: { fogVolume3D: { shape } } }],
        }
        const text = JSON.stringify(value, null, 2)
        const path = 'content/room.json'
        const problems = volumeProblems([{ kind, value, text, path }])
        if (shape === 'box' || x === 1) expect(problems).toEqual([])
        else
          expect(problems).toEqual([
            {
              file: path,
              line: 6,
              message: 'Fog volume scales a ' + shape + ' unevenly.',
              fix: 'Use the same scale on all three axes.',
            },
          ])
      }
  })
