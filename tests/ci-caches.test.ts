// CI asks npm's registry for pnpm and for the newcomer journey's packages only on a cold cache
// (`docs/superpowers/specs/2026-12-03-ci-npm-cache-design.md`). These checks keep that shape from drifting.
import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaultWorkers } from '../scripts/select-browser-tests.ts'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')
const ci = read('.github/workflows/ci.yml')
const preview = read('.github/workflows/preview.yml')

// The text of one job, from its key to the next job's.
function job(workflow: string, name: string): string {
  const start = workflow.indexOf(`\n  ${name}:\n`)
  if (start < 0) throw new Error(`no job ${name}`)
  const next = workflow.slice(start + 1).search(/\n  [\w-]+:\n/)
  return next < 0 ? workflow.slice(start) : workflow.slice(start, start + 1 + next)
}

// The text of the step whose first line holds `marker`, up to the next step.
function step(text: string, marker: string): string {
  const start = text.indexOf(marker)
  if (start < 0) throw new Error(`no step with ${marker}`)
  const next = text.slice(start + marker.length).search(/\n {6}- /)
  return next < 0 ? text.slice(start) : text.slice(start, start + marker.length + next)
}

// The text of the one step that holds `content`.
function stepHolding(text: string, content: string): string {
  const steps = text.split(/\n {6}(?=- )/).filter((part) => part.includes(content))
  if (steps.length !== 1) throw new Error(`${steps.length} steps hold ${content}`)
  return steps[0] ?? ''
}

const browser = job(ci, 'browser')

interface WorkflowStep {
  env?: Record<string, string>
  id?: string
  uses?: string
  run?: string
  if?: string
  'timeout-minutes'?: number
  with?: Record<string, string | boolean>
}

const { jobs } = Bun.YAML.parse(ci) as {
  jobs: {
    timings: { steps: WorkflowStep[] }
    shaders: { steps: WorkflowStep[] }
    browser: { strategy: { matrix: { piece: number[] } } }
  }
}
const pieceNumbers = jobs.browser.strategy.matrix.piece
const pieces = pieceNumbers.length

// How many steps use the setup step with its 3-minute bound.
const setupSteps = (text: string) =>
  [...text.matchAll(/- uses: \.\/\.github\/actions\/setup-pnpm\n\s+timeout-minutes: 3\n/g)].length

describe('pnpm comes from our cached setup step', () => {
  test('no workflow that runs on pull requests uses pnpm/action-setup', () => {
    expect(ci).not.toContain('pnpm/action-setup')
    expect(preview).not.toContain('pnpm/action-setup')
  })

  test('every job that used it now uses the setup step, bounded at 3 minutes', () => {
    expect(setupSteps(ci)).toBe(6)
    expect(setupSteps(preview)).toBe(1)
    for (const name of ['fast', 'unit', 'shaders', 'baker', 'timings', 'browser'])
      expect(setupSteps(job(ci, name))).toBe(1)
  })
})

describe("the newcomer journey's npm cache", () => {
  test('is restored in every piece with no fallback keys', () => {
    const restore = step(browser, '- id: journey-cache')
    expect(restore).toMatch(/uses: actions\/cache\/restore@[0-9a-f]{40}/)
    expect(restore).toContain('key: npm-journey-')
    expect(browser).not.toMatch(/^\s*restore-keys:/m)
  })

  test('is saved only on a miss, after the tests passed, by a piece that filled it', () => {
    const save = step(
      browser,
      "- if: success() && steps.journey-cache.outputs.cache-hit != 'true' && steps.journey-ran.outputs.filled == 'true'",
    )
    expect(save).toMatch(/uses: actions\/cache\/save@[0-9a-f]{40}/)
    expect(save).toContain('key: ${{ steps.journey-cache.outputs.cache-primary-key }}')
  })

  test('is the folder npm uses in the tests, and npm goes offline on a hit', () => {
    // Found by what it holds, not by its command, which sized runs change.
    const tests = stepHolding(browser, 'npm_config_offline:')
    expect(tests).toMatch(/^- run: pnpm test:browser /)
    expect(tests).toContain("npm_config_offline: ${{ steps.journey-cache.outputs.cache-hit == 'true' }}")
  })
})

test('every action from outside the repo is pinned to a commit', () => {
  const files = [
    ...readdirSync(join(root, '.github/workflows')).map((name) => `.github/workflows/${name}`),
    ...readdirSync(join(root, '.github/actions')).map((name) => `.github/actions/${name}/action.yml`),
  ]
  const unpinned = files.flatMap((file) =>
    [...read(file).matchAll(/^\s*(?:- )?uses: (\S+)/gm)]
      .map((match) => match[1] ?? '')
      .filter((action) => !action.startsWith('./') && !/@[0-9a-f]{40}$/.test(action))
      .map((action) => `${file}: ${action}`),
  )
  expect(unpinned).toEqual([])
})

describe('main browser runs', () => {
  test('each piece runs the chosen tests from its list, two files at a time', () => {
    expect(step(browser, '- id: select')).toContain('node scripts/select-browser-tests.ts --piece "$PIECE"')
    const tests = stepHolding(browser, 'npm_config_offline:')
    expect(tests).toContain('--test-list=selected/piece.txt')
    expect(tests).toContain('--workers=2')
    expect(tests).toContain("if: steps.select.outputs.run == 'true'")
    expect(browser).not.toContain('--shard=')
  })

  test("then the selector's alone files, one at a time, into a report of their own", () => {
    const lone = step(browser, '- run: pnpm test:browser --test-list=selected/alone.txt')
    expect(lone).toContain('--workers=1')
    expect(lone).toContain("if: steps.select.outputs.alone == 'true'")
    expect(lone).toContain('PLAYWRIGHT_JSON_OUTPUT_FILE: reports/piece-${{ matrix.piece }}-alone.json')
    expect(browser.indexOf('selected/alone.txt')).toBeGreaterThan(browser.indexOf('selected/piece.txt'))
  })

  test('each piece uploads available reports after failures and requires files after selection', () => {
    const upload = stepHolding(browser, 'name: browser-report-${{ matrix.piece }}')
    expect(upload).toContain('uses: actions/upload-artifact@')
    expect(upload).toContain('if: always()\n')
    expect(upload).toContain('path: reports/\n')
    expect(upload).toContain("if-no-files-found: ${{ steps.select.outcome == 'success' && 'error' || 'ignore' }}")
  })

  test('browser-all checks every piece, its manifest and both its reports, and records times from all of them', () => {
    const all = job(ci, 'browser-all')
    const check = step(all, '- run: node scripts/check-browser-shards.ts')
    const times = step(all, '- run: node scripts/browser-times.ts')
    // Told the folder and the matrix count only: a list of files by name is how a piece went missing before.
    const byFolder = `--reports reports --pieces ${pieces}`
    for (const text of [check, times]) {
      expect(text).toMatch(new RegExp(`${byFolder}(?:\\s|$)`))
      expect(text).not.toMatch(/--manifest |reports\/piece-\d|reports\/manifest-\d/)
    }
  })

  test('the 3D packages are left out, and only there', () => {
    expect(step(browser, '- id: select')).toContain(' --exclude-3d ')
    expect(ci.match(/--exclude-3d/g)).toHaveLength(1)
  })

  test('a sized run adds its times to those recorded before it', () => {
    const times = step(job(ci, 'browser-all'), '- run: node scripts/browser-times.ts')
    expect(times).toContain('--base-env BROWSER_TIMES')
    expect(times).toContain('BROWSER_TIMES: ${{ needs.timings.outputs.times }}')
  })

  test('only a push to main records the times', () => {
    const all = job(ci, 'browser-all')
    const save = step(all, '- uses: actions/cache/save@')
    expect(job(ci, 'timings')).toContain('restore-keys: browser-times-v2-')
    expect(browser).toContain('BROWSER_TIMES: ${{ needs.timings.outputs.times }}')
    expect(save).toContain('key: browser-times-v2-${{ github.sha }}')
    const saves = [...ci.matchAll(/uses: actions\/cache\/save@[\s\S]*?key: (\S+)/g)].map((match) => match[1])
    expect(saves.filter((key) => key?.startsWith('browser-times'))).toHaveLength(1)
  })
})

describe('the browser matrix sets the number of pieces', () => {
  test('the matrix runs all ten pieces in order', () => {
    expect(pieceNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  test('the job name shows the matrix size', () => {
    expect(browser).toContain(`name: browser \${{ matrix.piece }} of ${pieces}\n`)
  })

  test('the selector is told N', () => {
    expect(step(browser, '- id: select')).toMatch(new RegExp(`select-browser-tests\\.ts [^\\n]*--pieces ${pieces} `))
  })

  test('the workers on the command line are the workers the selector packs for', () => {
    const select = step(browser, '- id: select')
    const told = /--workers (\d+)/.exec(select)?.[1]
    const packedFor = told === undefined ? defaultWorkers : Number(told)
    const tests = stepHolding(browser, 'npm_config_offline:')
    expect(tests).toContain(`--workers=${packedFor} `)
  })
})

// The browser job downloads no image: it runs on the plain runner, and the browsers and their system packages come
// from caches (`docs/superpowers/specs/2026-12-15-cached-browsers-design.md`). These keep it from drifting back.
describe('the browsers come from caches, not an image', () => {
  // Read as empty when missing, so each pin below fails on its own instead of the whole block.
  const setupBrowsers = existsSync(join(root, '.github/actions/setup-browsers/action.yml'))
    ? read('.github/actions/setup-browsers/action.yml')
    : ''
  const setupPnpm = read('.github/actions/setup-pnpm/action.yml')

  test('no job runs in a container, and no workflow names the Playwright image', () => {
    expect(ci).not.toMatch(/^\s*container:/m)
    expect(ci).not.toContain('mcr.microsoft.com')
  })

  test("the browser job runs on the image's Ubuntu, named", () => {
    expect(browser).toMatch(/\n {4}runs-on: ubuntu-24\.04\n/)
  })

  test('the browser job sets up the browsers once, after pnpm install, bounded at 5 minutes', () => {
    const uses = [...browser.matchAll(/- uses: \.\/\.github\/actions\/setup-browsers\n\s+timeout-minutes: 5\n/g)]
    expect(uses).toHaveLength(1)
    expect(browser.match(/setup-browsers/g)).toHaveLength(1)
    expect(browser.indexOf('setup-browsers')).toBeGreaterThan(browser.indexOf('- run: pnpm install --frozen-lockfile'))
  })

  test('timings checks both exact cache entries and installs only on a miss', () => {
    const { steps } = jobs.timings
    const { runs } = Bun.YAML.parse(setupBrowsers) as { runs: { steps: WorkflowStep[] } }
    for (const id of ['browsers', 'packages']) {
      const lookup = steps.find((entry) => entry.id === id)
      const restore = runs.steps.find((entry) => entry.id === id)
      expect(lookup?.uses).toStartWith('actions/cache/restore@')
      expect(lookup?.with).toEqual({ ...restore?.with, 'lookup-only': true })
    }
    const cold = "steps.browsers.outputs.cache-hit != 'true' || steps.packages.outputs.cache-hit != 'true'"
    for (const action of ['actions/setup-pnpm', 'actions/setup-node@', 'actions/setup-browsers'])
      expect(steps.find((entry) => entry.uses?.includes(action))?.if).toBe(cold)
    expect(steps.find((entry) => entry.run?.includes('pnpm --filter . install --frozen-lockfile'))?.if).toBe(cold)
    expect(steps.find((entry) => entry.uses?.endsWith('/setup-browsers'))?.['timeout-minutes']).toBe(5)
  })

  test('shaders reads the shared browser cache and installs only Chromium on a miss', () => {
    const { steps } = jobs.shaders
    const { runs } = Bun.YAML.parse(setupBrowsers) as { runs: { steps: WorkflowStep[] } }
    const restore = steps.find((entry) => entry.id === 'browsers')
    expect(restore?.uses).toStartWith('actions/cache/restore@')
    expect(restore?.with).toEqual(runs.steps.find((entry) => entry.id === 'browsers')?.with)
    expect(restore?.env?.TAR_OPTIONS).toBe('--exclude=webkit-* --exclude=chromium-[0-9]*')
    expect(steps.find((entry) => entry.id === 'version')?.run).toContain("devDependencies['@playwright/test']")
    expect(steps.filter((entry) => entry.run?.includes('playwright install'))).toEqual([
      { if: "steps.browsers.outputs.cache-hit != 'true'", run: 'pnpm exec playwright install --only-shell chromium' },
    ])
    for (const { uses, run } of steps) {
      expect(uses ?? '').not.toMatch(/setup-browsers|cache\/save/)
      expect(run ?? '').not.toMatch(/webkit/i)
    }
  })

  test('setup-pnpm has one kind of job, so no `where`', () => {
    expect(setupPnpm).not.toMatch(/^\s*where:/m)
    expect(setupPnpm).not.toContain('inputs.where')
    expect(ci).not.toMatch(/^\s*where:/m)
  })

  test("the newcomer journey's npm cache is in the runner's home, under a key that no container entry holds", () => {
    expect(stepHolding(browser, 'npm_config_offline:')).toContain('npm_config_cache: /home/runner/.npm-journey')
    expect(step(browser, '- id: journey-cache')).toContain('key: npm-journey-${{ runner.os }}-v2-')
    expect(browser).not.toContain('/github/home')
  })

  test('both restores give up after a bounded wait and fall back to a download', () => {
    const restores = setupBrowsers
      .split(/\n {4}- /)
      .filter((part) => /uses: actions\/cache\/restore@[0-9a-f]{40}/.test(part))
    expect(restores).toHaveLength(2)
    for (const restore of restores) expect(restore).toMatch(/SEGMENT_DOWNLOAD_TIMEOUT_MINS: '\d+'/)
  })

  test('neither cache key falls back to another entry', () => {
    expect(setupBrowsers).not.toMatch(/^\s*restore-keys:/m)
    expect(setupBrowsers).toContain('key: playwright-browsers-${{ runner.os }}-v1-')
    expect(setupBrowsers).toContain('key: playwright-packages-${{ steps.version.outputs.image }}-v1-')
  })

  test('the setup fails when the two Playwright versions differ', () => {
    const version = setupBrowsers.split(/\n {4}- /).find((part) => part.startsWith('id: version')) ?? ''
    expect(version).toContain("devDependencies['@playwright/test']")
    expect(version).toMatch(/for package in tools; do[\s\S]*dependencies\['playwright-core'\][\s\S]*exit 1/)
  })
})

// Owner, 14:03 UTC 2026-12-09: one red browser piece must not cancel the others, so one run names every failure.
describe('every browser piece runs to its end', () => {
  test('the browser matrix does not fail fast', () => {
    expect(browser).toMatch(/\n {4}strategy:\n {6}fail-fast: false\n {6}matrix:\n/)
  })
})

test('each browser piece has 40 minutes for setup and the full suite', () => {
  expect(browser).toMatch(/\n {4}timeout-minutes: 40\n/)
})

test('preview installs the pinned Wrangler only on a miss before using the token', () => {
  const cache = step(preview, '- id: wrangler-cache')
  expect(cache).toContain('uses: actions/cache/restore@')
  expect(cache).toContain('path: ~/preview-wrangler')
  expect(cache).toContain('key: preview-${{ runner.os }}-${{ runner.arch }}-${{ env.WRANGLER }}')
  const install = stepHolding(preview, 'npm install --prefix')
  expect(install).toContain("if: steps.wrangler-cache.outputs.cache-hit != 'true'")
  expect(install).toContain('timeout-minutes: 3')
  expect(install).toContain('npm_config_fetch_timeout:')
  expect(install).toContain('"$HOME/preview-wrangler" "$WRANGLER"')
  expect(install).not.toContain('secrets.')
  const save = stepHolding(preview, 'uses: actions/cache/save@')
  expect(save).toContain("if: steps.wrangler-cache.outputs.cache-hit != 'true'")
  expect(save).toContain('path: ~/preview-wrangler')
  expect(save).toContain('key: ${{ steps.wrangler-cache.outputs.cache-primary-key }}')
  expect(preview.indexOf(save)).toBeGreaterThan(preview.indexOf(install))
  expect(preview.indexOf(save)).toBeLessThan(preview.indexOf('id: deploy'))
  for (const command of ['deploy', 'versions upload'])
    expect(preview).toContain(`"$HOME/preview-wrangler/node_modules/.bin/wrangler" ${command}`)
})

test('both fresh runs bound installs and save only npm content before using keys', () => {
  const workflow = Bun.YAML.parse(read('.github/workflows/fresh-agent.yml')) as {
    env: Record<string, string>
    jobs: Record<string, { steps: WorkflowStep[] }>
  }
  expect(workflow.env.npm_config_fetch_timeout).toBe('30000')
  for (const name of ['claude', 'opencode']) {
    const steps = workflow.jobs[name]?.steps ?? []
    const restore = steps.findIndex((entry) => entry.uses?.startsWith('actions/cache/restore@'))
    const make = steps.findIndex((entry) => entry.run?.includes('npm create'))
    const install = steps.findIndex((entry) => entry.run?.includes('npm install --silent'))
    const save = steps.findIndex((entry) => entry.uses?.startsWith('actions/cache/save@'))
    const secret = steps.findIndex((entry) => JSON.stringify(entry).includes('secrets.'))
    expect(restore).toBeGreaterThanOrEqual(0)
    expect(restore < make && make < install && install < save && save < secret).toBe(true)
    for (const index of [restore, save]) expect(steps[index]?.with?.path).toBe('~/.npm/_cacache')
    expect(steps[restore]?.with?.key).toContain('${{ github.job }}')
    expect(steps[make]?.run).toContain('npm create --yes automata@"$STARTER" game')
    for (const index of [make, install]) {
      expect(steps[index]?.['timeout-minutes']).toBe(3)
      expect(steps[index]?.run).toContain('--prefer-offline')
    }
  }
})
