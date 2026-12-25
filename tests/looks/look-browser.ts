import { fixtureStage } from '../../packages/3d/tests/lib/stage.ts'
import { modernPipeline3D as modernLook3D } from '../../packages/3d/src/modern/look/look.ts'
import { vintagePipeline3D as vintageLook3D } from '../../packages/3d/src/vintage/look/look.ts'
import {
  setMotion,
  createSimulationHost,
  hashState,
  newState,
  loadGame,
  engineFor,
  gameFromPlan,
  openRenderer,
  drawFrame,
} from '../../packages/core/src/index.ts'
import { modernLook3D as modernDefinition } from '../../packages/3d/src/modern.ts'
import { vintageLook3D as vintageDefinition } from '../../packages/3d/src/vintage.ts'
import { module3D, render3D, type FrameTargets3D } from '../../packages/3d/src/index.ts'
import { pose3D } from '../../packages/3d/src/scene.ts'
import { loadPhysics3D } from '../../packages/physics/src/index.ts'
import { vintageBox3D } from '../../packages/3d/src/vintage.ts'

import { settings } from '../../packages/3d/tests/features/figures/game.ts'
import { game } from '../../packages/3d/tests/features/frame-pipeline/scene.ts'
import { allocation } from '../../packages/3d/tests/features/frame-pipeline/allocation.ts'
import { createFeel } from '../../packages/shell/src/feedback/feel/feel.ts'
import { shellKinds } from '../../packages/shell/src/kinds.ts'
import { lanternYard } from '../../packages/sample-3d/src/game.ts'
import { extensions } from '../../packages/sample-3d/src/features/settings/settings.ts'
import { record, replay } from './recording.ts'

const read = async (path: string) => (await fetch(path)).blob()
const parent = document.body
export async function walk() {
  const own = createSimulationHost()
  const source = lanternYard(await loadPhysics3D())
  const modules = source.modules!.map((entry) =>
    entry.name === '3d' ? module3D({ looks: [modernDefinition(), vintageDefinition()], look: 'vintage' }) : entry,
  )
  const definition = { ...source, modules }
  const { plan } = await engineFor(definition).build({ content: null })
  const loaded = await loadGame(async (path) => (await read(path)).text(), own, {
    extensions,
    kinds: { ...Object.fromEntries(plan.kinds), ...shellKinds },
  })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  const renderer = await openRenderer(plan, { host: own, parent, manifest: loaded.value.manifest, read })
  const stage = renderer.shared(render3D)
  const yard = gameFromPlan(definition, plan, renderer)
  if (stage.rendererName3D() !== 'webgpu') throw Error('Higher tiers need WebGPU')
  stage.fit(160, 90)
  try {
    const { play, hashes } = record(yard, own)
    const runs = replay(yard, own, play, (state, name, tier) => {
      stage.look(name)
      if (name === 'vintage') stage.setLook3D({ hybridScreen: true })
      stage.quality(tier)
      drawFrame(yard, state)
    })
    return { hashes, runs }
  } finally {
    plan.destroy()
    own.destroy()
  }
}

export async function switchFrames() {
  WebGL2RenderingContext.prototype.getExtension = () => {
    throw Error('Unexpected extension')
  }
  const native = await allocation()
  const own = createSimulationHost()
  let time = 0
  const vintage = vintageLook3D({ time: () => time })
  const modern = modernLook3D({ film: { manualEV100: 14 } })
  let opens = 0
  for (const adapter of [modern, vintage]) {
    const originalOpen = adapter.open
    adapter.open = (...args) => {
      opens++
      originalOpen(...args)
    }
  }
  const alone = fixtureStage({ looks: [vintage], look: 'modern' }, own)
  const missing = await alone({ parent, manifest: settings, pixelArt: false, read }).then(
    (stage) => {
      stage.release()
      return ''
    },
    (error: Error) => error.message,
  )
  const wall = vintageBox3D('brick', { x: 0, y: 1, z: -0.65 }, { x: 10, y: 6, z: 0.1 }, 4302)
  const scene = { meshes: [wall] }
  let active: FrameTargets3D
  const open = fixtureStage(
    {
      looks: [vintage, modern],
      scene,
      hooks: {
        beforePresent(targets) {
          active = targets
        },
      },
    },
    own,
  )
  const stage = await open({ parent, manifest: { ...settings, look3D: 'vintage' }, pixelArt: false, read })
  const state = newState(game, { players: 1, seed: 42 }, own)
  const entity = state.world.queryFirst(pose3D)!
  stage.quality(1)
  const copy = document.createElement('canvas')
  const canvas = copy.getContext('2d')!
  function pixels() {
    stage.draw(game, state)
    canvas.drawImage(stage.canvas, 0, 0, copy.width, copy.height)
    return canvas.getImageData(0, 0, copy.width, copy.height).data.reduce((sum, value) => sum + value, 0)
  }
  async function frame(name: 'modern' | 'vintage') {
    stage.setLook3D(name)
    const colour = pixels()
    const count = opens
    stage.setLook({
      filters: [{ id: 'grade', name: 'grade', settings: { vignette: 0.4, grain: 1, sharpness: 0.5 }, on: true }],
    })
    pixels()
    stage.setLook({ filters: [{ id: 'grade', name: 'grade', settings: { sharpness: 0 }, on: true }] })
    pixels()
    if (opens !== count) throw Error('A grade edit reopened the pipeline.')
    const targets = name === 'vintage' ? vintage.targets() : modern.targets()
    if (targets !== active || entity !== state.world.queryFirst(pose3D) || scene.meshes[0] !== wall)
      throw Error('Changed scene or stale targets')
    const result = await targets.read()
    const owners = [82, 4302].map((id) => {
      const i = result.owner.indexOf(id)
      return { id: result.owner[i], depth: result.depth[i], alpha: result.colour[4 * i + 3] }
    })
    return {
      colour,
      owners,
      format: [targets.colour, targets.depth, targets.owner],
      hash: hashState(state),
      point: stage.project3D({ x: 0.5, y: 1, z: 0 }),
      bytes: stage.gpuBytes3D(),
    }
  }
  const frames = [await frame('vintage'), await frame('modern'), await frame('vintage'), await frame('modern')]
  const water = { bounds: [-2, -0.5, 2, 3] as [number, number, number, number], height: 0.25 }
  stage.setLook3D({ atmosphere: 'day' })
  await modern.update({ water, film: { manualEV100: 14 } })
  const day = pixels()
  const original = modern.targets()
  await modern.update({ water: { ...water, height: 0.6 } })
  const raised = pixels()
  stage.setLook3D({ atmosphere: 'night' })
  const night = pixels()
  await modern.update({ points: [{ position3D: { x: 1, y: 1, z: 1 }, range: 5, colour: [1, 0.5, 0.2], lumens: 1200 }] })
  const lit = pixels()
  if (original !== modern.targets()) throw Error('Live edits replaced the render targets')
  stage.setLook3D({ atmosphere: 'day' })
  await modern.update({ points: [], water: undefined })
  stage.quality(2)
  function motion(less: boolean) {
    setMotion(less ? 1 : 0, own)
    const samples = []
    for (const name of ['modern', 'vintage']) {
      stage.look(name)
      stage.setLook({ filters: [{ id: 'grade', name: 'grade', settings: { grain: 1, vignette: 0.2 }, on: true }] })
      if (name === 'vintage') stage.setLook3D({ hybridScreen: true })
      time = 0
      void modern.update({ film: { time, manualEV100: 14 } })
      pixels()
      const before = pixels()
      if (name === 'modern') {
        const feel = createFeel()
        feel.add([{ type: 'shake', strength: 1 }], 0)
        const shake = feel.frame(0, 0, { motion: 0, shakeStrength: 100, hitFlash: true }, stage.shakesItself?.())
        if (shake.x !== (less ? 0 : 8)) throw Error('Unexpected camera shake')
      }
      time = 0.321
      void modern.update({ film: { time, manualEV100: 14 } })
      samples.push([before, pixels()])
    }
    return samples
  }
  const moving = motion(false)
  const still = motion(true)
  stage.release()
  own.destroy()
  return { missing, frames, native, moving, still, edits: [day, raised, night, lit], closed: stage.gpuBytes3D() }
}
