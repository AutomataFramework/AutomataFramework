import { expect, test } from 'bun:test'
import { fontList, lettersOf, withLetters } from '../../../src/features/letters/fonts.ts'
import { softLook } from '../../../src/features/theme/default.ts'

const device = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

test("the default's title, main and plain lists: Noto Sans and the language's letters, then the device's", () => {
  for (const list of [softLook.fonts.title, softLook.fonts.main, softLook.fonts.plain])
    expect(fontList(list)).toBe(`var(--automata-letters, "Noto Sans"), ${device}`)
})

test("the default's readable list keeps the dyslexia-friendly letters first, as hasFontFace needs", () => {
  expect(fontList(softLook.fonts.readable)).toBe(`'OpenDyslexic', var(--automata-letters, "Noto Sans"), ${device}`)
})

test("a theme's own list keeps its families and its own tail, with the framework's letters between", () => {
  expect(fontList("'Pixel', monospace")).toBe(`'Pixel', var(--automata-letters, "Noto Sans"), monospace`)
})

test("a list with no generic family ends in the default's device letters", () => {
  expect(fontList("'Pixel', 'Other Font'")).toBe(
    `'Pixel', 'Other Font', var(--automata-letters, "Noto Sans"), ${device}`,
  )
})

test('a list that is only a generic family gets the letters before it', () => {
  expect(fontList('monospace')).toBe(`var(--automata-letters, "Noto Sans"), monospace`)
})

test("a look's four lists all go through fontList, and nothing else changes", () => {
  const look = {
    ...softLook,
    fonts: { ...softLook.fonts, title: "'Pixel', monospace" },
  }
  const lettered = withLetters(look)
  expect(lettered.fonts).toEqual({
    title: `'Pixel', var(--automata-letters, "Noto Sans"), monospace`,
    main: `var(--automata-letters, "Noto Sans"), ${device}`,
    plain: `var(--automata-letters, "Noto Sans"), ${device}`,
    readable: `'OpenDyslexic', var(--automata-letters, "Noto Sans"), ${device}`,
  })
  expect({ ...lettered, fonts: look.fonts }).toEqual(look)
})

test('the letters: Noto Sans first, then the three, the language that is on first of them', () => {
  expect(lettersOf('en')).toBe("'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'")
  expect(lettersOf('es')).toBe("'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'")
  expect(lettersOf('ja')).toBe("'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'")
  expect(lettersOf('zh')).toBe("'Noto Sans', 'Noto Sans SC', 'Noto Sans JP', 'Noto Sans KR'")
  expect(lettersOf('ko')).toBe("'Noto Sans', 'Noto Sans KR', 'Noto Sans JP', 'Noto Sans SC'")
})
