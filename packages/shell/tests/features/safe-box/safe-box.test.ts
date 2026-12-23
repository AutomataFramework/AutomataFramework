import { expect, test } from 'bun:test'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { safeBoxOf, safeSides } from '../../../src/features/safe-box/safe-box.ts'

test("on the page itself each side is the page's own word for it, else the device's notch, else 0", () => {
  expect(safeSides({ page: true, covered: { top: false, bottom: false } })).toEqual({
    '--safe-top': 'var(--automata-safe-top, env(safe-area-inset-top, 0px))',
    '--safe-right': 'var(--automata-safe-right, env(safe-area-inset-right, 0px))',
    '--safe-bottom': 'var(--automata-safe-bottom, env(safe-area-inset-bottom, 0px))',
    '--safe-left': 'var(--automata-safe-left, env(safe-area-inset-left, 0px))',
  })
})

test('a game in part of a page keeps no room for a notch on any side', () => {
  expect(Object.values(safeSides({ page: false, covered: { top: false, bottom: false } }))).toEqual([
    '0px',
    '0px',
    '0px',
    '0px',
  ])
})

test('a side the top bar or the controls strip meets is 0: the bar or the strip is what meets that edge', () => {
  const sides = safeSides({ page: true, covered: { top: true, bottom: true } })
  expect(sides['--safe-top']).toBe('0px')
  expect(sides['--safe-bottom']).toBe('0px')
  expect(sides['--safe-left']).toContain('safe-area-inset-left')
  expect(sides['--safe-right']).toContain('safe-area-inset-right')
})

test("the safe box is the probe's place in the game box's pixels", () => {
  const box = { left: 10, top: 40, width: 780, height: 360 }
  const probe = { left: 57, top: 40, width: 686, height: 339 }
  expect(safeBoxOf(box, probe)).toEqual({ left: 47, top: 0, width: 686, height: 339 })
})

test('a probe not yet laid out (no size) gives the whole box', () => {
  const box = { left: 0, top: 0, width: 640, height: 360 }
  expect(safeBoxOf(box, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ left: 0, top: 0, width: 640, height: 360 })
})

/** Every file under `dir`, its path from `dir`. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path).map((one) => join(name, one)) : [name]
  })
}

test('criterion 6: one file of the shell knows the notch (safe-area-inset); every other part reads the variables', () => {
  const src = `${import.meta.dir}/../../../src`
  const knowing = files(src).filter((file) => readFileSync(join(src, file), 'utf8').includes('safe-area-inset'))
  expect(knowing).toEqual([join('features', 'safe-box', 'safe-box.ts')])
})
