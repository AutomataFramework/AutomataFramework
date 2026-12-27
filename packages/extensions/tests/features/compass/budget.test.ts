import { expect, test } from 'bun:test'
import { counts } from '../../../../../scripts/check-line-budgets.ts'

test('CAM-58 the compass has its own budget apart from goals, maps and entries', () => {
  const rows = counts(process.cwd())
  for (const name of ['extensions/compass', 'extensions/journal', 'extensions/maps', 'extensions/entries']) {
    const row = rows.find((part) => part.name === name)
    expect(row?.lines, name).toBeGreaterThan(0)
    expect(row?.lines, name).toBeLessThanOrEqual(700)
  }
})
