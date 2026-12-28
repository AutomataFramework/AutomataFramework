import { readAsset } from '@automataframework/shell'
import { automataTemplates } from '@automataframework/base-figures'
import {
  applySplatFace,
  expressions,
  motion,
  mouthShapes,
  prepareSplatFace,
  proceduralLayer,
  type Expression,
  type MouthShape,
} from '@automataframework/characters'
import type { OpenStage, Renderer, Simulation, SimulationView } from '@automataframework/core'
import { pose, readSplats, remapJoints, spawnFigure, stepFigures, type Figure } from '@automataframework/3d/scene'
import {
  camera,
  drawFigure,
  registerFigure,
  releaseFigure,
  updateFigure,
  type FigureCloud,
} from '@automataframework/3d'

export type Portrait = {
  id: string
  faceLandmarks?: (typeof automataTemplates)[number]['faceLandmarks']
  expression: Expression
  mouth?: MouthShape
  gaze?: number
  blink?: number
}

type Options = Pick<Parameters<OpenStage>[0], 'manifest' | 'read'>

async function load({ manifest, read }: Options, selection: Portrait) {
  const entry = manifest.content.find(
    (row) => row.id === selection.id + '-splat' || row.id === selection.id + '-figure-splat',
  )
  if (!entry) throw Error('Missing splat figure ' + selection.id)
  const { model } = JSON.parse(await (await read(entry.path)).text())
  const path = manifest.assets.find((asset) => asset.id === model)!.path.replace(/\.glb$/, '.splat.glb')
  const file = readSplats(path, new Uint8Array(await (await read(path)).arrayBuffer()))
  if (!file.ok) throw Error(file.problems[0]!.message)
  const decoded = file.value
  const points = decoded.splats[0]!
  const cloud: FigureCloud = {
    kind: 'cloud',
    positions: new Float32Array(points.positions),
    scales: new Float32Array(points.scales),
    rotations: new Float32Array(points.rotations),
    opacity: new Float32Array(points.opacity),
    colors: Uint8Array.from(points.colours, (value) => Math.round(value * 255)),
    joints: new Uint16Array(points.joints!),
    weights: new Float32Array(points.weights!),
    ...(points.regions && { regions: points.regions }),
  }
  const landmarks = selection.faceLandmarks ?? automataTemplates.find((row) => row.id === selection.id)?.faceLandmarks
  function bind(figure: Figure) {
    const order = remapJoints(figure.rig, decoded, path, figure.names)
    if (!order.ok) throw Error(order.problems[0]!.message)
    cloud.joints = Uint16Array.from(points.joints!, (index) => order.value[index]!)
    const head = figure.rig.joints.findIndex((joint) => joint.name === 'head')
    // The untagged bake has no hair layer to cover gaps between scalp samples at portrait magnification.
    if (!cloud.regions && landmarks) {
      const forehead = (landmarks.nose + landmarks.eye + 40) / 1000
      for (let index = 0; index < cloud.opacity.length; index++) {
        if (cloud.joints[4 * index] !== head || cloud.positions[3 * index + 1]! < forehead) continue
        for (const axis of [0, 1]) cloud.scales[3 * index + axis] = points.scales[3 * index + axis]! * 1.28
      }
    }
    const animator = prepareSplatFace(cloud, landmarks && { head, faceLandmarks: landmarks })
    return { cloud, animator, rig: figure.rig }
  }
  return { id: entry.id, bind }
}

export async function portraitFile(path: string) {
  const response = await readAsset(path)
  if (!response.ok) throw Error('Missing ' + path)
  if (!['screens/flow.json', 'automata.json', 'config/page.json'].includes(path)) return response.blob()
  const file = await response.json()
  if (path === 'screens/flow.json') delete file.screens.play.hud
  if (path === 'config/page.json') delete file.controlsBanner
  if (path === 'automata.json') {
    file.content = file.content.filter((row: { kind: string }) => row.kind !== 'controls')
  }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

export function portrait(query: URLSearchParams) {
  const expression = query.get('expression')
  if (!expression || !Object.hasOwn(expressions, expression)) return
  const requested = query.get('figure')?.replace(/(-figure)?-splat$/, '')
  const id =
    requested && ['keeper', 'watchman', ...automataTemplates.map((template) => template.id)].includes(requested)
      ? requested
      : 'keeper'
  const mouth = query.get('mouth')
  let selected: Portrait = {
    id,
    expression: expression as Expression,
    gaze: Number(query.get('gaze')) || 0,
    blink: Number(query.get('blink')) || 0,
    ...(mouth && Object.hasOwn(mouthShapes, mouth) && { mouth: mouth as MouthShape }),
  }
  let options: Options
  let source: Awaited<ReturnType<typeof load>>
  let live: ReturnType<typeof source.bind> | undefined
  let registered: typeof live
  let shown: Portrait | undefined
  let drawn: Portrait | undefined
  async function select(next: Portrait) {
    if (!source || next.id !== selected.id) {
      source = await load(options, next)
      live = undefined
    }
    selected = next
  }
  function update(simulation: Simulation) {
    const world = simulation.entities
    if (shown === selected && world.query(motion).length) return
    for (const entity of world.query(motion)) entity.destroy()
    const actor = spawnFigure(world, source.id)
    actor.add(motion)
    const { intent } = actor.get(motion)!
    intent.face.pose = expressions[selected.expression]
    intent.face.blink = selected.blink ?? 0
    Object.assign(intent.face, mouthShapes[selected.mouth ?? 'rest'])
    stepFigures(world, (entity, figure) => {
      live ??= source.bind(figure)
      const { x, y } = live.animator.centre3D
      if (selected.gaze) intent.gaze = { target: { position3D: { x: x + selected.gaze, y, z: 1 } } }
      return [proceduralLayer(entity, figure, () => 0, simulation)]
    })
    shown = selected
  }
  function draw(simulation: SimulationView, renderer: Renderer, aspect: number) {
    if (!shown || !live) return
    const { centre3D, span } = live.animator
    const narrow = Math.max(0, 1 - aspect)
    const target3D = { ...centre3D, y: centre3D.y - span * (0.22 + 1.45 * narrow) }
    camera(renderer, {
      position3D: { ...target3D, z: centre3D.z + span * (8.6 - narrow * 4.1) },
      target3D,
      fieldOfView: 38,
      near: 0.1,
      far: 4,
    })
    const actor = simulation.query(motion)[0]!
    if (registered !== live) {
      if (registered) releaseFigure(renderer, 'portrait')
      registerFigure(renderer, 'portrait', live.cloud, live.rig)
      registered = live
    }
    if (drawn !== shown) {
      updateFigure(renderer, 'portrait', applySplatFace(live.animator, actor.get(motion)!.feet.face))
      drawn = shown
    }
    drawFigure(renderer, 'portrait', actor.get(pose)!, { owner: 2 })
  }
  return {
    async open(stage: Options) {
      options = stage
      registered = drawn = shown = live = undefined
      source = await load(stage, selected)
    },
    update,
    draw,
    select,
    current: () => drawn,
  }
}
