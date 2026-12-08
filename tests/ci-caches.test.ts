// CI asks npm's registry for pnpm and for the newcomer journey's packages only on a cold cache
// (`docs/superpowers/specs/2026-12-03-ci-npm-cache-design.md`). These checks keep that shape from drifting.
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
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

// The number of browser pieces is one Settings line in CLAUDE.md, and `ci.yml` is held to it
// (`docs/superpowers/specs/2026-12-08-more-browser-pieces-design.md`, decision 4).
const pieces = Number(/^- Browser test pieces in CI: (\d+)\./m.exec(read('CLAUDE.md'))?.[1])
const pieceNumbers = Array.from({ length: pieces }, (_, index) => index + 1)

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

  test('the browser job keeps its own pnpm cache entry, since its home folder is elsewhere', () => {
    expect(step(browser, '- uses: ./.github/actions/setup-pnpm')).toContain('where: playwright')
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
    expect(tests).toContain('npm_config_cache: /github/home/.npm-journey')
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
    // Either told the folder and the count, or given every file by name, as before the count was a Settings line.
    const byFolder = `--reports reports --pieces ${pieces}`
    if (check.includes('--reports')) expect(check).toContain(byFolder)
    if (times.includes('--reports')) expect(times).toContain(byFolder)
    for (const piece of pieceNumbers) {
      if (!check.includes('--reports')) expect(check).toContain(`--manifest reports/manifest-${piece}.json`)
      for (const report of [`reports/piece-${piece}.json`, `reports/piece-${piece}-alone.json`]) {
        if (!check.includes('--reports')) expect(check).toContain(report)
        if (!times.includes('--reports')) expect(times).toContain(report)
      }
    }
    for (const text of [check, times])
      expect(text).not.toMatch(new RegExp(`piece-${pieces + 1}[.-]|manifest-${pieces + 1}\\.`))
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

describe('the number of browser pieces is the Settings line', () => {
  test('CLAUDE.md names a whole number of pieces', () => {
    expect(Number.isInteger(pieces) && pieces >= 1).toBe(true)
  })

  test('the matrix runs pieces 1 to N, and the job says "of N"', () => {
    expect(browser).toContain(`        piece: [${pieceNumbers.join(', ')}]\n`)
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
