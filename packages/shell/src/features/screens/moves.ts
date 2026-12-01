import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'

gsap.registerPlugin(CustomEase)

/** The moves GSAP does: the splash fading in, and its logo growing in. The card and the knobs stay CSS moves. */
export type Move = 'fade' | 'logo'

const seconds: Record<Move, number> = { fade: 0.3, logo: 0.6 }

/** A CSS easing (`cubic-bezier(...)`, `steps(n)` or `ease`) as GSAP's own, so a theme's ease means the same here. */
export function easeOf(css: string): string | gsap.EaseFunction {
  const text = css.trim()
  const steps = /^steps\((\d+)\)$/.exec(text)
  if (steps) return `steps(${steps[1]})`
  const curve = /^cubic-bezier\(([^)]*)\)$/.exec(text)?.[1] ?? (text === 'ease' ? '.25,.1,.25,1' : undefined)
  if (curve === undefined) return 'none'
  const [a, b, c, d] = curve.split(',').map((n) => n.trim())
  return CustomEase.create(`automata-${curve}`, `M0,0 C${a},${b} ${c},${d} 1,1`)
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
  const tween = gsap.from(node, {
    opacity: 0,
    ...(fadeOnly ? {} : { scale: 0.92 }),
    duration: seconds[move] * mo,
    ease: easeOf(move === 'logo' ? style.getPropertyValue('--ease-logo') : 'ease'),
    clearProps: 'opacity,transform,scale',
  })
  return { destroy: () => void tween.kill() }
}
