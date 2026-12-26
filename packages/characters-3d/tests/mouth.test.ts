import { expect, test } from 'bun:test'
import { coreKinds } from '@automataframework/core'
import { textCues3D, markerCues3D, mouthShapes3D } from '../src/index.ts'

test('text is NFC, non-Latin letters open and close once, and sound markers keep their offsets', () => {
  expect(textCues3D('é猫', 9, 4)).toEqual(textCues3D('e\u0301猫', 9, 4))
  expect(textCues3D('你好', 9, 4)).toEqual([
    { tick: 9, ...mouthShapes3D.open },
    { tick: 11, ...mouthShapes3D.closed },
    { tick: 13, ...mouthShapes3D.open },
    { tick: 15, ...mouthShapes3D.closed },
    { tick: 17, ...mouthShapes3D.rest },
  ])
  const mouth = [
    { tick: 8, shape: 'tongue' },
    { tick: 2, shape: 'teeth' },
  ] as const
  const sound = coreKinds.sound.schema.parse({ id: 'line', file: 'voice', kind: 'sound', format: 1, mouth })
  expect(markerCues3D(sound.mouth!, 11)).toEqual([
    { tick: 13, ...mouthShapes3D.teeth },
    { tick: 19, ...mouthShapes3D.tongue },
  ])
  expect(markerCues3D(mouth, 11)).toEqual(markerCues3D(structuredClone(mouth), 11))
})
