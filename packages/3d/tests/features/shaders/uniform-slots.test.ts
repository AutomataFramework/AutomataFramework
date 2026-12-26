import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { materialSlots } from '../../../src/shaders/material/slots.ts'
import { filmSlots, modernLightSlots } from '../../../src/shaders/modern/frame/slots.ts'
import { modernSceneSlots } from '../../../src/shaders/modern/forward/slots.ts'
import { probeSlots } from '../../../src/shaders/modern/figures/slots.ts'
import { pondSlots } from '../../../src/shaders/modern/water/slots.ts'
import { atmosphereSlots, vintageLightSlots } from '../../../src/shaders/vintage/light/slots.ts'
import { vintageSceneSlots } from '../../../src/shaders/vintage/scene/slots.ts'
import { figureSlots, probeLobes } from '../../../src/shaders/vintage/figures/slots.ts'
import { screenSlots } from '../../../src/shaders/vintage/screen/slots.ts'

const rawSlot =
  /\b(?:(?:draw|film|lights|settings)(?:\.element)?\s*\(|matrixAt\s*\(\s*(?:draw|film|lights|settings)\s*,|rows\s*\([^)]*\)\s*\()\s*\d+\s*\)/g

test('the guard catches literal rows through each accessor', () => {
  for (const name of ['draw', 'film', 'lights', 'settings']) {
    for (const call of [
      name + '(7)',
      name + '.element(7)',
      'matrixAt(' + name + ', 7)',
      "rows(input, '" + name + "')(7)",
    ])
      expect(call.match(rawSlot)).toEqual([call])
  }
})

test('TSL shaders read packed uniform rows only through named slots', () => {
  const root = join(import.meta.dir, '../../../src/shaders')
  const violations: string[] = []
  for (const file of new Bun.Glob('**/*.ts').scanSync(root)) {
    if (basename(file) === 'slots.ts') continue
    const source = readFileSync(join(root, file), 'utf8')
    for (const match of source.matchAll(rawSlot)) {
      violations.push(file + ' ' + match[0])
    }
  }
  expect(violations).toEqual([])
})

function unusedRow(): never {
  throw Error('Unexpected uniform read')
}

test('creating a layout never reads an unused uniform', () => {
  const layouts = [
    materialSlots,
    filmSlots,
    modernLightSlots,
    modernSceneSlots,
    probeSlots,
    pondSlots,
    atmosphereSlots,
    vintageLightSlots,
    vintageSceneSlots,
    figureSlots,
    (row: typeof unusedRow) => probeLobes(row, 'x'),
    screenSlots,
  ]
  for (const layout of layouts) expect(() => layout(unusedRow), layout.name).not.toThrow()
})
