import { type State, cutsceneView } from '@automataframework/core'
import { atom } from 'nanostores'

/** What the screen shows around a 3D game's play: the cutscene's caption and described sound, and the objective. */
export type Scene = { playing: boolean; caption: string; described: string; objective: string }
const none: Scene = { playing: false, caption: '', described: '', objective: '' }

/**
 * Keeps what the cutscene layer shows in step with the game (Observer: the screens read the store). `read` runs after
 * each frame; the store changes only when the words do, so the screens draw again only then.
 */
export function createScene() {
  const scene = atom<Scene>(none)
  return {
    scene,
    read(state: State<unknown>): void {
      const view = cutsceneView(state)
      const next: Scene = {
        playing: view !== null,
        caption: view?.caption ?? '',
        described: view?.described ?? '',
        objective: state.objective ?? '',
      }
      const last = scene.get()
      if (Object.keys(next).some((k) => next[k as keyof Scene] !== last[k as keyof Scene])) scene.set(next)
    },
  }
}
