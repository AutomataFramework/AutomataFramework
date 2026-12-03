import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { padPicture } from '../../../src/features/controls-banner/pad-pictures.ts'

const english = JSON.parse(readFileSync(`${import.meta.dir}/../../../messages/en.json`, 'utf8')) as Record<
  string,
  string
>

/** True when every tag that opens closes, in order, and the picture is one `svg` element. */
function wellFormed(svg: string): boolean {
  const open: string[] = []
  for (const [, closing, name, selfClosing] of svg.matchAll(/<(\/?)([a-z]+)[^>]*?(\/?)>/g)) {
    if (closing) {
      if (open.pop() !== name) return false
    } else if (!selfClosing) open.push(name ?? '')
  }
  return open.length === 0 && svg.startsWith('<svg') && svg.endsWith('</svg>')
}

const covered = [
  ...[0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15].map((button) => `button:${button}`),
  'stick:left',
  'stick:right',
  'dpad',
]

test('each covered pad input is a 24 box picture, hidden from a screen reader, with a name in the words', () => {
  for (const input of covered) {
    const picture = padPicture(input)
    if (!picture) throw new Error(`${input} has no picture`)
    expect([input, wellFormed(picture.svg)]).toEqual([input, true])
    const open = picture.svg.slice(0, picture.svg.indexOf('>'))
    expect([input, open.startsWith('<svg ')]).toEqual([input, true])
    expect([input, open.includes('viewBox="0 0 24 24"')]).toEqual([input, true])
    expect([input, open.includes('aria-hidden="true"')]).toEqual([input, true])
    expect([input, typeof english[picture.word]]).toEqual([input, 'string'])
    // Drawn in the words' own colour only, so it follows the strip's look.
    expect([input, /#[0-9a-f]{3,6}|rgb\(/i.test(picture.svg)]).toEqual([input, false])
  }
})

test('no two pad inputs share a picture or a name', () => {
  const pictures = covered.map((input) => padPicture(input))
  expect(new Set(pictures.map((picture) => picture?.svg)).size).toBe(covered.length)
  expect(new Set(pictures.map((picture) => picture?.word)).size).toBe(covered.length)
})

test('any other pad input has no picture: its words show instead', () => {
  for (const input of ['button:8', 'button:16', 'button:17', 'axis:2']) expect(padPicture(input)).toBeUndefined()
})
