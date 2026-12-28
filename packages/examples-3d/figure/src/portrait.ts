import { automataTemplates } from '@automataframework/base-figures'
import { expressions, motion, paintedFace, proceduralLayer, type Expression } from '@automataframework/characters'
import type { Renderer, Simulation, SimulationView } from '@automataframework/core'
import { pose, rig, spawnFigure, stepFigures } from '@automataframework/3d/scene'
import { camera, drawCapsule, drawFigure } from '@automataframework/3d'

export type Portrait = {
  id: string
  faceLandmarks: (typeof automataTemplates)[number]['faceLandmarks']
  expression: Expression
}

export function portrait(query: URLSearchParams) {
  const expression = query.get('expression')
  if (!expression || !Object.hasOwn(expressions, expression)) return
  const template = automataTemplates.find(({ id }) => id === query.get('figure')) ?? automataTemplates[0]
  let selected: Portrait = { ...template, expression: expression as Expression }
  let shown: Portrait | undefined
  function update(simulation: Simulation) {
    const world = simulation.entities
    if (shown === selected && world.query(motion).length) return
    for (const entity of world.query(motion)) entity.destroy()
    const actor = spawnFigure(world, selected.id)
    actor.add(motion)
    const { intent } = actor.get(motion)!
    intent.face.pose = expressions[selected.expression]
    intent.gaze = { target: { position3D: { x: 0.18, y: selected.faceLandmarks.nose / 1000, z: 1 } } }
    stepFigures(world, (entity, figure) => [proceduralLayer(entity, figure, () => 0, simulation)])
    shown = selected
  }
  function draw(simulation: SimulationView, renderer: Renderer) {
    if (!shown) return
    const { centre, nose, front, eye, mouth } = shown.faceLandmarks
    const target3D = { x: centre / 1000, y: nose / 1000 - 0.012, z: 0 }
    camera(renderer, { position3D: { ...target3D, z: 0.62 }, target3D, fieldOfView: 38, near: 0.1, far: 4 })
    const actor = simulation.query(motion)[0]!
    const body = actor.get(pose)!
    const head = actor.get(rig)!.joints.indexOf('head') * 16
    const skin = new Float32Array(body.matrices.slice(head, head + 16))
    drawFigure(renderer, shown.id, body, { owner: 2 })
    const landmarks = {
      eye: { x: 0.043, y: (nose + eye) / 1000, z: (front - 22) / 1000 },
      lips: { x: centre / 1000, y: (nose + mouth) / 1000, z: (front - 12) / 1000 },
      skinColor: '#bb8468',
    }
    for (const part of paintedFace(skin, actor.get(motion)!.feet.face, landmarks))
      drawCapsule(renderer, { ...part, owner: 3 })
  }
  return {
    update,
    draw,
    select: (next: Portrait) => {
      selected = next
    },
    current: () => shown,
  }
}
