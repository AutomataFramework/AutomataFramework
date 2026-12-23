import { type SimulationHost, episodeLoaded, loadEpisode } from '@automataframework/core'
import { unmount } from 'svelte'
import type { EpisodeOptions } from '../play/run.ts'
import { createLoading } from '../loading/loading.ts'
import { showLoading } from '../loading/show.ts'
import { readText, say } from './page.ts'

export function episodeReader(
  own: SimulationHost,
  root: HTMLElement,
  box: HTMLElement,
  holder: HTMLElement,
  dress: (wait: ReturnType<typeof createLoading>, episode: string, save?: () => string) => void,
): NonNullable<EpisodeOptions['readEpisode']> {
  const quietReads = new Set<string>()
  return async function readEpisode(episode, quietly = false, save) {
    const readIt = () => loadEpisode(readText, episode, own)
    if (quietly) {
      quietReads.add(episode)
      return readIt().finally(() => quietReads.delete(episode))
    }
    if (episodeLoaded(episode, own)) return readIt()
    const wait = createLoading()
    dress(wait, episode, save)
    const over = document.createElement('div')
    over.style.cssText = holder.style.cssText
    box.append(over)
    const screen = showLoading(over, wait)
    // A press during a quiet read shares it. If it failed, try once more.
    const shared = quietReads.has(episode)
    let done = await readIt()
    if (!done.ok && shared) done = await readIt()
    void unmount(screen)
    over.remove()
    if (!done.ok) say(root, done.problems)
    return done
  }
}
