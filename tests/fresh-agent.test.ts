import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'

interface Step {
  run?: string
  uses?: string
  'working-directory'?: string
  with?: { path?: string }
}

const folder = '.github/workflows'
const prompt = 'fresh-agent/starter-change.txt'
const workflow = readFileSync(`${folder}/fresh-agent.yml`, 'utf8')
const { on, env, jobs } = Bun.YAML.parse(workflow) as {
  on: { workflow_dispatch: { inputs: { runs: { options: string[] }; starter: { default: string } } } }
  env: Record<string, string>
  jobs: Record<
    'plan' | 'claude' | 'opencode' | 'summary',
    {
      needs?: string
      env?: Record<string, string>
      strategy: { 'max-parallel'?: number; matrix: { run: string } }
      steps: Step[]
    }
  >
}

test('the fresh-agent check runs only when a person starts it, under its ceilings', () => {
  expect(Object.keys(on)).toEqual(['workflow_dispatch'])
  const { inputs } = on.workflow_dispatch
  expect(Object.keys(inputs).toSorted()).toEqual(['claude-model', 'opencode-model', 'runs', 'starter'])
  expect(inputs.starter.default).toBe('preview')
  expect(inputs.runs).toMatchObject({ type: 'choice', options: ['1', '2', '3', '4', '5'] })
  expect(env.GAME_CLI).toBe('automata')
  expect(env.STARTER).toBe('${{ inputs.starter }}')
  for (const name of readdirSync(folder)) {
    if (name !== 'fresh-agent.yml') expect(readFileSync(`${folder}/${name}`, 'utf8')).not.toContain('fresh-agent')
  }
  const plan = jobs.plan.steps.map((step) => step.run).join('\n')
  expect(plan).toContain(`check-private-names.ts --prompt ${prompt}`)
  expect(plan).toContain('^[a-zA-Z0-9.-]+$')
  expect(plan).toContain('^[1-5]$')
  expect(env.OPENROUTER_CEILING).toBe('10')
  expect(jobs.opencode.strategy['max-parallel']).toBe(1)
  expect(JSON.stringify(env)).not.toContain('secrets.')
  for (const agent of ['claude', 'opencode'] as const) {
    const job = jobs[agent]
    expect(job.needs).toBe('plan')
    expect(job.strategy.matrix.run).toBe('${{ fromJSON(needs.plan.outputs.runs) }}')
    expect(JSON.stringify(job.env ?? {})).not.toContain('secrets.')
    const { steps } = job
    const index = (part: string) => steps.findIndex((step) => step.run?.includes(part))
    const make = index('npm create --yes automata@"$STARTER" game')
    const checks = steps.flatMap((step, position) =>
      step.run?.includes('npx --no-install "$GAME_CLI" check') ? [position] : [],
    )
    const baseline = index('git init')
    const run = index(`/node_modules/.bin/${agent}`)
    const report = index(`fresh-agent-report.ts ${agent} `)
    const guard = index('fresh-agent-report.ts no-keys')
    const upload = steps.findIndex((step) => step.uses?.startsWith('actions/upload-artifact@'))
    expect(checks).toHaveLength(2)
    const [before = -1, after = -1] = checks
    const order = [make, before, baseline, run, after, report, guard, upload]
    expect(order).toEqual([...new Set(order)].toSorted((left, right) => left - right))
    expect(make).toBeGreaterThanOrEqual(0)
    expect(steps[make]?.run).toContain('npm install --no-audit --no-fund')
    expect(steps[before]?.run).toBe('npx --no-install "$GAME_CLI" check')
    expect(steps[baseline]?.run).toContain('git rev-parse HEAD > "$RUNNER_TEMP/out/baseline"')
    expect(steps[after]?.run).toContain('git diff')
    expect(steps[after]?.run).toContain('"$RUNNER_TEMP/out/baseline"')
    expect(steps[after]?.run).toContain('"$RUNNER_TEMP/keep/change.patch"')
    expect(steps[run]?.run).toContain(prompt)
    expect(steps[run]?.['working-directory']).toBe('${{ runner.temp }}/game')
    expect(steps[report]?.run).toContain('"$CHECKED"')
    expect(steps[upload]?.with?.path?.trim().split('\n')).toEqual([
      '${{ runner.temp }}/keep/change.patch',
      '${{ runner.temp }}/keep/report.json',
    ])
    const ceiling = index('fresh-agent-report.ts ceiling')
    if (agent === 'claude') {
      expect(steps[run]?.run).toMatch(/--max-budget-usd 2\s/)
      expect(steps[run]?.run).toContain('--mcp-config .mcp.json')
      expect(steps[run]?.run).toContain('--strict-mcp-config')
    } else {
      expect(ceiling).toBeGreaterThan(baseline)
      expect(ceiling).toBeLessThan(run)
      expect(steps[ceiling]?.run).toContain('"$OPENROUTER_CEILING"')
    }
    for (const [position, step] of steps.entries()) {
      if (![run, ceiling, guard].includes(position)) expect(JSON.stringify(step)).not.toContain('secrets.')
      expect(step.run ?? '').not.toContain('${{')
    }
  }
  expect(workflow).not.toContain('index.html')
  expect(workflow).not.toContain('cat "$RUNNER_TEMP/keep/')
  expect(workflow).toContain('Made the change')
  expect(workflow).toContain('Starter version')
})

test('the prompt gives the task and nothing about the framework', () => {
  const task = readFileSync(prompt, 'utf8')
  expect(task.trimEnd().split('\n').length).toBeLessThanOrEqual(12)
  expect(task).toContain('yellow squares')
  expect(task).toContain('at the top')
  expect(task).toContain('"Reached"')
  expect(task).not.toMatch(/automata|npm|config\/|screens\/|content\/|hud|\.json|SKILL|AGENTS|MCP/i)
})
