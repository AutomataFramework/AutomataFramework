import { drawFigure, registerFigure, releaseFigure, updateFigure, type FigureMesh } from '@automataframework/3d'
import { compose, giveFigures, spawnFigure, stepFigures, type Figure } from '@automataframework/3d/scene'
import { hostOf, type Renderer, type Simulation } from '@automataframework/core'
import { BoxGeometry } from 'three'

const origin = { x: 0, y: 0, z: 0 }
const bind = compose(origin)
export const figure: Figure = {
  id: 'sample-figure',
  model: 'sample-figure',
  surface: 'mesh',
  clips: new Map(),
  regions: [{ id: 'sample-arm', index: 2, sockets: [] }],
  rig: {
    joints: ['sample-body', 'sample-left', 'sample-right', 'sample-leg-left', 'sample-leg-right'].map(
      (name, index) => ({
        name,
        parent: index === 0 ? -1 : 0,
        position3D: origin,
        rotation3D: { ...origin, w: 1 },
        scale3D: { x: 1, y: 1, z: 1 },
        bind,
        inverseBind: bind,
      }),
    ),
  },
}

export function spawn(simulation: Simulation) {
  giveFigures(new Map([[figure.id, figure]]), hostOf(simulation.state))
  const entity = spawnFigure(simulation.entities, figure.id, { position3D: origin })
  stepFigures(simulation.entities)
  return entity
}

function box(joint: number, x: number, y: number, width: number, height: number): FigureMesh {
  const mesh = new BoxGeometry(width, height, 0.36, 4, 4, 1).translate(x, y, 0)
  const positions = Float32Array.from(mesh.getAttribute('position').array)
  const count = positions.length / 3
  const uvs = new Float32Array(count * 2)
  const joints = new Uint16Array(count * 4)
  const weights = new Float32Array(count * 4)
  for (let index = 0; index < count; index++) {
    joints[index * 4] = joint
    weights[index * 4] = 1
    uvs[index * 2] = positions[index * 3]! / 2 + 0.5
    uvs[index * 2 + 1] = positions[index * 3 + 1]! / 2 + 0.5
  }
  return {
    kind: 'mesh',
    positions,
    normals: Float32Array.from(mesh.getAttribute('normal').array),
    uvs,
    indices: Uint32Array.from(mesh.getIndex()!.array),
    joints,
    weights,
    regions: new Uint8Array(count).fill(joint),
  }
}

export function panel(renderer: Renderer, material: string) {
  const id = 'sample-panel'
  registerFigure(renderer, id, box(0, 0, 0, 2, 2), figure.rig)
  const matrices = figure.rig.joints.flatMap(() => Array.from(bind))
  return {
    draw() {
      drawFigure(renderer, id, { matrices }, { material, owner: 3 })
    },
    release() {
      releaseFigure(renderer, id)
    },
  }
}

export function mannequin(renderer: Renderer) {
  const parts = [
    box(0, 0, 0.1, 0.8, 0.8),
    box(0, 0, 0.72, 0.42, 0.4),
    box(1, -0.59, 0.13, 0.32, 0.68),
    box(2, 0.59, 0.13, 0.32, 0.68),
    box(3, -0.22, -0.62, 0.34, 0.6),
    box(4, 0.22, -0.62, 0.34, 0.6),
  ]
  registerFigure(renderer, figure.id, parts, figure.rig)
  const matrices = figure.rig.joints.flatMap(() => Array.from(bind))
  return {
    pose() {
      matrices[16 + 13] = 0.32
      updateFigure(renderer, figure.id, { part: 2, colors: new Uint8Array(parts[2]!.weights.length).fill(226) })
    },
    draw() {
      drawFigure(renderer, figure.id, { matrices }, { owner: 4, shading: 'unlit' })
    },
    release() {
      releaseFigure(renderer, figure.id)
    },
    boxes: parts.length,
    bones: figure.rig.joints.length,
  }
}
