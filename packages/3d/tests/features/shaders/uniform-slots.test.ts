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
import { figureSlots } from '../../../src/shaders/vintage/figures/slots.ts'
import { screenSlots } from '../../../src/shaders/vintage/screen/slots.ts'

test('TSL shaders read packed uniform rows only through named slots', () => {
  const root = join(import.meta.dir, '../../../src/shaders')
  const violations: string[] = []
  for (const file of new Bun.Glob('**/*.ts').scanSync(root)) {
    if (basename(file) === 'slots.ts') continue
    const source = readFileSync(join(root, file), 'utf8')
    for (const match of source.matchAll(/\b(?:draw|film|lights)(?:\.element)?\s*\(\s*\d+\s*\)/g)) {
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
    screenSlots,
  ]
  for (const layout of layouts) expect(() => layout(unusedRow), layout.name).not.toThrow()
})
