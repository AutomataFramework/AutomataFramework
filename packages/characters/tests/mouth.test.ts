import { expect, test } from 'bun:test'
import { coreKinds } from '@automataframework/core'
import { textCues, markerCues, mouthShapes } from '../src/index.ts'

test('text is NFC, non-Latin letters open and close once, and sound markers keep their offsets', () => {
  expect(textCues('é猫', 9, 4)).toEqual(textCues('e\u0301猫', 9, 4))
  expect(textCues('你好', 9, 4)).toEqual([
    { tick: 9, ...mouthShapes.open },
    { tick: 11, ...mouthShapes.closed },
    { tick: 13, ...mouthShapes.open },
    { tick: 15, ...mouthShapes.closed },
    { tick: 17, ...mouthShapes.rest },
  ])
  const mouth = [
    { tick: 8, shape: 'tongue' },
    { tick: 2, shape: 'teeth' },
  ] as const
  const sound = coreKinds.sound.schema.parse({ id: 'line', file: 'voice', kind: 'sound', format: 1, mouth })
  expect(markerCues(sound.mouth!, 11)).toEqual([
    { tick: 13, ...mouthShapes.teeth },
    { tick: 19, ...mouthShapes.tongue },
  ])
  expect(markerCues(mouth, 11)).toEqual(markerCues(structuredClone(mouth), 11))
})
