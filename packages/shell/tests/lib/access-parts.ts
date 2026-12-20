import { expect, type Page } from '@playwright/test'
// oxlint-disable consistent-function-scoping -- these helpers run inside the page, so they must be written inside it
/** Every part a person can press on the screen now, as the browser computes it, with its focus ring when focused. */
const parts = (page: Page) =>
  page.evaluate(() => {
    const rgb = (text: string): number[] => (text.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
    const lum = (c: number[]): number => {
      const [r = 0, g = 0, b = 0] = c.map((v) => {
        const x = v / 255
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: number[], b: number[]): number => {
      const [hi, lo] = [lum(a), lum(b)].toSorted((x, y) => y - x) as [number, number]
      return (hi + 0.05) / (lo + 0.05)
    }
    const card = document.querySelector('.screen > .shape .body')
    const behind = card ? rgb(getComputedStyle(card).fill) : [0, 0, 0]
    const all = [
      ...document.querySelectorAll<HTMLElement>(
        '.automata-shell :is(button, [role=button], input[type=range]):not([disabled])',
      ),
    ].filter((e) => e.getClientRects().length > 0 && !e.hidden)
    return all.map((e) => {
      const box = (e.closest('.slider') ?? e).getBoundingClientRect()
      const label =
        e.getAttribute('aria-label') ??
        ((e as HTMLInputElement).labels?.[0]?.textContent ?? e.textContent ?? '').replace(/\s+/g, ' ').trim()
      e.focus({ focusVisible: true } as FocusOptions)
      const ring = (e.closest('.slider') ?? e).querySelector(':scope > .shape .ring')
      const s = ring ? getComputedStyle(ring) : getComputedStyle(e)
      const width = Number.parseFloat(ring ? s.strokeWidth : s.outlineWidth) || 0
      const colour = rgb(ring ? s.stroke : s.outlineColor)
      const shown = ring ? s.stroke !== 'none' : s.outlineStyle !== 'none'
      return {
        label,
        words: (e.textContent ?? '').trim().length > 0 || e.hasAttribute('aria-label'),
        width: box.width,
        height: box.height,
        ring: shown ? width : 0,
        contrast: ratio(colour, e.closest('.touch') ? [0, 0, 0] : behind),
      }
    })
  })

export async function checkParts(page: Page, screen: string) {
  const found = await parts(page)
  // With none found, say what the page shows instead, so a failure carries its evidence.
  const shown = found.length > 0 ? '' : await page.evaluate(() => document.querySelector('.automata-shell')?.innerHTML)
  expect(found.length, `${screen} has buttons; the shell shows: ${shown?.slice(0, 1500)}`).toBeGreaterThan(0)
  for (const part of found) {
    const where = `${screen}: "${part.label}"`
    expect(part.label, where).not.toBe('')
    expect(part.words, where).toBe(true)
    expect(part.width, where).toBeGreaterThanOrEqual(44)
    expect(part.height, where).toBeGreaterThanOrEqual(44)
    expect(part.ring, `${where} focus ring`).toBeGreaterThan(0)
    expect(part.contrast, `${where} focus ring contrast`).toBeGreaterThanOrEqual(3)
  }
}
