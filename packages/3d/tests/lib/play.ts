import { type Game, type Manifest, createContext, newState, step, provide, release } from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { fixtureStage } from './stage.ts'

export async function playFixture<GameState>(
  game: Game<GameState>,
  options: { manifest: Manifest; parent?: HTMLElement; canvas?: HTMLCanvasElement },
) {
  const own = createContext()
  const parent = options.parent ?? document.body
  const open = fixtureStage()
  const stage = await provide(own, () =>
    open({
      ...options,
      parent,
      pixelArt: false,
      read: (path) =>
        fetch(path).then((response) => {
          if (!response.ok) throw new Error(path)
          return response.blob()
        }),
    }),
  ).catch((error: unknown) => {
    parent.append(String(error instanceof Error ? error.message : error))
    throw error
  })
  let state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  const given = options.canvas?.getBoundingClientRect()
  const fit = () =>
    stage.fit(given?.width ?? (parent.clientWidth || innerWidth), given?.height ?? (parent.clientHeight || innerHeight))
  fit()
  window.addEventListener('resize', fit)
  const draw = () => stage.draw(game, state)
  draw()
  const loop = startLoop({
    step() {
      state = provide(own, () => step(game, state, []))
    },
    draw,
    onError: (error) => globalThis.reportError(error),
  })
  const api = {
    ...stage,
    ...loop,
    drawNow: draw,
    release() {
      loop.pause()
      window.removeEventListener('resize', fit)
      stage.release()
      release(own)
    },
  }
  Object.assign(window, { __automata3D: api })
  return api
}
