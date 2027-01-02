import { expect, test } from 'bun:test'
import { qualityPresets, passes } from '../../packages/3d/src/appearance/passes.ts'

test('the two reserved pass names are now opt-in with tier limits', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    expect(qualityPresets[tier]).toMatchObject({ reflections: 'off', motionBlur: 'off' })
    const schema = passes.unwrap().shape[tier]
    expect(schema.safeParse({ motionBlur: 'photo' }).success).toBe(['high', 'ultra'].includes(tier))
    expect(schema.safeParse({ motionBlur: 'always' }).success).toBe(tier === 'ultra')
  }
})
