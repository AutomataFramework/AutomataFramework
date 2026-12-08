// CI asks npm's registry for pnpm and for the newcomer journey's packages only on a cold cache
// (`docs/superpowers/specs/2026-12-03-ci-npm-cache-design.md`). These checks keep that shape from drifting.
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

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
