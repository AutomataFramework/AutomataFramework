// Usage:
//   node scripts/fresh-agent-report.ts claude <result> <game> <seconds> <true|false>
//   node scripts/fresh-agent-report.ts opencode <events> <game> <seconds> <model> <usd> <true|false>
// The last argument says whether the game passed its check after the run.
// For OpenCode, <usd> is what the OpenRouter key's usage grew by over the run (OpenRouter's own count).
//
// Two guards the workflow runs too:
//   node scripts/fresh-agent-report.ts ceiling <OpenRouter /api/v1/key answer file> <dollars>
//     fails unless the key has a credit limit and at most <dollars> left on it, so OpenCode's spend has a ceiling.
//   KEYS=<secret> node scripts/fresh-agent-report.ts no-keys <folder>
//     fails if any file in <folder> holds the value of KEYS, so no key reaches a public artifact.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** One run, as the cost card reads it. */
export interface Report {
  agent: 'claude' | 'opencode'
  model: string
  starter: string
  checked: boolean
  changed: boolean
  made: boolean
  seconds: number
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number }
  usd: number
}

const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

export function changeMade(hud: string | null, words: string | null): boolean {
  if (!hud || !words) return false
  try {
    const screen = JSON.parse(hud) as { items?: unknown }
    const labels = JSON.parse(words) as Record<string, unknown>
    return (
      Array.isArray(screen?.items) &&
      !Array.isArray(labels) &&
      screen.items.some(
        (item) =>
          item?.shows === 'game.yard.reached' &&
          item.where === 'top' &&
          typeof item.label === 'string' &&
          labels?.[item.label] === 'Reached',
      )
    )
  } catch {
    return false
  }
}

function read(path: string): string | null {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

function starterVersion(folder: string): string {
  try {
    const manifest = JSON.parse(read(join(folder, 'package.json')) ?? '{}')
    const version = manifest.dependencies?.['@automataframework/tools']
    return typeof version === 'string' ? version : 'unknown'
  } catch {
    return 'unknown'
  }
}

/** The tokens, dollars and model from Claude Code's `--output-format json` result. */
export function readClaude(text: string): Pick<Report, 'model' | 'tokens' | 'usd'> {
  const result = JSON.parse(text) as {
    total_cost_usd?: number
    usage?: Record<string, unknown>
    modelUsage?: Record<string, unknown>
  }
  const usage = result.usage ?? {}
  return {
    model: Object.keys(result.modelUsage ?? {}).join(', ') || 'unknown',
    tokens: {
      input: num(usage.input_tokens),
      output: num(usage.output_tokens),
      cacheRead: num(usage.cache_read_input_tokens),
      cacheWrite: num(usage.cache_creation_input_tokens),
    },
    usd: num(result.total_cost_usd),
  }
}

/** The tokens and dollars summed over OpenCode's `--format json` events (each finished step carries its own). */
export function readOpenCode(text: string): Pick<Report, 'tokens'> & { usd: number } {
  const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
  let usd = 0
  for (const line of text.split('\n')) {
    let event: unknown
    try {
      event = JSON.parse(line)
    } catch {
      continue
    }
    const part = (event as { part?: { type?: string; tokens?: Record<string, unknown>; cost?: unknown } })?.part
    if (part?.type !== 'step-finish') continue
    const t = part.tokens ?? {}
    const cache = (t.cache ?? {}) as Record<string, unknown>
    tokens.input += num(t.input)
    tokens.output += num(t.output) + num(t.reasoning)
    tokens.cacheRead += num(cache.read)
    tokens.cacheWrite += num(cache.write)
    usd += num(part.cost)
  }
  return { tokens, usd }
}

/** Why the OpenRouter key may not be used, or null when its credit limit leaves at most `ceiling` dollars. */
export function overCeiling(answer: string, ceiling: number): string | null {
  const data = (JSON.parse(answer) as { data?: { limit?: unknown; limit_remaining?: unknown } }).data ?? {}
  if (typeof data.limit !== 'number') return 'The OpenRouter key has no credit limit. Set one on openrouter.ai first.'
  const left = typeof data.limit_remaining === 'number' ? data.limit_remaining : data.limit
  if (left > ceiling)
    return `The OpenRouter key has $${left} left, over the $${ceiling} ceiling. Lower its limit first.`
  return null
}

/** The files in `folder` (not in folders below it) that hold any of `keys`. */
export function filesWithKeys(folder: string, keys: readonly string[]): string[] {
  const real = keys.map((key) => key.trim()).filter((key) => key.length >= 8)
  if (real.length === 0) throw new Error('No key was given to look for.')
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => {
      const text = readFileSync(join(folder, name), 'latin1')
      return real.some((key) => text.includes(key))
    })
}

function main(): void {
  const [command, first, second] = process.argv.slice(2)
  if (command === 'ceiling' && first && second) {
    const why = overCeiling(readFileSync(first, 'utf8'), Number(second))
    if (why !== null) throw new Error(why)
    console.log(`The OpenRouter key has a credit limit, with at most $${second} left.`)
    return
  }
  if (command === 'no-keys' && first) {
    const found = filesWithKeys(first, (process.env.KEYS ?? '').split('\n'))
    if (found.length > 0) throw new Error(`A key is in ${found.join(', ')}, so nothing is kept.`)
    console.log('No key is in what is kept.')
    return
  }
  const [agent, file, folder, seconds, ...args] = process.argv.slice(2)
  const status = args.pop()
  if (
    (agent !== 'claude' && agent !== 'opencode') ||
    !file ||
    !folder ||
    !seconds ||
    args.length !== (agent === 'claude' ? 0 : 2) ||
    (status !== 'true' && status !== 'false')
  ) {
    throw new Error(
      'Usage: fresh-agent-report.ts claude|opencode <output file> <game folder> <seconds> [model usd] <true|false>',
    )
  }
  const checked = status === 'true'
  const changed = changeMade(read(join(folder, 'public/screens/hud.json')), read(join(folder, 'messages/en.json')))
  const starter = process.env.STARTER_VERSION ?? starterVersion(folder)
  const result = { starter, checked, changed, made: checked && changed, seconds: Number(seconds) }
  const text = read(file) ?? ''
  let report: Report
  if (agent === 'claude') {
    let usage: Pick<Report, 'model' | 'tokens' | 'usd'>
    try {
      usage = readClaude(text)
    } catch {
      console.error('Claude Code left no result to read.')
      usage = readClaude('{}')
    }
    report = { agent, ...result, ...usage }
  } else {
    const [model, usd] = args
    const usage = readOpenCode(text)
    const billed = Number(usd)
    report = { agent, model: model ?? 'unknown', ...result, tokens: usage.tokens, usd: billed > 0 ? billed : usage.usd }
  }
  console.log(JSON.stringify(report))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error: unknown) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}
