import { hostOf } from '@automataframework/core'
import { fixtureStage } from '../../packages/3d/tests/lib/stage.ts'
import { shaderPipeline3D } from '../../packages/3d/src/stage/pipeline.ts'
import { type FramePipeline3D } from '../../packages/3d/src/stage/pipeline.ts'
import { plainLook3D } from '../../packages/3d/src/look/plain.ts'
import { modernPipeline3D as modernLook3D } from '../../packages/3d/src/modern/look/look.ts'
import { vintagePipeline3D as vintageLook3D } from '../../packages/3d/src/vintage/look/look.ts'
import { fixtureRenderer } from '../../packages/3d/tests/lib/renderer.ts'
import { createSimulationHost, newState, type Game } from '@automataframework/core'
import {
  drawFigure3D,
  camera3D,
  registerFigure3D,
  updateFigure3D,
  releaseFigure3D,
  type DrawList3D,
} from '@automataframework/3d'

import { cloud, mesh, move, origin, pose, rig } from '../../packages/3d/tests/features/figure-live/parts.ts'
import { settings } from '../../packages/3d/tests/features/figures/game.ts'

async function exercise(name: string) {
  const own = createSimulationHost()
  // A stable cloth binding must not keep the previous frame's mesh positions alive.
  const binding = { attributes: new Float32Array(24), offsets: new Float32Array(4) }
  const cloth = ({ geometry }: DrawList3D['solid']['draws'][number]) =>
    geometry.program?.pass === 'mesh' ? binding : undefined
  const makePipeline = () =>
    name === 'modern'
      ? modernLook3D({ cloth, film: { jitter: false } })
      : name === 'vintage'
        ? vintageLook3D({ cloth })
        : shaderPipeline3D(plainLook3D)
  const pipeline = makePipeline()
  const charges: number[] = []
  let rows = 0,
    uploads = 0
  const attributes: number[][] = []
  function watch<Write extends (...values: never[]) => void>(write: Write) {
    return new Proxy(write, {
      apply(target, receiver, args) {
        const data = args[1] instanceof Float32Array ? args[1] : args[2]
        if (data instanceof Float32Array) {
          // One joint occupies twelve floats. The three mesh corners use 11 or 29 floats each.
          if (data.length === 12) rows++
          if (data.length === 33 || data.length === 87) uploads++
        }
        return Reflect.apply(target, receiver, args)
      },
    })
  }
  const probe: FramePipeline3D = {
    ...pipeline,
    name: 'probe',
    open(backend, scene, quality) {
      const account = backend.account
      backend.account = (change) => {
        charges.push(change)
        account(change)
      }
      const native = backend.native()
      if (native.kind === 'webgl2') {
        native.gl.bufferSubData = watch(native.gl.bufferSubData)
        native.gl.bufferData = watch(native.gl.bufferData)
      } else native.device.queue.writeBuffer = watch(native.device.queue.writeBuffer)
      pipeline.open(backend, scene, quality)
    },
    draw(frame, shot, hooks) {
      const [first, second] = frame.solid.draws
      attributes.push(
        [...first!.geometry.vertices]
          .filter((_, i) => i % 11 >= 3)
          .concat(Array.from(second!.geometry.vertices.subarray(3))),
      )
      pipeline.draw(frame, shot, hooks)
    },
  }
  const open = (context: typeof own, look: FramePipeline3D) =>
    fixtureStage(
      { looks: [look] },
      context,
    )({
      parent: document.body,
      pixelArt: false,
      manifest: { ...settings, look3D: look.name },
      read: async (path) => (await fetch(path)).blob(),
    })
  const stage = await open(own, probe)
  stage.limitPixelRatio(1)
  let separate = false
  const game: Game<number> = {
    init: () => 0,
    update: (state) => state,
    draw(frameState) {
      camera3D(fixtureRenderer(hostOf(frameState)), { position3D: { ...origin, z: 3 }, target3D: origin })
      if (separate) {
        drawFigure3D(fixtureRenderer(hostOf(frameState)), 'bird', pose, { owner: 28 })
        drawFigure3D(fixtureRenderer(hostOf(frameState)), 'mist', pose, { owner: 29 })
      } else drawFigure3D(fixtureRenderer(hostOf(frameState)), 'bird', pose, { owner: 27 })
    },
  }
  const state = newState(game, { players: 1, seed: 1 }, own)
  const bytes = stage.gpuBytes3D
  const before = bytes()
  charges.length = 0
  const parts = [mesh, cloud, { ...cloud, positions: new Float32Array([10, 0, 0]) }]
  const register = () => registerFigure3D(own, 'bird', parts, rig)
  register()
  const refusals = [
    register,
    () => registerFigure3D(own, 'hero', mesh, rig),
    () => updateFigure3D(own, 'bird', { part: 1, normals: mesh.normals }),
    () => updateFigure3D(own, 'bird', { positions: new Float32Array(2) }),
  ].map((attempt) => {
    try {
      attempt()
    } catch (error) {
      return String(error)
    }
    return ''
  })
  const registered = bytes() - before
  async function pixels() {
    const { width, height, owner } = await stage.readTargets3D()
    const quadrants = [0, 0, 0, 0]
    for (const [index, id] of owner.entries())
      if (id === 27) {
        const region = Number(index % width >= width / 2) + 2 * Number(index >= (width * height) / 2)
        quadrants[region] = quadrants[region]! + 1
      }
    return quadrants
  }
  function draw() {
    rows = uploads = 0
    stage.draw(game, state)
    return { rows, uploads, bytes: bytes() }
  }
  const first = draw()
  const original = await pixels()
  rows = uploads = 0
  for (let index = 0; index < 100; index++) {
    const positions = index === 99 ? move(mesh) : mesh.positions.slice()
    updateFigure3D(own, 'bird', { positions })
    positions.fill(0)
  }
  updateFigure3D(own, 'bird', { part: 1, positions: move(cloud) })
  const pending = { uploads, bytes: bytes(), pixels: await pixels() }
  const next = draw()
  const moved = await pixels()
  const steady = draw()
  const rowCharges = charges.filter((change) => change === 6144).length
  releaseFigure3D(own, 'bird')
  const released = bytes() - before
  separate = true
  registerFigure3D(own, 'bird', mesh, rig)
  registerFigure3D(own, 'mist', cloud, rig)
  draw()
  const { owner } = await stage.readTargets3D()
  const owners = [...new Set(owner)].toSorted()
  stage.release()
  // Compare first frames so temporal history and adaptive exposure are identical.
  async function firstFrame(region?: number) {
    const context = createSimulationHost()
    const renderer = await open(context, makePipeline())
    renderer.limitPixelRatio(1)
    registerFigure3D(
      context,
      'bird',
      region === undefined ? mesh : { ...mesh, regions: new Uint8Array([0, region, region]) },
      rig,
    )
    registerFigure3D(
      context,
      'mist',
      region === undefined ? cloud : { ...cloud, regions: new Uint8Array([region]) },
      rig,
    )
    renderer.draw(game, newState(game, { players: 1, seed: 1 }, context))
    const targets = await renderer.readTargets3D()
    if (
      renderer.rendererName3D() !== stage.rendererName3D() ||
      !targets.owner.includes(28) ||
      !targets.owner.includes(29)
    )
      throw Error('Expected the mesh and cloud on the selected backend.')
    renderer.release()
    return targets
  }
  const plain = await firstFrame()
  const identical = [await firstFrame(0), await firstFrame(255)].map((result) =>
    (['owner', 'depth', 'colour'] as const).every(
      (key) => plain[key].length === result[key].length && plain[key].every((value, i) => value === result[key][i]),
    ),
  )
  return {
    backend: stage.rendererName3D(),
    refusals,
    registered,
    first,
    original,
    pending,
    next,
    moved,
    steady,
    rowCharges,
    attributes,
    released,
    owners,
    identical,
    closed: bytes(),
  }
}
Object.assign(window, { exerciseLive: exercise })
export type ExerciseLive = typeof exercise
