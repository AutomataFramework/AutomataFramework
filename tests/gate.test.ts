import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const workflow = Bun.YAML.parse(readFileSync('.github/workflows/ci.yml', 'utf8')) as {
  jobs: { gate: { steps: [{ env: { APPLIES: string; GATE: string } }] } }
}
const { APPLIES, GATE } = workflow.jobs.gate.steps[0].env

for (const event of ['pull_request', 'docs', 'merge_group', 'push']) {
  test(`the workflow gate accepts only the expected results for ${event}`, () => {
    const docs = event === 'docs'
    const conditions: Record<string, boolean> = {
      "github.event_name != 'push'": event !== 'push',
      "needs.plan.outputs.docs != 'true'": !docs,
      "needs.plan.outputs.browser == 'true'": true,
      "needs.plan.outputs.budgets == 'true'": true,
    }
    const applies = APPLIES.replace(/\$\{\{ (.*?) \}\}/g, (_, expression: string) =>
      String(
        expression.split(' && ').every((condition) => {
          if (!Object.hasOwn(conditions, condition)) throw new Error(condition)
          return conditions[condition]
        }),
      ),
    )
    const results: Record<string, { result: string }> = {
      plan: { result: 'success' },
      'private-names': { result: 'success' },
      'commit-authors': { result: event === 'push' ? 'skipped' : 'success' },
    }
    for (const job of ['lint', 'typecheck', 'test', 'build', 'browser', 'browser-all', 'budgets'])
      results[job] = { result: docs ? 'skipped' : 'success' }
    const gate = (changes: Record<string, { result: string } | undefined>) =>
      spawnSync('node', ['--input-type=module', '-e', GATE], {
        env: { ...process.env, APPLIES: applies, RESULTS: JSON.stringify({ ...results, ...changes }) },
      }).status
    expect(gate({})).toBe(0)
    expect(gate({ 'private-names': { result: 'skipped' } })).toBe(1)
    expect(gate({ 'commit-authors': { result: event === 'push' ? 'success' : 'skipped' } })).toBe(1)
    expect(gate({ 'browser-all': { result: docs ? 'success' : 'cancelled' } })).toBe(1)
    expect(gate({ test: undefined })).toBe(1)
    expect(gate({ unexpected: { result: 'success' } })).toBe(1)
    expect(gate({ plan: { result: 'failure' } })).toBe(1)
  })
}
