import { clamp, secondOrderState, stepSecondOrder } from '@automataframework/core'
import { meterFill, responseFrames, settled } from '../lib/response.ts'
import { animate } from 'animejs/animation'
import { cubicBezier, linear, steps } from 'animejs/easings'
import { type WAAPIAnimation, waapi } from 'animejs/waapi'

/** How far along a move looks, from how far along its time is (both 0 to 1). */
type EasingFunction = (time: number) => number

/**
 * Every move of a shell part, all on anime.js (the stack's animation library; CSS keeps only what does not move):
 * the splash fading in and its logo growing in, a card coming in (a sheet rising on a narrow stage, a card growing on a
 * wide one), the dim behind it fading in, and a pop-up or notice growing in.
 */
export type Move = 'fade' | 'logo' | 'card' | 'scrim' | 'pop'

/** Glides a part's opacity to `to` at full motion; with any Less motion it is there at once. */
export function fadeTo(node: HTMLElement, to: number): void {
  const { motion, fadeOnly } = motionOf(node)
  if (motion < 1 || fadeOnly) {
    node.style.opacity = String(to)
    return
  }
  animate(node, { opacity: to, duration: milliseconds.fade * 2, ease: easeOf('ease') })
}

/** How long each move takes at full motion, in milliseconds. A card is a sheet under 600 px and quicker above it. */
const milliseconds = { fade: 300, logo: 600, sheet: 460, card: 320, scrim: 240, pop: 260, press: 140, knob: 160 }
/** The stage width (px) from which a card is a centred card, not a bottom sheet. */
const wide = 600

/**
 * An Adapter: a CSS easing (`cubic-bezier(...)`, `steps(n)` or `ease`) as anime.js's own, so a theme's ease means the
 * same in every move. Anything else runs at an even pace.
 */
export function easeOf(css: string): EasingFunction {
  const text = css.trim()
  const count = /^steps\((\d+)\)$/.exec(text)
  if (count) return steps(Number(count[1]))
  const curve = /^cubic-bezier\(([^)]*)\)$/.exec(text)?.[1] ?? (text === 'ease' ? '.25,.1,.25,1' : undefined)
  // An empty part is not a number: `Number('')` would read it as 0.
  const [a, b, c, d, ...more] = curve?.split(',').map((part) => (part.trim() === '' ? Number.NaN : Number(part))) ?? []
  if (a === undefined || b === undefined || c === undefined || d === undefined || more.length > 0) return linear()
  if ([a, b, c, d].some(Number.isNaN)) return linear()
  return cubicBezier(a, b, c, d)
}

/**
 * How much the player wants things to move (a Strategy read from Less motion): `--mo` is 1, 0.4 or 0, and Less motion
 * 1 (the `motion-1` class) turns every growing or rising move into a fade.
 */
function motionOf(node: HTMLElement): { motion: number; fadeOnly: boolean } {
  const motion = Number.parseFloat(getComputedStyle(node).getPropertyValue('--mo'))
  return { motion: motion > 0 ? motion : 0, fadeOnly: node.closest('.motion-1') !== null }
}

const stageWidth = (node: HTMLElement): number =>
  (node.closest('.automata-shell') as HTMLElement | null)?.clientWidth ?? 0
const easeVar = (node: HTMLElement, name: string): EasingFunction =>
  easeOf(getComputedStyle(node).getPropertyValue(name) || 'ease')

/**
 * A Svelte action: `use:enter={'card'}`. How long it takes is scaled by `--mo` (Less motion: 1, 0.4 or 0); at 0 nothing
 * moves. The splash and its logo run on anime.js's own engine; the others run as Web Animations through anime.js, so
 * a test can wait until the screen stands still. When a move ends it leaves no style behind: the part is where the
 * CSS has it.
 */
export function enter(node: HTMLElement, move: Move): { destroy(): void } {
  const { motion, fadeOnly } = motionOf(node)
  if (motion === 0) return { destroy: () => {} }
  if (move === 'fade' || move === 'logo') {
    const animation = animate(node, {
      opacity: { from: 0 },
      ...(move === 'fade' || fadeOnly ? {} : { scale: { from: 0.92 } }),
      duration: milliseconds[move] * motion,
      ease: easeOf(move === 'logo' ? getComputedStyle(node).getPropertyValue('--ease-logo') : 'ease'),
      onComplete: (self) => void self.revert(),
    })
    return { destroy: () => void animation.revert() }
  }
  // The panel that moves the on-screen controls sits at the top, so it grows in on any stage.
  const sheet = move === 'card' && stageWidth(node) < wide && !node.classList.contains('panel')
  const grows = move === 'pop' || (move === 'card' && !sheet)
  const shape = fadeOnly || move === 'scrim' ? {} : { transform: [grows ? 'scale(0.92)' : 'translateY(45%)', 'none'] }
  const time = move === 'card' ? (sheet ? milliseconds.sheet : milliseconds.card) : milliseconds[move]
  const animation = waapi.animate(node, {
    opacity: [0, 1],
    ...shape,
    duration: time * motion,
    ease: move === 'scrim' ? easeOf('linear') : easeVar(node, '--ease-card'),
    onComplete: settle,
  })
  return { destroy: () => void animation.revert() }
}

/** A finished move gives the part back its own inline style; anime.js would otherwise write in its last frame. */
const settle = (animation: WAAPIAnimation): void => void animation.revert()
/** One part's ongoing move, so the next starts from where it is now instead of jumping. */
const moving = new WeakMap<Element, WAAPIAnimation>()
const slide = (node: HTMLElement, frames: Record<string, string[]>, time: number): void =>
  void moving.set(node, waapi.animate(node, { ...frames, duration: time, ease: easeOf('ease'), onComplete: settle }))

export function stopMove(node: HTMLElement) {
  moving.get(node)?.revert()
  moving.delete(node)
}

/**
 * Moves a part from where it is now to where its style puts it (a press, a hover, a knob), on anime.js, so nothing is
 * left running once it is there; at Less motion 2 it is there at once. `transform` is the part's new inline transform,
 * or undefined when its CSS already places it.
 */
function moveTo(node: HTMLElement, from: string, transform: string | undefined, time: number): void {
  stopMove(node)
  if (transform !== undefined) node.style.transform = transform
  const { motion } = motionOf(node)
  const to = getComputedStyle(node).transform
  if (motion === 0 || from === to) return
  slide(node, { transform: [from, to] }, time * motion)
}

/** The button a pointer event is about, unless the pointer only moved between the parts of that same button. */
function button(event: Event): HTMLElement | null {
  const found = event.target instanceof Element ? event.target.closest<HTMLElement>('button.item') : null
  const other = (event as PointerEvent).relatedTarget
  return found && other instanceof Node && found.contains(other) && event.type !== 'pointerdown' ? null : found
}

/** Presses or lets go of a button: it moves to its new size. */
function set(node: HTMLElement | null, state?: 'hover' | 'pressed'): void {
  if (!node) return
  const face = node.querySelector<HTMLElement>(':scope > [data-skin]')
  const scale = state && !face?.style.getPropertyValue('--' + state + '-face')
  moveTo(
    node,
    getComputedStyle(node).transform,
    scale ? (state === 'hover' ? 'scale(1.015)' : 'scale(0.97)') : '',
    milliseconds.press,
  )
}

/**
 * A Svelte action for the shell's root, one Observer for every part under it: a button grows a little under a mouse
 * and shrinks a little while pressed, as a real button gives under a finger, and a switch's knob slides to its side
 * when the switch turns on or off. Both on anime.js, scaled by Less motion.
 */
export function moves(root: HTMLElement): { destroy(): void } {
  const hovers = globalThis.matchMedia?.('(hover: hover)').matches === true
  const events: Record<string, (event: Event) => void> = {
    pointerover: (event) => hovers && set(button(event), 'hover'),
    pointerout: (event) => set(button(event)),
    pointerdown: (event) => set(button(event), 'pressed'),
    pointerup: (event) => set(button(event), hovers ? 'hover' : undefined),
    pointercancel: (event) => set(button(event)),
  }
  for (const [name, heard] of Object.entries(events)) root.addEventListener(name, heard)
  // The knob's place is its switch's `aria-checked` in the CSS; it slides from where it was.
  const knobs = new MutationObserver((changes) => {
    for (const change of changes) {
      const knob = (change.target as Element).querySelector<HTMLElement>('.knob')
      // A switch drawn again with the same value has not moved.
      if (!knob || change.oldValue === (change.target as Element).getAttribute('aria-checked')) continue
      const was = change.oldValue === 'true' ? 'translateX(20px)' : 'none'
      moveTo(knob, was, undefined, milliseconds.knob)
    }
  })
  knobs.observe(root, { subtree: true, attributes: true, attributeFilter: ['aria-checked'], attributeOldValue: true })
  return {
    destroy(): void {
      knobs.disconnect()
      for (const [name, heard] of Object.entries(events)) root.removeEventListener(name, heard)
    },
  }
}

/** Retarget the moving bar without discarding its velocity. */
export function fill(node: HTMLElement, percent: number) {
  let state = secondOrderState(percent)
  let target = percent
  function snap() {
    state = secondOrderState(target)
    node.style.width = `${target}%`
  }
  snap()
  const frames = responseFrames(
    node,
    (seconds) => {
      state = stepSecondOrder(state, target, meterFill, seconds)
    },
    () => {
      node.style.width = `${clamp(state.value, 0, 100)}%`
      return settled(state.value, state.velocity, target)
    },
    snap,
  )
  return {
    update(next: number) {
      target = next
      frames.start()
    },
    destroy: frames.stop,
  }
}
