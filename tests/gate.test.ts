import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

interface Job {
  if?: string
  needs?: string | string[]
  steps: { run?: string; if?: string; env?: Record<string, string> }[]
}

const read = (name: string) =>
  Bun.YAML.parse(readFileSync(`.github/workflows/${name}.yml`, 'utf8')) as {
    name: string
    on: unknown
    jobs: Record<string, Job> & { gate: Job & { needs: string[] }; fast: Job }
    concurrency: { group: string; 'cancel-in-progress': string }
  }
const { name, on, jobs, concurrency } = read('ci')
const gate = jobs.gate

test('only PR heads and main pushes run ci, and only PR runs replace each other', () => {
  expect(name).toBe('ci')
  expect(on).toEqual({ pull_request: { types: ['opened', 'synchronize', 'reopened'] }, push: { branches: ['main'] } })
  expect(concurrency.group).toContain('github.sha')
  expect(concurrency['cancel-in-progress']).toBe("${{ github.event_name == 'pull_request' }}")
  const edits = read('commit-authors')
  expect(edits.on).toEqual({ pull_request: { types: ['edited'] } })
  expect(edits.concurrency.group).not.toBe(concurrency.group)
  for (const check of ['commit-authors', 'private-names']) {
    for (const workflow of [jobs, edits.jobs]) {
      expect(workflow[check]?.steps.map((step) => step.run)).toContain(`node scripts/check-${check}.ts`)
    }
  }
})

test('every change gets one fast install and all checks, only main gets journey work', () => {
  expect(jobs.fast.if).toBeUndefined()
  expect(jobs.fast.needs).toBeUndefined()
  expect(jobs.fast.steps.filter((step) => step.run && !step.if).map((step) => step.run)).toEqual([
    'pnpm install --frozen-lockfile',
    'pnpm lint',
    'pnpm knip',
    'pnpm typecheck',
    'pnpm test',
    'pnpm build',
    'bun scripts/check-line-budgets.ts',
  ])
  expect(jobs['private-names']?.if).toBeUndefined()
  expect(jobs['commit-authors']?.if).toBe("github.event_name == 'pull_request'")
  for (const job of ['timings', 'browser', 'browser-all'])
    expect(jobs[job]?.if).toBe("github.event_name == 'push' && github.ref == 'refs/heads/main'")
  expect(jobs.browser?.needs).toBe('timings')
  expect(jobs['browser-all']?.needs).toBe('browser')
  expect(gate.if).toBe('always()')
  expect(gate.needs.toSorted()).toEqual(
    Object.keys(jobs)
      .filter((job) => job !== 'gate')
      .toSorted(),
  )
  expect(gate.steps[0]?.env?.RESULTS).toBe('${{ toJSON(needs) }}')
})

for (const event of ['pull_request', 'push']) {
  test(`gate requires exactly the expected results for ${event}`, () => {
    const required = new Set([
      'fast',
      'private-names',
      ...(event === 'push' ? ['timings', 'browser', 'browser-all'] : ['commit-authors']),
    ])
    const results = Object.fromEntries(
      Object.keys(jobs)
        .filter((job) => job !== 'gate')
        .map((job) => [job, { result: required.has(job) ? 'success' : 'skipped' }]),
    )
    const run = (changes: Record<string, { result: string } | undefined>) =>
      spawnSync('bash', ['-e', '-c', gate.steps[0]?.run ?? 'exit 1'], {
        env: { ...process.env, GITHUB_EVENT_NAME: event, RESULTS: JSON.stringify({ ...results, ...changes }) },
      }).status
    expect(run({})).toBe(0)
    for (const [job, expected] of Object.entries(results)) {
      expect(run({ [job]: { result: expected.result === 'success' ? 'skipped' : 'success' } })).toBe(1)
    }
    expect(run({ fast: { result: 'failure' } })).toBe(1)
    expect(run({ 'private-names': { result: 'cancelled' } })).toBe(1)
    expect(run({ fast: undefined })).toBe(1)
    expect(run({ unexpected: { result: 'success' } })).toBe(1)
    if (event === 'push') expect(run({ 'browser-all': { result: 'failure' } })).toBe(1)
  })
}
