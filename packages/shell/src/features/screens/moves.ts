import { animate } from 'animejs/animation'
import { cubicBezier, linear, steps } from 'animejs/easings'

/** How far along a move looks, from how far along its time is (both 0 to 1). */
type EasingFunction = (time: number) => number

/** The moves anime.js does: the splash fading in, and its logo growing in. The card and the knobs stay CSS moves. */
export type Move = 'fade' | 'logo'

const milliseconds: Record<Move, number> = { fade: 300, logo: 600 }

/**
 * An Adapter: a CSS easing (`cubic-bezier(...)`, `steps(n)` or `ease`) as anime.js's own, so a theme's ease means the
 * same here as in the CSS moves. Anything else runs at an even pace.
 */
export function easeOf(css: string): EasingFunction {
  const text = css.trim()
  const count = /^steps\((\d+)\)$/.exec(text)
  if (count) return steps(Number(count[1]))
  const curve = /^cubic-bezier\(([^)]*)\)$/.exec(text)?.[1] ?? (text === 'ease' ? '.25,.1,.25,1' : undefined)
  const [a, b, c, d, ...more] = curve?.split(',').map(Number) ?? []
  if (a === undefined || b === undefined || c === undefined || d === undefined || more.length > 0) return linear()
  if ([a, b, c, d].some(Number.isNaN)) return linear()
  return cubicBezier(a, b, c, d)
}

/**
 * A Svelte action: `use:enter={'logo'}`. How long it takes is `--mo` (Less motion: 1, 0.4 or 0), as the CSS moves
 * are. Less motion 1 turns growing into fading; at 0 time nothing moves. When it ends, it leaves no style behind.
 */
export function enter(node: HTMLElement, move: Move): { destroy(): void } {
  const style = getComputedStyle(node)
  const mo = Number.parseFloat(style.getPropertyValue('--mo'))
  if (!(mo > 0)) return { destroy: () => {} }
  const fadeOnly = move === 'fade' || node.closest('.motion-1') !== null
  const animation = animate(node, {
    opacity: { from: 0 },
    ...(fadeOnly ? {} : { scale: { from: 0.92 } }),
    duration: milliseconds[move] * mo,
    ease: easeOf(move === 'logo' ? style.getPropertyValue('--ease-logo') : 'ease'),
    // At its end every value is where the CSS has it, so giving the inline styles back changes nothing on screen.
    onComplete: (self) => void self.revert(),
  })
  return { destroy: () => void animation.revert() }
}
