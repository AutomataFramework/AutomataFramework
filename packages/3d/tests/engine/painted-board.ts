import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { slab3D } from '../vintage/hall.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, vintage, contactPool } from '../../src/look.ts'
import { stockMaterial } from '../../src/look/stock.ts'
import { channels } from '../../src/materials/colour.ts'
import { lantern } from '../../src/light/lamps.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import type { BuiltMesh } from '../../src/index.ts'
export { calibration } from './calibration.ts'
export { switches } from '../features/look-engine/switches.ts'

export type Scene = 'stone-interior' | 'dusk-exterior' | 'figure-lamp' | 'calibration'
const colours = {
  stone: '#a7a39b',
  slate: '#7b8092',
  iron: '#343345',
  brass: '#bc823d',
  glow: '#ffcc7a',
  coat: '#be4842',
  face: '#f5bd86',
  white: '#ffffff',
  blue: '#5276a3',
}
const position = (x: number, y: number, z: number) => ({ x, y, z })
export function room(scene: Scene, neutral: boolean) {
  const meshes: BuiltMesh[] = []
  const lamps = []
  const outside = scene === 'dusk-exterior'
  const figure = scene === 'figure-lamp'
  function block(
    material: keyof typeof colours,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    light?: number[],
  ) {
    const mesh = slab3D(x - width / 2, y, z - depth / 2, width, height, depth, material, meshes.length + 1)
    if (!light && neutral) light = [128, 128, 128]
    if (light) mesh.paintedLight = new Uint8Array(Array(mesh.sky.length).fill(light).flat())
    meshes.push(mesh)
  }
  if (scene === 'calibration') {
    block('white', 0, -0.12, 0, 22, 0.12, 12)
    block('slate', 0, 0, -1.2, 22, 10, 0.2)
    for (const [index, value] of [0, 32, 64, 96, 128, 160, 192, 224, 255].entries()) {
      block('white', (index - 4) * 0.77, 1, -1, 0.72, 1.7, 0.32, [value, value, value])
    }
  } else {
    block('iron', 0, -0.26, 0, 22, 0.13, 12)
    block('iron', 0, -1, -2.34, 22, outside ? 2.49 : 10, 0.2)
    for (const side of [-1, 1]) {
      block('slate', side * 4.34, -0.5, 1, 0.3, 7, 7)
      block('iron', side * 4.18, 0, 1, 0.17, 0.22, 7)
    }
    for (let i = -5; i <= 5; i++)
      for (let j = -2; j <= 4; j++) block((i + j) % 2 ? 'stone' : 'slate', i, -0.13, j, 0.988, 0.13, 0.99)
    for (let row = 0; row < 10; row++)
      for (let col = -5; col <= 5; col++) {
        const x = col + 0.5 * (row % 2)
        if (outside && row > 2 && Math.abs(x) < 3.6) continue
        const cool = outside ? row * 5 : 0
        block((row + col) % 3 ? 'stone' : 'slate', x, row * 0.5, -2, 0.987, 0.488, 0.45, [
          128 + cool,
          128 + cool,
          128 + cool * 2,
        ])
      }
    for (const side of [-1, 1]) {
      const x = side * 3.6
      block('slate', x, 0, -1.58, 0.65, 4.6, 0.73)
      for (const y of [0, 0.25, 3.87, 4.1]) block('stone', x, y, -1.58, 0.95, 0.22, 0.98)
      if (figure && side < 0) continue
      const lampX = side * (figure ? 1.1 : 2.27)
      const z = figure ? 0.98 : -1.14
      block('iron', lampX, 0, z, 0.1, 1.55, 0.1)
      for (const y of [0, 1.34, 1.5, 2.18]) block('brass', lampX, y, z, 0.55, 0.1, 0.55)
      block('glow', lampX, 1.6, z, 0.35, 0.58, 0.35, [255, 221, 182])
      for (const dx of [-0.2, 0.2]) block('iron', lampX + dx, 1.6, z + 0.2, 0.038, 0.58, 0.04)
      lamps.push(
        lantern(position(lampX, 1.87, z + 0.42), 'none', 1450, 3.9, side > 0 ? [1, 0.54, 0.2] : [1, 0.71, 0.36]),
      )
    }
    if (outside) {
      for (let i = -7; i <= 7; i++) {
        const height = 1.8 + Math.cos(i * 7) * 0.8
        block('blue', i * 1.4, 0, -7, 1.38, height, 1.4, [133, 145, 168])
        block('iron', i * 1.4, height, -7, 1.5, 0.3, 1.5)
        for (const dx of [-0.35, 0.35]) block('glow', i * 1.4 + dx, height - 0.6, -6.28, 0.18, 0.32, 0.05)
      }
    } else block('iron', 0, 4.4, -1.6, 9, 0.42, 0.54)
    if (figure) {
      for (const side of [-1, 1]) {
        block('iron', -0.5 + side * 0.18, 0, 0.3, 0.28, 0.85, 0.36)
        block('coat', -0.5 + side * 0.48, 0.93, 0.3, 0.23, 0.74, 0.36)
        block('face', -0.5 + side * 0.48, 0.77, 0.3, 0.2, 0.18, 0.28)
        block('brass', -0.5 + side * 0.48, 1.5, 0.3, 0.25, 0.18, 0.41)
      }
      block('coat', -0.5, 0.63, 0.3, 0.72, 1.09, 0.48, [161, 136, 128])
      block('iron', -0.5, 0.98, 0.3, 0.74, 0.12, 0.5)
      block('brass', -0.5, 0.95, 0.57, 0.18, 0.18, 0.06)
      block('face', -0.5, 1.76, 0.3, 0.57, 0.57, 0.52, [153, 140, 132])
      for (const x of [-0.62, -0.36]) block('iron', x, 2, 0.57, 0.06, 0.1, 0.05)
      block('blue', -0.5, 1.64, 0.3, 0.78, 0.18, 0.61)
      block('iron', -0.5, 2.2, 0.3, 0.68, 0.24, 0.6)
      block('brass', -0.5, 2.19, 0.3, 0.72, 0.07, 0.64)
    }
  }
  const materials = Object.fromEntries(
    Object.entries(colours).map(([name, colour]) => [
      name,
      { ...stockMaterial(name), colour, linearColour: channels(colour), maps: {} },
    ]),
  )
  return { built: { meshes, surfaces: { materials, pictures: {} } }, lamps }
}

export const board = (api: Api, scene: Scene, neutral = false) =>
  withOwner(api, async (owner) => {
    const { built, lamps } = room(scene, neutral)
    const width = 800,
      height = 450
    const look = createLook(vintage, {
      lamps,
      textures: { white: { width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 255]) } },
      time: () => 0,
      contactPools: [contactPool(position(-0.5, 0, 0.3))],
    })
    const graph = graphView(owner, [], () => 0)
    const state = await definitionOf(look)!.load(owner, graph.controls, built)
    const selection = selectLook3D([look], new Map([[look, state]]), 'vintage')
    const outside = scene === 'dusk-exterior'
    const near = scene === 'figure-lamp'
    selection.setLook3D({
      lighting: 'painted',
      gridLines: 0,
      painted: { vertexLamps: false },
      atmosphere: outside ? 'vintage-dusk' : 'vintage-day',
    })
    graph.sync(selection, 'medium')
    try {
      graph.controls.resize(width, height)
      const shot = {
        position3D: near ? position(1.7, 1.75, 4.6) : position(0, 2.5, 6),
        target3D: position(0, near ? 1.32 : 1.72, 0),
      }
      const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
      const solid = {
        background: outside ? [0.74, 0.37, 0.28, 1] : [0.04, 0.05, 0.08, 1],
        draws: [],
        program: { pass: 'mesh' as const },
      }
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
      const bytes = await graph.readScreen()
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
      return { png: canvas.toDataURL().split(',')[1]!, levels: new Set(bytes).size }
    } finally {
      graph.controls.close()
    }
  })
