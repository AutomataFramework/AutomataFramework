// Each test file starts from fresh modules, so a kind one file registers can't change another file's results.
// This file and isolation-a.test.ts each register a kind and look for the other's: whichever runs second sees a leak.
import { expect, test } from 'bun:test'
import { z } from 'zod'
import { defineKind, schemas } from '../../../src/index.ts'

test('a kind registered in another test file is not seen here', () => {
  defineKind('isolation-b', z.object({}))
  expect(Object.keys(schemas)).not.toContain('kind:isolation-a')
})
