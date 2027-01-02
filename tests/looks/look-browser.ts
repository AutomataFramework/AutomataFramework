import { lantern } from '../../packages/3d/src/light/lamps.ts'
import { vintageBox } from '../../packages/examples-3d/shared/src/room.ts'
import { recordPageExtensions } from '../lib/three-extensions.ts'
import { fixtureStage } from '../../packages/3d/tests/lib/stage.ts'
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
import { createLook, extendLook, modern as modernPreset, vintage as vintagePreset } from '../../packages/3d/src/look.ts'

import { module3D, render, type FrameTargets } from '../../packages/3d/src/index.ts'
import { pose } from '../../packages/3d/src/scene.ts'
import { loadPhysics3D } from '../../packages/physics/src/index.ts'

import { settings } from '../../packages/3d/tests/features/figures/game.ts'
import { game } from '../../packages/3d/tests/features/frame-pipeline/scene.ts'
import { allocation } from '../../packages/3d/tests/features/frame-pipeline/allocation.ts'
import { createFeelDisplay } from '../../packages/shell/src/feedback/feel/feel.ts'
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
    entry.name === '3d'
      ? module3D({ looks: [createLook(modernPreset), createLook(vintagePreset)], look: 'vintage' })
      : entry,
  )
  const definition = { ...source, modules }
  const { plan } = await engineFor(definition).build({ content: null })
  const loaded = await loadGame(async (path) => (await read(path)).text(), own, {
    extensions,
    kinds: { ...Object.fromEntries(plan.kinds), ...shellKinds },
  })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  const renderer = await openRenderer(plan, { host: own, parent, manifest: loaded.value.manifest, read })
  const stage = renderer.shared(render)
  const yard = gameFromPlan(definition, plan, renderer)
  if (stage.rendererName3D() !== 'webgpu') throw Error('Higher tiers need WebGPU')
  stage.fit(160, 90)
  try {
    const { play, hashes } = record(yard, own)
    const runs = replay(yard, own, play, (state, name, tier) => {
      stage.look(name)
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
  recordPageExtensions()
  const native = await allocation()
  const own = createSimulationHost()
  let time = 0
  let modern!: import('../../packages/3d/src/look.ts').LookControls
  const vintage = createLook(vintagePreset, { time: () => time })
  const physical = createLook(modernPreset, {
    film: { manualEV100: 14 },
    ready(value) {
      modern = value
    },
  })
  let opens = 0
  for (const definition of [physical, vintage]) {
    const build = definition.nodes
    definition.nodes = (...args) => {
      opens++
      return build(...args)
    }
  }
  const retroOnly = extendLook(vintage, { name: 'retro-only', start: vintagePreset })
  const alone = fixtureStage({ looks: [retroOnly], look: 'modern' }, own)
  const missingStage = await alone({ parent, manifest: settings, pixelArt: false, read })
  const missing = missingStage.lowered()
  missingStage.release()
  const wall = vintageBox('brick', { x: 0, y: 1, z: -0.65 }, { x: 10, y: 6, z: 0.1 }, 4302)
  const scene = { meshes: [wall] }
  let active: FrameTargets
  const open = fixtureStage(
    {
      looks: [vintage, physical],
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
  const entity = state.world.queryFirst(pose)!
  stage.quality(1)
  const copy = document.createElement('canvas')
  const canvas = copy.getContext('2d')!
  async function pixels() {
    // A canvas snapshot can be reused until the next presentation.
    await new Promise(requestAnimationFrame)
    stage.draw(game, state)
    canvas.drawImage(stage.canvas, 0, 0, copy.width, copy.height)
    return canvas.getImageData(0, 0, copy.width, copy.height).data.reduce((sum, value) => sum + value, 0)
  }
  async function frame(name: 'modern' | 'vintage') {
    stage.setLook3D(name)
    const colour = await pixels()
    const count = opens
    stage.setLook({
      filters: [{ id: 'grade', name: 'grade', settings: { vignette: 0.4, grain: 1, sharpness: 0.5 }, on: true }],
    })
    stage.draw(game, state)
    stage.setLook({ filters: [{ id: 'grade', name: 'grade', settings: { sharpness: 0 }, on: true }] })
    stage.draw(game, state)
    if (opens !== count) throw Error('A grade edit reopened the pipeline.')
    const targets = modern.targets()
    if (targets !== active || entity !== state.world.queryFirst(pose) || scene.meshes[0] !== wall)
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
  const day = await pixels()
  const original = modern.targets()
  await modern.update({ water: { ...water, height: 0.6 } })
  const raised = await pixels()
  stage.setLook3D({ atmosphere: 'night' })
  const night = await pixels()
  await modern.update({ lamps: [lantern({ x: 1, y: 1, z: 1 }, 'none', 1200, 5, [1, 0.5, 0.2])] })
  const lit = await pixels()
  if (original !== modern.targets()) throw Error('Live edits replaced the render targets')
  stage.setLook3D({ atmosphere: 'day' })
  await modern.update({ lamps: [], water: undefined })
  stage.quality(2)
  async function sampleMotion(name: 'modern' | 'vintage') {
    stage.look(name)
    stage.setLook({ filters: [{ id: 'grade', name: 'grade', settings: { grain: 1, vignette: 0.2 }, on: true }] })
    time = 0
    await modern.update({ film: { time, manualEV100: 14 } })
    stage.draw(game, state)
    const before = await pixels()
    if (name === 'modern') {
      const feel = createFeelDisplay()
      feel.add([{ type: 'shake', strength: 1 }], 0, 0)
      const shake = feel.frame(0, 1, { motion: 0, shakeStrength: 100, hitFlash: true }, stage.shakesItself?.())
      if (!stage.shakesItself?.() || shake.running || shake.x || shake.y) throw Error('The shell shook a 3D stage')
    }
    time = 0.321
    await modern.update({ film: { time, manualEV100: 14 } })
    return [before, await pixels()]
  }
  async function motion(less: boolean) {
    setMotion(less ? 1 : 0, own)
    return [await sampleMotion('modern'), await sampleMotion('vintage')]
  }
  const moving = await motion(false)
  const still = await motion(true)
  stage.release()
  own.destroy()
  return { missing, frames, native, moving, still, edits: [day, raised, night, lit], closed: stage.gpuBytes3D() }
}
