import { expect, test } from 'bun:test'
import { hasFontFace } from '../../../src/features/theme/css.ts'

const faces = (...families: string[]): { family: string }[] => families.map((family) => ({ family }))

test("the page has the readable font when a face carries the list's first family, quoted or not, in any case", () => {
  expect(hasFontFace(faces('Figtree Variable', 'OpenDyslexic'), "'OpenDyslexic', system-ui, sans-serif")).toBe(true)
  expect(hasFontFace(faces('"OpenDyslexic"'), 'OpenDyslexic')).toBe(true)
  expect(hasFontFace(faces('opendyslexic'), ' "OpenDyslexic" ,serif')).toBe(true)
  // A face the game registered under its asset id, which a theme names.
  expect(hasFontFace(faces('easy-read'), 'easy-read, system-ui')).toBe(true)
})

test('only the first family counts: a fallback the browser has, or no face at all, is not the readable font', () => {
  expect(hasFontFace(faces('Figtree Variable'), "'OpenDyslexic', 'Figtree Variable', sans-serif")).toBe(false)
  expect(hasFontFace(faces(), "'OpenDyslexic', system-ui")).toBe(false)
  expect(hasFontFace(faces('system-ui'), "system-ui, -apple-system, 'Segoe UI'")).toBe(true)
  expect(hasFontFace(faces('OpenDyslexic'), '')).toBe(false)
  expect(hasFontFace(faces('OpenDyslexic Mono'), 'OpenDyslexic')).toBe(false)
})
