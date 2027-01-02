import { expect, test } from 'bun:test'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import manifest from '../package.json' with { type: 'json' }
import { shaderApis } from '../scripts/shaders/apis.ts'
import { testShell } from './lib/test-shell.ts'

test('packages contain no raw captures or archives and individual clip files stay under 1 MB', () => {
  const paths = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '--', 'packages'], {
    encoding: 'utf8',
    maxBuffer: 8_000_000,
  }).split('\0')
  expect(paths.filter((path) => /\.(bvh|fbx|c3d|npz|zip|tar|tgz|gz|7z|rar)$/i.test(path))).toEqual([])
  expect(paths.filter((path) => path.includes('/clips/') && statSync(path).size > 1_000_000)).toEqual([])
})

interface Job {
  name?: string
  if?: string
  'runs-on'?: string
  strategy?: unknown
  needs?: string | string[]
  'timeout-minutes'?: number
  steps: { with?: Record<string, unknown>; run?: string; if?: string; env?: Record<string, string> }[]
}

const read = (name: string) =>
  Bun.YAML.parse(readFileSync(`.github/workflows/${name}.yml`, 'utf8')) as {
    name: string
    on: unknown
    jobs: Record<string, Job> & { gate: Job & { needs: string[] }; fast: Job; unit: Job }
    concurrency: { group: string; 'cancel-in-progress': string | boolean }
  }
const { name, on, jobs, concurrency } = read('ci')
const gate = jobs.gate

test('only PR heads and main pushes run ci, and only PR runs replace each other', () => {
  expect(name).toBe('ci')
  expect(on).toEqual({ pull_request: { types: ['opened', 'synchronize', 'reopened'] }, push: { branches: ['main'] } })
  expect(concurrency.group).toContain('github.sha')
  expect(concurrency['cancel-in-progress']).toBe("${{ github.event_name == 'pull_request' }}")
})

test('one PR workflow replaces both checks on new heads and edits', () => {
  const checks = read('commit-authors')
  expect(checks.on).toEqual({ pull_request: { types: ['opened', 'reopened', 'synchronize', 'edited'] } })
  expect(checks.concurrency).toEqual({
    group: 'commit-authors-${{ github.event.pull_request.number }}',
    'cancel-in-progress': true,
  })
  for (const check of ['commit-authors', 'private-names']) {
    const job = checks.jobs[check]
    expect(job?.if).toBeUndefined()
    expect(job?.['timeout-minutes']).toBe(5)
    expect(job?.steps[0]?.with?.['persist-credentials']).toBe(false)
  }
  const authors = checks.jobs['commit-authors']
  expect(authors?.steps[0]?.with).toMatchObject({
    ref: '${{ github.event.pull_request.base.sha }}',
    'sparse-checkout': 'scripts',
  })
  expect(authors?.steps.at(-1)?.run).toBe('node scripts/check-commit-authors.ts')
  const privacy = checks.jobs['private-names']
  expect(privacy?.steps[0]?.with).toEqual({ 'fetch-depth': 0, 'persist-credentials': false })
  expect(privacy?.steps.at(-1)?.run).toContain('git show "$BASE_SHA:scripts/check-private-names.ts"')
  expect(privacy?.steps.at(-1)?.run).toContain('node "$RUNNER_TEMP/check-private-names.mts"')
  expect(privacy?.steps.at(-1)?.env).toMatchObject({
    BASE_SHA: '${{ github.event.pull_request.base.sha }}',
    PRIVATE_NAMES: '${{ secrets.PRIVATE_NAMES }}',
    PR_TITLE: '${{ github.event.pull_request.title }}',
    PR_BODY: '${{ github.event.pull_request.body }}',
  })
})

test('every change gets one fast install and all checks, only main gets journey work', () => {
  expect(jobs.fast.if).toBeUndefined()
  expect(jobs.fast.needs).toBeUndefined()
  expect(jobs.shaders?.['runs-on']).toBe('ubuntu-24.04')
  expect(jobs.shaders?.if).toBeUndefined()
  expect(jobs.shaders?.needs).toBeUndefined()
  expect(jobs.shaders?.name).toBe('shaders (${{ matrix.api }})')
  expect(jobs.shaders?.strategy).toEqual({ 'fail-fast': false, matrix: { api: ['webgpu', 'webgl2'] } })
  expect(jobs.shaders?.steps.at(-1)).toEqual({ run: 'node scripts/check-shaders.ts --api "${{ matrix.api }}"' })
  expect(jobs.fast.steps.filter((step) => step.run && !step.if).map((step) => step.run)).toEqual([
    'pnpm install --frozen-lockfile',
    'pnpm lint',
    'pnpm knip',
    'pnpm typecheck',
    'bun scripts/check-line-budgets.ts',
  ])
  expect(manifest.scripts['test:ci']).toBe('pnpm build && bun scripts/select-unit-tests.ts')
  // Both selectors diff the merge commit against its first parent.
  for (const job of [jobs.unit, jobs.browser]) expect(job?.steps[0]?.with).toEqual({ 'fetch-depth': 2 })
  expect(jobs['private-names']?.name).toBe('private-names on main')
  expect(jobs['private-names']?.if).toBe("github.event_name == 'push'")
  expect(jobs['private-names']?.steps.at(-1)?.run).toBe('node scripts/check-private-names.ts')
  expect(jobs['commit-authors']).toBeUndefined()
  for (const job of ['timings', 'browser', 'browser-all'])
    expect(jobs[job]?.if).toBe("github.event_name == 'push' && github.ref == 'refs/heads/main'")
  expect(jobs.timings?.['runs-on']).toBe(jobs.browser?.['runs-on'])
  expect(jobs.browser?.needs).toBe('timings')
  expect(jobs['browser-all']?.needs).toEqual(['timings', 'browser'])
  expect(gate.if).toBe('always()')
  expect(gate.needs.toSorted()).toEqual(
    Object.keys(jobs)
      .filter((job) => job !== 'gate')
      .toSorted(),
  )
  expect(gate.steps[0]?.env?.RESULTS).toBe('${{ toJSON(needs) }}')
})

test('the optional baker is built from its lockfile before checking A16', () => {
  const baker = jobs.baker!
  expect(baker.if).toBeUndefined()
  expect(baker['runs-on']).toBe('ubuntu-latest')
  expect(baker.steps.slice(-4).map((step) => step.run)).toEqual([
    'cargo test --manifest-path packages/rust-baker/native/Cargo.toml --locked',
    'cargo build --manifest-path packages/rust-baker/native/Cargo.toml --release --locked',
    'pnpm --filter @automataframework/rust-baker... build',
    'node scripts/check-rust-baker.ts',
  ])
})

test('shader checks default to both backends and accept exactly one named backend', () => {
  expect(shaderApis([])).toEqual(['webgpu', 'webgl2'])
  for (const api of ['webgpu', 'webgl2'] as const) expect(shaderApis(['--api', api])).toEqual([api])
  for (const args of [
    ['--api'],
    ['--api', ''],
    ['--api', 'webgl'],
    ['--other', 'webgpu'],
    ['--api', 'webgpu', '--api', 'webgl2'],
  ])
    expect(() => shaderApis(args)).toThrow()
})

test('eight independent unit jobs build and run the selected files alongside static checks', () => {
  const unit = jobs.unit
  expect(unit.if).toBeUndefined()
  expect(unit.needs).toBeUndefined()
  expect(unit.name).toBe('unit ${{ matrix.piece }} of 8')
  expect(unit.strategy).toEqual({ 'fail-fast': false, matrix: { piece: [1, 2, 3, 4, 5, 6, 7, 8] } })
  expect(unit.steps.slice(0, 5)).toEqual(jobs.fast.steps.slice(0, 5))
  expect(unit.steps.slice(5)).toEqual([
    { run: 'pnpm build' },
    {
      run: 'node scripts/select-unit-tests.ts --piece "${{ matrix.piece }}" --pieces 8',
      env: { GITHUB_EVENT_NAME: '${{ github.event_name }}' },
    },
  ])
})

for (const event of ['pull_request', 'push']) {
  const required = new Set(
    event === 'push'
      ? ['fast', 'unit', 'shaders', 'baker', 'private-names', 'timings', 'browser', 'browser-all']
      : ['fast', 'unit', 'shaders', 'baker'],
  )
  const results = Object.fromEntries(
    Object.keys(jobs)
      .filter((job) => job !== 'gate')
      .map((job) => [job, { result: required.has(job) ? 'success' : 'skipped' }]),
  )
  const run = (changes: Record<string, { result: string } | undefined>) =>
    spawnSync(testShell('bash'), ['-e', '-c', gate.steps[0]?.run ?? 'exit 1'], {
      env: { ...process.env, GITHUB_EVENT_NAME: event, RESULTS: JSON.stringify({ ...results, ...changes }) },
    }).status

  // One shell launch per test keeps Windows startup costs out of the other cases' deadlines.
  test(`gate accepts the expected results for ${event}`, () => {
    expect(run({})).toBe(0)
  })

  function rejects(job: string, result?: string) {
    test(`gate rejects ${job} ${result ?? 'missing'} for ${event}`, () => {
      expect(run({ [job]: result === undefined ? undefined : { result } })).toBe(1)
    })
  }
  for (const [job, expected] of Object.entries(results))
    rejects(job, expected.result === 'success' ? 'skipped' : 'success')
  rejects('fast', 'failure')
  rejects('unit', 'failure')
  rejects('unit', 'cancelled')
  rejects('unit')
  rejects('baker', 'failure')
  rejects('baker', 'cancelled')
  rejects('baker')
  rejects('shaders', 'failure')
  rejects('shaders', 'cancelled')
  rejects('shaders')
  rejects('private-names', 'cancelled')
  rejects('fast')
  rejects('unexpected', 'success')
  if (event === 'push') rejects('browser-all', 'failure')
}
