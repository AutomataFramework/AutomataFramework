import { createContext, provide, release, loadGame, recordPlay, replayPlay, type Result } from '@automataframework/core'
import { loadFigures3D, giveFigures3D, pose3D } from '@automataframework/3d/scene'
import { loadPhysics3D } from '@automataframework/physics'
import { shellKinds } from '../../../shell/src/kinds.ts'
import { extensions } from '../../src/features/settings/settings.ts'
import { openYard } from '../../src/features/view/stage.ts'
import { lanternYard } from '../../src/game.ts'

function checked<Value>(result: Result<Value>) {
  if (!result.ok) throw new Error(JSON.stringify(result.problems))
  return result.value
}
export async function loadYard(read: (path: string) => Promise<Uint8Array>) {
  const own = createContext()
  const content = checked(
    await loadGame(async (path) => new TextDecoder().decode(await read(path)), own, { extensions, kinds: shellKinds }),
  )
  const figures = checked(await loadFigures3D(content.manifest, read))
  giveFigures3D(figures, own)
  return { own, content, figures, game: lanternYard(await loadPhysics3D()) }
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
  const { own, content, game } = await loadYard(async (path) => new Uint8Array(await (await fetch(path)).arrayBuffer()))
  const stage = await provide(own, () =>
    openYard({
      manifest: content.manifest,
      parent: document.body,
      pixelArt: true,
      read: async (path) => (await fetch(path)).blob(),
    }),
  )
  stage.fit(innerWidth, innerHeight)
  const play = provide(own, () => {
    const recording = recordPlay(game, { players: 1, seed: 17 })
    for (let tick = 0; tick < 18; tick++) recording.push([{ down: [], sticks: { move: [0, -1] } }])
    for (let tick = 0; tick < 59; tick++) recording.push([{ down: [], sticks: {} }])
    const state = recording.push([{ down: [], sticks: {} }])
    if (!state.world.queryFirst(pose3D)) throw new Error('Missing keeper')
    stage.draw(game, state)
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
