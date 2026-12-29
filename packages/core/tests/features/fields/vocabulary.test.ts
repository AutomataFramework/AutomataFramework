import { expect, test } from 'bun:test'
import { z } from 'zod'
import { slugId, positiveNumber, unitShare, angleDegrees, describeZodIssue } from '../../../src/index.ts'

test('slug IDs start with a lowercase letter and use ASCII letters, digits and dashes', () => {
  for (const value of ['a', 'rock-2', 'a--b-']) expect(slugId.parse(value)).toBe(value)
  for (const value of ['', 'A', '2a', '-x', 'a_b', 'a.b', 'a b', ' a', 'aB', 42])
    expect(slugId.safeParse(value).success).toBe(false)
})

test('numbers are finite, positive excludes zero and unit shares include both endpoints', () => {
  const positive = positiveNumber()
  const share = unitShare()
  for (const schema of [positive, share, angleDegrees()]) {
    for (const value of [NaN, Infinity, -Infinity, '1', null]) expect(schema.safeParse(value).success).toBe(false)
  }
  expect(positive.parse(Number.MIN_VALUE)).toBe(Number.MIN_VALUE)
  expect(positive.parse(12)).toBe(12)
  for (const value of [0, -1]) expect(positive.safeParse(value).success).toBe(false)
  for (const value of [0, 0.25, 1]) expect(share.parse(value)).toBe(value)
  for (const value of [-0.01, 1.01]) expect(share.safeParse(value).success).toBe(false)
})

test('degree bounds are optional, inclusive and independent', () => {
  expect(angleDegrees().parse(-720)).toBe(-720)
  expect(angleDegrees(0).parse(720)).toBe(720)
  expect(angleDegrees(undefined, 0).parse(-360)).toBe(-360)
  expect(angleDegrees(0).safeParse(-1).success).toBe(false)
  expect(angleDegrees(undefined, 0).safeParse(1).success).toBe(false)
  const pitch = angleDegrees(-90, 90)
  for (const value of [-90, 0, 90]) expect(pitch.parse(value)).toBe(value)
  for (const value of [-91, 91]) expect(pitch.safeParse(value).success).toBe(false)
})

function finding(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input)
  if (result.success) throw Error('Expected a validation issue')
  return result.error.issues[0]!
}

test('validation descriptions distinguish limits, types, allowed values and unknown keys', () => {
  const cases: [z.ZodType, unknown, string][] = [
    [positiveNumber(), 0, 'must be greater than 0'],
    [unitShare(), -1, 'must be at least 0'],
    [unitShare(), 2, 'must be at most 1'],
    [z.number().lt(5), 5, 'must be less than 5'],
    [z.array(z.string()).min(2), [], 'needs at least 2 items'],
    [z.string().max(2), 'abc', 'needs at most 2 characters'],
    [z.number(), '1', 'must be a finite number'],
    [z.boolean(), 1, 'must be of type boolean'],
    [z.strictObject({}), { other: true }, 'is unknown and should be removed'],
    [z.enum(['left', 'right']), 'up', 'must be left or right'],
    [z.union([z.string(), z.number()]), false, 'must match one of the allowed forms'],
    [z.record(z.string().regex(/^a$/, 'use key a'), z.number()), { b: 1 }, 'use key a'],
    [z.string().refine(() => false, 'custom message'), 'abc', 'custom message'],
  ]
  for (const [schema, input, expected] of cases) expect(describeZodIssue(finding(schema, input))).toBe(expected)
})

test('only the matching issue override can replace the shared wording', () => {
  const issue = finding(z.union([z.string(), z.number()]), false)
  expect(
    describeZodIssue(issue, { invalid_union: (found) => (found === issue ? 'must be retro or modern' : undefined) }),
  ).toBe('must be retro or modern')
  expect(describeZodIssue(issue, { invalid_union: () => undefined, invalid_type: () => 'wrong' })).toBe(
    describeZodIssue(issue),
  )
})
