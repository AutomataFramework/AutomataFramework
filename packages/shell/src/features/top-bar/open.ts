import { createFullscreen, fullscreenPart } from '../page/fullscreen.ts'
import { openTopBar } from './top-bar.ts'
export function placeTopBar(
  root: HTMLElement,
  box: HTMLElement,
  strip: HTMLElement | undefined,
  topBar: { source?: string | undefined } | undefined,
  settings: {
    get(key: 'mute'): boolean
    set(key: 'mute', value: boolean): void
    subscribe(fn: (value: { mute: boolean }) => void): () => void
  },
  words: { word(key: string): string },
) {
  let barHeight = 0
  if (topBar) {
    // The bar's Full screen takes the bar with the game (and a strip placed outside it), so Mute and the way back stay.
    const pageFullscreen = createFullscreen(fullscreenPart(root, strip))
    const bar = openTopBar({
      root,
      source: topBar.source,
      fullscreen: pageFullscreen,
      muted: {
        get: () => settings.get('mute'),
        subscribe: (listener) => settings.subscribe((all) => listener(all.mute)),
      },
      setMuted: (on) => settings.set('mute', on),
      word: (name) => words.word(name),
      languageChanged: (listener) => settings.subscribe(() => listener()),
    })
    barHeight = bar.height
    box.style.top = `${bar.height}px`
  }
  return barHeight
}
