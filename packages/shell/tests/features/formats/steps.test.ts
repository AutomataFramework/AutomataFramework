import { expect, test } from 'bun:test'
import { screenSchema } from '../../../src/features/formats/formats.ts'

const screen = (setting: string, levels: string[]) => ({
  format: 1,
  id: 'access',
  kind: 'screen',
  items: [{ type: 'steps', id: 'step', label: 'textSize', setting, levels }],
})

test('a steps row names one word for each level its setting has, no more and no fewer', () => {
  expect(screenSchema.safeParse(screen('textSize', ['textNormal', 'textBig', 'textBigger'])).success).toBe(true)
  expect(screenSchema.safeParse(screen('contrast', ['a', 'b', 'c'])).success).toBe(true)
  // Bigger text has three steps now: a fourth word would lead to a step that does not exist.
  const four = screenSchema.safeParse(screen('textSize', ['textNormal', 'textBig', 'textBigger', 'textBiggest']))
  expect(four.success).toBe(false)
  expect(four.error?.issues[0]?.message).toBe('textSize has 3 steps: list 3 words, one for each')
  expect(screenSchema.safeParse(screen('motion', ['a', 'b'])).success).toBe(false)
})
