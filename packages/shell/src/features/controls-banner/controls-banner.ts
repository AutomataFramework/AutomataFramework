// The controls banner: a strip under the game, for a game shown on a web page such as an example, that says how to
// play with the device in the player's hands on the screen they are on. It sits outside the game's box, so it never
// covers the game, and its height is fixed, so the game never resizes while it runs.
import { mount } from 'svelte'
import { type ReadableAtom, atom, computed } from 'nanostores'
import type { Device } from '../device/device.ts'
import type { Host, View } from '../host/host.ts'
import ControlsBanner from './ControlsBanner.svelte'
import { layoutOf, placeOf } from './hints.ts'

/** The strip's own page part, made first, so the device watcher and the remap can be told to ignore what lands on it. */
export function bannerHolder(): { holder: HTMLElement; onStrip(event: Event): boolean } {
  const holder = document.createElement('div')
  holder.className = 'automata-controls-holder'
  return { holder, onStrip: (event) => event.target instanceof Node && holder.contains(event.target) }
}

/**
 * Puts the strip at the bottom of `root` and lifts the game's box above it, or leaves no strip while the game would
 * be too small with it. The room is measured where the box really sits: the window when `root` is the page's body.
 */
export function openControlsBanner(parts: {
  holder: HTMLElement
  root: HTMLElement
  box: HTMLElement
  barHeight: number
  host: Host
  device: ReadableAtom<Device>
  view: ReadableAtom<View>
  startsInPlay: boolean
  /** True when the flow gives the place now a `back`. */
  flowBack(): boolean
}): void {
  const { holder, root, box, host } = parts
  const body = root === document.body
  holder.style.cssText = `position:${body ? 'fixed' : 'absolute'};left:0;right:0;bottom:0;z-index:20`
  root.append(holder)
  const height = atom(96)
  const fit = (): void => {
    const width = body ? document.documentElement.clientWidth : root.clientWidth
    const room = (body ? document.documentElement.clientHeight : root.clientHeight) - parts.barHeight
    const layout = layoutOf(width, room)
    holder.hidden = !layout.shown
    height.set(layout.height)
    box.style.bottom = `${layout.shown ? layout.height : 0}px`
  }
  if (body) window.addEventListener('resize', fit)
  else new ResizeObserver(fit).observe(root)
  fit()
  const place = computed(
    [parts.view, host.capturing, host.parts.dialog, host.sideways.asking, host.canSkip],
    (view, capturing, dialog, sideways, canSkip) =>
      placeOf({
        view,
        capturing,
        dialog: dialog !== null || sideways,
        startsInPlay: parts.startsInPlay,
        flowBack: parts.flowBack(),
        canSkip,
      }),
  )
  mount(ControlsBanner, { target: holder, props: { host, device: parts.device, place, height } })
}
