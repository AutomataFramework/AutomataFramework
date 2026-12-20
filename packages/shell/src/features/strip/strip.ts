// The controls banner: a strip under the game, for a game shown on a web page such as an example, that says how to
// play with the device in the player's hands on the screen they are on. It sits outside the game's box, so it never
// covers the game, and its height is fixed, so the game never resizes while it runs.
import { mount } from 'svelte'
import { type ReadableAtom, atom, computed } from 'nanostores'
import type { Device } from '../device/device.ts'
import type { PageFile } from '../formats/formats.ts'
import { needsTurning } from '../page/sideways.ts'
import type { Host, View } from '../host/host.ts'
import ControlsBanner from '../controls-banner/ControlsBanner.svelte'
import { asksFirst, layoutOf, placeOf } from '../banner-hints/hints.ts'

/** The strip's own page part, made first, so the device watcher and the remap can be told to ignore what lands on it. */
export function bannerHolder(): { holder: HTMLElement; onStrip(event: Event): boolean } {
  const holder = document.createElement('div')
  holder.className = 'automata-controls-holder'
  return { holder, onStrip: (event) => event.target instanceof Node && holder.contains(event.target) }
}

/**
 * Puts the strip at the bottom of `root` and lifts the game's box above it, or leaves no strip while the game would
 * be too small with it. The room is measured where the box really sits: the window when `root` is the page's body.
 * A game that names a place (`into`) has the strip there instead: it takes no room from the box, so it always shows.
 */
export function openControlsBanner(parts: {
  holder: HTMLElement
  root: HTMLElement
  /** Where the game wants the strip, from `StartOptions.strip`; the bottom of `root` when not given. */
  into: HTMLElement | undefined
  box: HTMLElement
  barHeight: number
  turning: ReadableAtom<boolean>
  host: Host
  device: ReadableAtom<Device>
  view: ReadableAtom<View>
  /** True when the flow gives the place now a `back`. */
  flowBack(): boolean
  /** The page file and the game's start and size: whether play or a question comes before the first screen. */
  game: { page: Partial<PageFile>; manifest: { start?: string; size: readonly [number, number] } }
}): void {
  const { holder, root, box, host, into } = parts
  // At the bottom of the whole page the strip is measured by the window; anywhere else, by the part it is in.
  const body = root === document.body && !into
  if (into) into.append(holder)
  else {
    holder.style.cssText = `position:${body ? 'fixed' : 'absolute'};left:0;right:0;bottom:0;z-index:20`
    root.append(holder)
  }
  const height = atom(96)
  const resized = atom(0)
  const fit = (): void => {
    resized.set(resized.get() + 1)
    const sized = into ?? (body ? document.documentElement : root)
    const room = into ? Number.POSITIVE_INFINITY : sized.clientHeight - parts.barHeight
    const layout = layoutOf(sized.clientWidth, room)
    holder.hidden = !layout.shown
    height.set(layout.height)
    if (!into) box.style.bottom = `${layout.shown ? layout.height : 0}px`
  }
  if (body) window.addEventListener('resize', fit)
  else new ResizeObserver(fit).observe(into ?? root)
  fit()
  const { page, manifest } = parts.game
  const coarse = globalThis.matchMedia?.('(pointer: coarse)').matches === true
  const turned = (): boolean => needsTurning(manifest, { width: innerWidth, height: innerHeight, coarse })
  const place = computed(
    [
      parts.view,
      host.capturing,
      host.parts.dialog,
      host.sideways.asking,
      parts.turning,
      host.canSkip,
      host.settings,
      host.focusKind,
      host.film.saving,
      resized,
    ],
    (view, capturing, dialog, sideways, turning, canSkip, settings, focus, saving) =>
      placeOf({
        view,
        capturing,
        dialog: dialog !== null || sideways || turning,
        startsInPlay: manifest.start === 'play',
        questionFirst: asksFirst(settings, host.languages.length, page, turned()),
        flowBack: parts.flowBack(),
        canSkip,
        focus,
        saving: saving !== null,
      }),
  )
  // Before the first press ("Tap to try" over the game), the hint floats in a bar in the box (D7).
  const covered = (): boolean => box.querySelector('.automata-press-to-start') !== null
  const waiting = atom(covered())
  const cover = new MutationObserver(() => waiting.set(covered()))
  cover.observe(box, { childList: true })
  waiting.listen((now) => void (now || cover.disconnect()))
  mount(ControlsBanner, { target: holder, props: { host, device: parts.device, place, height, box, waiting } })
}
