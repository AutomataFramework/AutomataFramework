// The splash's ease comes from the theme as CSS; anime.js must run the same curve, so a theme looks the same in both.
import { describe, expect, test } from 'bun:test'
import { easeOf } from '../../../src/features/theme/moves.ts'

const at = (css: string, times: number[]): number[] => times.map((t) => Number(easeOf(css)(t).toFixed(3)))

describe('a theme ease, as anime.js runs it', () => {
  test('CSS ease is the standard curve: slow, quick, then slow', () => {
    // The CSS `ease` curve (0.25, 0.1, 0.25, 1) at a quarter, half and three quarters of the time.
    expect(at('ease', [0, 0.25, 0.5, 0.75, 1])).toEqual([0, 0.409, 0.802, 0.96, 1])
  })

  test('a cubic-bezier with spaces is read the same as one without', () => {
    expect(at(' cubic-bezier(0.34, 1.56, 0.64, 1) ', [0.5])).toEqual(at('cubic-bezier(.34,1.56,.64,1)', [0.5]))
    // That curve goes past the end on the way, as a bouncy logo should.
    expect(Math.max(...at('cubic-bezier(.34,1.56,.64,1)', [0.5, 0.6, 0.7]))).toBeGreaterThan(1)
  })

  test('steps(4) jumps in four even steps, as pixel art does', () => {
    expect(at('steps(4)', [0.1, 0.3, 0.6, 0.8, 1])).toEqual([0, 0.25, 0.5, 0.75, 1])
  })

  test('anything it cannot read runs at an even pace', () => {
    for (const css of ['', 'linear', 'cubic-bezier(1, 2, 3)', 'cubic-bezier(a, b, c, d)', 'bounce'])
      expect(at(css, [0.25, 0.5])).toEqual([0.25, 0.5])
  })

  test('a cubic-bezier with an empty part runs at an even pace, not as if the part were 0', () => {
    for (const css of ['cubic-bezier(,1,1,1)', 'cubic-bezier(0.2, ,0.3,1)', 'cubic-bezier( , , , )'])
      expect(at(css, [0.25, 0.5])).toEqual([0.25, 0.5])
  })
})
