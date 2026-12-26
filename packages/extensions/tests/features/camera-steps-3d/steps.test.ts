import { expect, test } from 'bun:test'
import { cameraStepParams3D, frameworkStepParams, sequenceSchema } from '../../../src/entries/sequences.ts'

const position3D = { x: 4, y: 3, z: 6 }
const target3D = { x: 7, y: 1, z: 0 }
const examples = {
  'camera.cut': { object: 'yard/mark', fieldOfView: 10 },
  'camera.move': { position3D, target3D, seconds: 1.5 },
  'camera.orbit': { around3D: target3D, degrees: 40, seconds: 3 },
  'camera.rail': { rail: 'track', from: 0, to: 2, target3D, seconds: 1, ease: 'straight' },
  'camera.blend': { camera: 'yard-camera', seconds: 1 },
  'camera.reset': { seconds: 0.8 },
}
test('CUT-2 the framework reserves exactly six camera steps', () => {
  expect(frameworkStepParams).toBe(cameraStepParams3D)
  expect(Object.isFrozen(frameworkStepParams)).toBe(true)
  expect(Object.keys(frameworkStepParams).toSorted()).toEqual(Object.keys(examples).toSorted())
})

function reject(name: string, params: object, field: string, fix: string) {
  const result = sequenceSchema.safeParse({
    format: 3,
    kind: 'sequence',
    id: 'yard',
    steps: [{ id: 'shot', type: 'call', name, params }],
  })
  expect(result.error?.issues).toMatchObject([
    {
      path: ['steps', 0, 'params', ...(field ? field.split('.') : [])],
      message: expect.stringContaining(field || 'shot'),
      params: { sentence: true, fix: expect.stringContaining(fix) },
    },
  ])
}
for (const [name, params] of Object.entries(examples)) {
  test('CUT-3 ' + name, () => {
    const schema = frameworkStepParams[name]!
    expect(schema.parse(params)).toEqual(params)
    reject(name, { ...params, extra: 1 }, 'extra', 'Remove')
    if ('seconds' in params) {
      const cut = name === 'camera.blend' || name === 'camera.reset'
      expect(schema.safeParse({ ...params, seconds: 0 }).success).toBe(cut)
      expect(schema.safeParse({ ...params, seconds: undefined }).success).toBe(cut)
      reject(name, { ...params, seconds: -1 }, 'seconds', '0')
      reject(name, { ...params, seconds: 601 }, 'seconds', '600')
      reject(name, { ...params, seconds: Infinity }, 'seconds', 'finite')
    }
  })
}
test('CUT-3 shots need exactly one form and finite coordinates', () => {
  for (const name of ['camera.cut', 'camera.move']) {
    const timing = name === 'camera.move' ? { seconds: 1 } : {}
    for (const shot of [{}, { position3D }, { object: 'mark', position3D, target3D }])
      reject(name, { ...timing, ...shot }, '', 'either')
    for (const fieldOfView of [9, 121, NaN])
      reject(name, { ...timing, object: 'mark', fieldOfView }, 'fieldOfView', 'degrees')
    reject(name, { ...timing, position3D, target3D: { ...target3D, z: Infinity } }, 'target3D.z', 'finite')
  }
})
test('CUT-3 orbit angles, easing and rail positions have limits', () => {
  const orbit = examples['camera.orbit']
  for (const degrees of [0, 721, -721]) reject('camera.orbit', { ...orbit, degrees }, 'degrees', '720')
  reject('camera.orbit', { ...orbit, ease: 'quick' }, 'ease', 'smooth')
  reject('camera.rail', { ...examples['camera.rail'], from: -1 }, 'from', '0')
})
