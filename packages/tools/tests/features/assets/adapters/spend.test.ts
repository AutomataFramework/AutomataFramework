import { expect, test } from 'bun:test'
import { gate, meter } from '../../../../src/asset-adapters/spend.ts'

test('T-1 free calls and dry runs need no confirmation, paid calls need a known price within both limits', () => {
  expect(gate({ dryRun: true })).toEqual([])
  expect(gate({ estimateUsd: 0, budgetUsd: 0 })).toEqual([])
  expect(gate({ confirmUsd: 3 })[0]?.message).toBe('The cost of this call is unknown.')
  expect(gate({ perCallUsd: 2 })[0]).toEqual({
    file: '',
    line: 0,
    message: 'This call could cost $2.',
    fix: 'Run again with --confirm-usd 2.',
  })
  expect(gate({ estimateUsd: 2, confirmUsd: 1 })[0]?.message).toBe('This call exceeds the confirmed $1.')
  expect(gate({ estimateUsd: 2, confirmUsd: 2, budgetUsd: 1 })[0]?.message).toBe('This call exceeds the $1 budget.')
  expect(gate({ estimateUsd: 1, confirmUsd: 2, budgetUsd: 1 })[0]?.message).toBe(
    'The confirmation exceeds the $1 budget.',
  )
  expect(gate({ estimateUsd: 1, confirmUsd: 1, budgetUsd: 1 })).toEqual([])
  expect(gate({ perCallUsd: 0.25, confirmUsd: 0.25 })).toEqual([])
  for (const amount of [-1, Infinity, NaN]) {
    for (const field of ['estimateUsd', 'perCallUsd', 'budgetUsd', 'confirmUsd']) {
      expect(gate({ estimateUsd: 1, confirmUsd: 1, [field]: amount })[0]?.message).toBe(
        'Use finite, non-negative dollar amounts.',
      )
    }
    expect(() => meter(amount)).toThrow()
  }
})

test('T-1 the meter refuses the next charge before exceeding the cap', () => {
  const spend = meter(0.3)
  spend(0.1)
  for (const value of [-1, 0.21, NaN, Infinity])
    expect(() => spend(value)).toThrow('Stopped before spending more than $0.3.')
  spend(0.2)
  spend(0)
  expect(() => spend(0.00001)).toThrow('Stopped before spending more than $0.3.')
  expect(() => meter(0)(Number.MIN_VALUE)).toThrow()
})
