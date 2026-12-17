// CI asks npm's registry for pnpm and for the newcomer journey's packages only on a cold cache
// (`docs/superpowers/specs/2026-12-03-ci-npm-cache-design.md`). These checks keep that shape from drifting.
import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaultWorkers } from '../scripts/select-browser-tests.ts'

const root = new URL('..', import.meta.url).pathname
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

const { jobs } = Bun.YAML.parse(ci) as {
  jobs: {
    browser: { strategy: { matrix: { piece: number[] } } }
    gate: { needs: string[]; if: string; steps: [{ env: { APPLIES: string } }] }
  }
}
const pieceNumbers = jobs.browser.strategy.matrix.piece
const pieces = pieceNumbers.length

test('the gate always checks every upstream job', () => {
  const upstream = Object.keys(jobs)
    .filter((name) => name !== 'gate')
    .toSorted()
  expect(jobs.gate.if).toBe('always()')
  expect(jobs.gate.needs.toSorted()).toEqual(upstream)
  const applies = jobs.gate.steps[0].env.APPLIES.replaceAll(/\$\{\{[^}]+\}\}/g, 'true')
  expect(Object.keys(JSON.parse(applies)).toSorted()).toEqual(upstream)
})

// How many steps use the setup step with its 3-minute bound.
const setupSteps = (text: string) =>
  [...text.matchAll(/- uses: \.\/\.github\/actions\/setup-pnpm\n\s+timeout-minutes: 3\n/g)].length

describe('pnpm comes from our cached setup step', () => {
  test('no workflow that runs on pull requests uses pnpm/action-setup', () => {
    expect(ci).not.toContain('pnpm/action-setup')
    expect(preview).not.toContain('pnpm/action-setup')
  })

  test('every job that used it now uses the setup step, bounded at 3 minutes', () => {
    expect(setupSteps(ci)).toBe(5)
    expect(setupSteps(preview)).toBe(1)
    for (const name of ['lint', 'typecheck', 'test', 'build', 'browser']) expect(setupSteps(job(ci, name))).toBe(1)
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

// Sized runs (`docs/superpowers/specs/2026-12-08-sized-ci-runs-design.md`): these keep `ci.yml` from drifting back.
describe('sized browser runs', () => {
  test('marking a draft ready starts no second run', () => {
    const triggers = ci.slice(ci.indexOf('\non:\n'), ci.indexOf('\npermissions:')).replaceAll(/^\s*#.*$/gm, '')
    expect(triggers).toContain('types: [opened, synchronize, reopened]')
    expect(triggers).not.toContain('ready_for_review')
  })

  test("the browser job's checkout reaches the merge commit's first parent", () => {
    expect(step(browser, '- uses: actions/checkout@')).toContain('fetch-depth: 2')
  })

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

  test('browser-all checks every piece, its manifest and both its reports, and records times from all of them', () => {
    const all = job(ci, 'browser-all')
    const check = step(all, '- run: node scripts/check-browser-shards.ts')
    const times = step(all, "- if: github.event_name == 'push' && github.ref == 'refs/heads/main'\n        run:")
    // Told the folder and the matrix count only: a list of files by name is how a piece went missing before.
    const byFolder = `--reports reports --pieces ${pieces}`
    for (const text of [check, times]) {
      expect(text).toMatch(new RegExp(`${byFolder}(?:\\s|$)`))
      expect(text).not.toMatch(/--manifest |reports\/piece-\d|reports\/manifest-\d/)
    }
  })

  test('only a push to main records the times', () => {
    const all = job(ci, 'browser-all')
    const save = step(
      all,
      "- if: github.event_name == 'push' && github.ref == 'refs/heads/main'\n        uses: actions/cache/save@",
    )
    expect(save).toContain('key: browser-times-v1-${{ github.sha }}')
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

  test('the setup fails when the three Playwright versions differ', () => {
    const version = setupBrowsers.split(/\n {4}- /).find((part) => part.startsWith('id: version')) ?? ''
    expect(version).toContain("devDependencies['@playwright/test']")
    expect(version).toMatch(/for package in tools art; do[\s\S]*dependencies\['playwright-core'\][\s\S]*exit 1/)
  })
})

// Owner, 14:03 UTC 2026-12-09: one red browser piece must not cancel the others, so one run names every failure.
describe('every browser piece runs to its end', () => {
  test('the browser matrix does not fail fast', () => {
    expect(browser).toMatch(/\n {4}strategy:\n {6}fail-fast: false\n {6}matrix:\n/)
  })
})

// Owner, 2026-12-15 ("can we do both"): a download in a setup step counts against the job's limit; the old image's
// stalled for 4.5 and 10 minutes (`docs/superpowers/flaky/2026-12-15-playwright-image-pull-stall.md`), so a piece
// gets 15 minutes.
describe('a slow download in a setup step leaves the tests their time', () => {
  test('each browser piece may run 15 minutes', () => {
    expect(browser).toMatch(/\n {4}timeout-minutes: 15\n/)
  })
})
