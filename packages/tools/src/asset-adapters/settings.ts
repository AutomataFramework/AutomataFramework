import type { Problem } from '@automataframework/core'
import { lstatSync, readFileSync } from 'node:fs'
import { join, matchesGlob } from 'node:path'
import { parseEnv } from 'node:util'
import { z } from 'zod'
import { capabilities, type AssetAdapter } from './contract/contract.ts'

const projectFile = 'automata.adapters.json'
const text = z.string().trim().min(1)
const dollars = z.number().finite().nonnegative()
const byCapability = z.partialRecord(z.enum(capabilities), text)
const projectSchema = z.strictObject({
  format: z.literal(1),
  prefer: byCapability.optional(),
  off: z.array(text).optional(),
  models: z.record(text, text).optional(),
  promptSuffix: byCapability.optional(),
  budgetUsd: dollars.optional(),
})
const adapterSchema = z.strictObject({
  baseUrl: z.url({ protocol: /^https?$/ }).optional(),
  allowRemote: z.boolean().optional(),
  command: z.array(text).min(1).optional(),
  server: text.optional(),
  workflow: text.optional(),
  clearance: text.optional(),
  perCallUsd: dollars.optional(),
})
const globalSchema = projectSchema.extend({
  secrets: z.record(z.string().regex(/^[A-Za-z_]\w*$/), text).optional(),
  adapters: z.record(text, adapterSchema).optional(),
})
type Environment = Readonly<Record<string, string | undefined>>

function read(path: string) {
  const info = lstatSync(path, { throwIfNoEntry: false })
  if (!info) return
  if (!info.isFile()) throw Error('Use a regular file for adapter settings.')
  return readFileSync(path, 'utf8')
}

function settings<Value>(source: string | undefined, schema: z.ZodType<Value>, file: string) {
  try {
    return schema.parse(source === undefined ? { format: 1 } : JSON.parse(source))
  } catch {
    throw Error('Check the format and fields in ' + file + '.')
  }
}

function projectSettings(root: string) {
  return settings(read(join(root, projectFile)), projectSchema, projectFile)
}

export function checkProjectAdapterSettings(root: string): Problem[] {
  try {
    projectSettings(root)
    return []
  } catch {
    return [
      {
        file: projectFile,
        line: 1,
        message: 'Invalid asset adapter settings.',
        fix: 'Use format 1 with only prefer, off, models, promptSuffix and budgetUsd. Keep secrets out of this file.',
      },
    ]
  }
}

function userSettings(env: Environment) {
  const home = env.HOME || env.USERPROFILE
  const folder = env.XDG_CONFIG_HOME || (home && join(home, '.config'))
  const path = folder && join(folder, 'automata', 'adapters.json')
  if (path && process.platform !== 'win32') {
    const info = lstatSync(path, { throwIfNoEntry: false })
    if (info && (info.mode & 0o077) !== 0) throw Error('Run chmod 600 on adapters.json.')
  }
  return settings(path ? read(path) : undefined, globalSchema, 'adapters.json')
}

function localSecrets(root: string): Environment {
  const path = join(root, '.env.local')
  if (!lstatSync(path, { throwIfNoEntry: false })) return {}
  let ignored = false
  for (const line of read(join(root, '.gitignore'))?.split(/\r?\n/) ?? []) {
    const pattern = line.trimEnd()
    if (/^\/?\.env(?:\.local|\.\*|\*)$/.test(pattern)) ignored = true
    // Prefix both strings so glob wildcards match the leading dot as they do in a Git ignore rule.
    if (pattern.startsWith('!') && matchesGlob('x.env.local', 'x' + pattern.replace(/^!\/?(?:\*\*\/)?/, '')))
      ignored = false
  }
  if (!ignored) throw Error('Add .env.local to .gitignore.')
  return parseEnv(read(path) ?? '')
}

function validateServer(adapter: AssetAdapter, options: z.output<typeof adapterSchema>) {
  if (!options.baseUrl) return
  const url = new URL(options.baseUrl)
  if (url.username || url.password || url.search || url.hash)
    throw Error('Use a base URL without credentials, query or fragment.')
  const local = url.hostname === 'localhost' || url.hostname === '[::1]' || /^127(?:\.\d+){3}$/.test(url.hostname)
  if (adapter.authMode === 'local' && !local && !options.allowRemote)
    throw Error('Use a loopback baseUrl or set allowRemote to true in adapters.json.')
}

export function loadAdapterSettings(root: string, env: Environment, adapters: readonly AssetAdapter[]) {
  const user = userSettings(env)
  const project = projectSettings(root)
  const local = localSecrets(root)
  const loaded = new Set<string>()
  const secrets = new Map<string, string>()
  for (const adapter of adapters) {
    validateServer(adapter, user.adapters?.[adapter.id] ?? {})
    for (const name of adapter.secrets ?? []) {
      for (const source of [user.secrets, local, env]) {
        const value = source && Object.hasOwn(source, name) && source[name]
        if (!value) continue
        secrets.set(name, value)
        if (value.length >= 8) loaded.add(value)
      }
    }
  }
  const masks = [...loaded].toSorted((left, right) => right.length - left.length)
  const budgets = [user.budgetUsd, project.budgetUsd].filter((value) => value !== undefined)
  return {
    prefer: { ...user.prefer, ...project.prefer },
    off: new Set([...(user.off ?? []), ...(project.off ?? [])]),
    models: { ...user.models, ...project.models },
    promptSuffix: { ...user.promptSuffix, ...project.promptSuffix },
    budgetUsd: budgets.length ? Math.min(...budgets) : undefined,
    adapters: user.adapters ?? {},
    secrets: Object.fromEntries(secrets),
    redact(value: string) {
      for (const secret of masks) value = value.replaceAll(secret, '[secret]')
      return value
    },
  }
}
