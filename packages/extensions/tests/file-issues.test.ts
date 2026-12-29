import { expect, test } from 'bun:test'
import { z } from 'zod'
import { fileIssues } from '../src/lib/file-issues.ts'
import { cameraStepParams, cameraStepProblem } from '../src/sequence-content/steps.ts'

test('file checks preserve schema wording and custom fixes', () => {
  const schema = z.strictObject({
    count: z.number('Give a number.'),
    size: z.number().positive('Choose a positive size.'),
    name: z.string().max(1, 'Use one letter.'),
    side: z.enum(['left', 'right'], 'Choose a side.'),
    tag: z.union([z.number(), z.string()], 'Give a tag.'),
    labels: z.record(z.string().min(2), z.string()),
  })
  const issues = fileIssues(schema, {
    count: null,
    size: 0,
    name: 'long',
    side: false,
    tag: false,
    labels: { a: 'x' },
    extra: 1,
  })
  expect(issues.map(({ path, message }) => [path, message])).toEqual([
    [['count'], 'Give a number.'],
    [['size'], 'Choose a positive size.'],
    [['name'], 'Use one letter.'],
    [['side'], 'Choose a side.'],
    [['tag'], 'Give a tag.'],
    [['labels', 'a'], 'Invalid key in record'],
    [[], 'Unrecognized key: "extra"'],
  ])
  expect(issues[0]?.fix).toBe('Use the required value for this field.')
  expect(
    fileIssues(
      z.string().refine(() => false, { message: 'Wrong name.', params: { fix: 'Rename it.' } }),
      '',
    ),
  ).toEqual([{ path: [], message: 'Wrong name.', fix: 'Rename it.' }])
})

test('camera steps report the first mistake and keep units, fields and shot-level instructions', () => {
  const move = cameraStepParams['camera.move']
  for (const [params, field, fix] of [
    [{ seconds: 'now' }, 'seconds', 'Use a finite number of seconds.'],
    [{ seconds: 0 }, 'seconds', 'Use more than 0 seconds.'],
    [{ seconds: 601 }, 'seconds', 'Use at most 600 seconds.'],
    [{ fieldOfView: 9 }, 'fieldOfView', 'Use at least 10 degrees.'],
    [{ fieldOfView: 121 }, 'fieldOfView', 'Use at most 120 degrees.'],
    [{ fieldOfView: null }, 'fieldOfView', 'Use a finite angle in degrees.'],
    [{ ease: 'fast' }, 'ease', 'Use "smooth" or "straight".'],
  ] as const) {
    expect(cameraStepProblem(move, { object: 'actor', seconds: 1, ...params })).toEqual({
      path: [field],
      message: '"' + field + '" is invalid.',
      fix,
    })
  }
  expect(cameraStepProblem(move, { seconds: 1 })).toEqual({
    path: [],
    message: 'The camera shot is invalid.',
    fix: 'Give either "object" or both "position3D" and "target3D".',
  })
  expect(cameraStepProblem(move, { seconds: 1, object: 'actor', extra: 1, other: 2 })).toEqual({
    path: ['extra'],
    message: '"extra" is unknown.',
    fix: 'Remove "extra".',
  })
})
