import {
  createEngine,
  createSimulation,
  subjectName,
  trait,
  type SkeletonModifier,
  type Vector3D,
} from '@automataframework/core'
import { modifierLayer } from '../../../src/animation/modifiers.ts'
import { path3D } from '../../../src/camera-content/path.ts'
import { compose } from '../../../src/geometry/matrix.ts'
import { rig } from '../../../src/rig/rig.ts'
import { poseFigure } from '../../../src/rig/pose.ts'

export const at = (x: number, y = 0, z = 0) => ({ x, y, z })
const identity = compose(at(0))
const position = trait('position3D', at(0))
export function chain() {
  return Array.from({ length: 6 }, (_, index) => ({
    name: 'bone' + index,
    parent: index - 1,
    position3D: at(index ? 1 : 0),
    rotation3D: { ...at(0), w: 1 },
    scale3D: at(1, 1, 1),
    bind: identity,
    inverseBind: identity,
  }))
}

export async function fixture(route: Vector3D[] = [at(0), at(1, 2), at(4, 1, 2)], curve = 'smooth') {
  const path = {
    id: 'tail',
    format: 1,
    kind: 'path3D',
    curve,
    points: route.map((position3D, index) => ({ id: 'point' + index, position3D })),
  }
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [96, 48],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: [{ id: path.id, kind: path.kind, path: 'tail.json' }],
  }
  const { plan, content } = await createEngine()
    .traits(position, rig)
    .kinds(path3D)
    .build({
      read: async (file) => new TextEncoder().encode(JSON.stringify(file === 'automata.json' ? manifest : path)),
    })
  const simulation = createSimulation(plan, content, { players: 1, seed: 3 })
  const subject = simulation.spawn(subjectName({ name: 'goal' }), position)
  const actor = simulation.spawn(rig({ figure: 'actor', joints: [] }))
  return {
    simulation,
    [Symbol.dispose]() {
      simulation.destroy()
    },
    move(point: Vector3D) {
      subject.set(position, point)
    },
    pose(modifiers: SkeletonModifier[], joints = chain(), root = identity) {
      const matrices: number[] = []
      poseFigure({ joints }, [modifierLayer(simulation, actor, modifiers, { fade: 0.5 })], root, matrices)
      return matrices
    },
  }
}
