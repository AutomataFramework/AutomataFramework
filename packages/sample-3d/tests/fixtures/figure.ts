import { createContext, provide, release, loadGame, recordPlay, replayPlay, type Result } from '@automataframework/core'
import { loadFigures3D, giveFigures3D, pose3D } from '@automataframework/3d/scene'
import { loadPhysics3D } from '@automataframework/physics'
import { shellKinds } from '../../../shell/src/kinds.ts'
import { extensions } from '../../src/features/settings/settings.ts'
import { readYard } from '../../src/features/view/read.ts'
import { engineFor, openRenderer, gameFromPlan, drawFrame } from '@automataframework/core'
import { render3D } from '@automataframework/3d'
import { lanternYard } from '../../src/game.ts'

function checked<Value>(result: Result<Value>) {
  if (!result.ok) throw new Error(JSON.stringify(result.problems))
  return result.value
}
export async function loadYard(read: (path: string) => Promise<Uint8Array>) {
  const own = createContext()
  const game = lanternYard(await loadPhysics3D())
  const { plan } = await engineFor(game).build({ content: null })
  const content = checked(
    await loadGame(async (path) => new TextDecoder().decode(await read(path)), own, {
      extensions,
      kinds: { ...Object.fromEntries(plan.kinds), ...shellKinds },
    }),
  )
  const figures = checked(await loadFigures3D(content.manifest, read))
  giveFigures3D(figures, own)
  return { own, content, figures, game, plan }
}
export async function replay(url: string, play: Parameters<typeof replayPlay>[1]) {
  const { own, game } = await loadYard(async (path) => new Uint8Array(await (await fetch(url + path)).arrayBuffer()))
  try {
    return provide(own, () => replayPlay(game, play).hash)
  } finally {
    release(own)
  }
}
async function picture() {
  const { own, content, game, plan } = await loadYard(
    async (path) => new Uint8Array(await (await fetch(path)).arrayBuffer()),
  )
  const renderer = await provide(own, () =>
    openRenderer(plan, {
      manifest: content.manifest,
      parent: document.body,
      pixelArt: true,
      read: readYard,
    }),
  )
  const stage = renderer.shared(render3D)
  const active = gameFromPlan(game, plan, renderer)
  stage.fit(innerWidth, innerHeight)
  const play = provide(own, () => {
    const recording = recordPlay(active, { players: 1, seed: 17 })
    for (let tick = 0; tick < 18; tick++) recording.push([{ down: [], sticks: { move: [0, -1] } }])
    for (let tick = 0; tick < 59; tick++) recording.push([{ down: [], sticks: {} }])
    const state = recording.push([{ down: [], sticks: {} }])
    if (!state.world.queryFirst(pose3D)) throw new Error('Missing keeper')
    drawFrame(active, state)
    return recording.finish()
  })
  const { width, height, owner } = await stage.readTargets3D()
  const pixels: number[] = []
  owner.forEach((value, index) => {
    if (value === 82) pixels.push(index)
  })
  return { backend: stage.rendererName3D(), play, width, height, pixels }
}
declare global {
  interface Window {
    keeperPicture: Awaited<ReturnType<typeof picture>>
  }
}
if (typeof window !== 'undefined') window.keeperPicture = await picture()
