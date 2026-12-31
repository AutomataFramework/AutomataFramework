import type { Json, Problem } from '@automataframework/core'
import { lstatSync, readFileSync } from 'node:fs'
import { join, matchesGlob } from 'node:path'
import { parseEnv } from 'node:util'
import { z } from 'zod'
import {
  isSprite,
  provenanceSchema,
  type AssetAdapter,
  type AssetBrief,
  type AssetCapability,
  type GenerateOptions,
} from './contract/contract.ts'
import { globalSchema, projectSchema, type BridgeConfig } from './contract/settings.ts'

export type { BridgeConfig } from './contract/settings.ts'

const adapterRecord = globalSchema.shape.adapters.unwrap()
const [direct, ...bridgeSchemas] = adapterRecord.valueType.options
const text = z.string().trim().min(1)
const directWithAudio = direct.extend({
  license: provenanceSchema.shape.license.optional(),
  voices: z.record(text, text).optional(),
  program: text.optional(),
  script: text.optional(),
  soundFont: text.optional(),
})
const userSchema = globalSchema.extend({
  adapters: z.record(adapterRecord.keyType, z.union([directWithAudio, ...bridgeSchemas])).optional(),
})

const isRouter = (name: string) => name === 'fal' || name === 'replicate'
const projectFile = 'automata.adapters.json'
const keys = ['prompt', 'subject', 'seed', 'longest', 'language', 'manner', 'seconds', 'triangles'] as const
export type TemplateKey = (typeof keys)[number]
export const placeholder = /\{([^{}]*)\}/g
export function validateTemplate(value: Json): void {
  if (typeof value === 'string') {
    for (const [token, key] of value.matchAll(placeholder))
      if (!keys.some((name) => name === key)) throw Error('Unknown template placeholder ' + token + '.')
  } else if (value && typeof value === 'object') Object.values(value).forEach(validateTemplate)
}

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
  return settings(path ? read(path) : undefined, userSchema, 'adapters.json')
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

function validateServer(adapter: AssetAdapter | undefined, baseUrl: string, allowRemote = false) {
  if (adapter?.authMode !== 'local') throw Error('Only local adapters can set baseUrl in adapters.json.')
  const url = new URL(baseUrl)
  if (url.username || url.password || url.search || url.hash)
    throw Error('Use a base URL without credentials, query or fragment.')
  const local = url.hostname === 'localhost' || url.hostname === '[::1]' || /^127(?:\.\d+){3}$/.test(url.hostname)
  if (!local && !allowRemote) throw Error('Use a loopback baseUrl or set allowRemote to true in adapters.json.')
}

export function loadAdapterSettings(root: string, env: Environment, adapters: readonly AssetAdapter[]) {
  const user = userSettings(env)
  const project = projectSettings(root)
  const local = localSecrets(root)
  const loaded = new Set<string>()
  const bridges: { name: string; config: BridgeConfig }[] = []
  const options = Object.fromEntries(
    Object.entries(user.adapters ?? {}).map(([name, { apiKey, ...entry }]) => {
      if (apiKey) loaded.add(apiKey)
      if ('kind' in entry) {
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) throw Error('Use a kebab-case bridge name.')
        if (entry.kind === 'mcp') validateTemplate(entry.arguments)
        bridges.push({ name, config: entry })
      }
      if ('models' in entry && entry.models) {
        if (!isRouter(name)) throw Error('Only fal and replicate accept a model table.')
        for (const model of Object.values(entry.models))
          if (!model[name]) throw Error('Provide a ' + name + ' model slug in adapters.json.')
      }
      if ('baseUrl' in entry && entry.baseUrl)
        validateServer(
          adapters.find((adapter) => adapter.name === name),
          entry.baseUrl,
          entry.allowRemote,
        )
      return [name, entry] as const
    }),
  )
  function rank(name: string) {
    if (['comfyui', 'blender', 'local-speech'].includes(name) && !options[name]) return 2
    return Number(isRouter(name))
  }
  const secrets = new Map<string, Map<string, string>>()
  for (const adapter of adapters) {
    const values = new Map<string, string>()
    for (const name of adapter.secrets ?? []) {
      const fromEnv = Object.hasOwn(env, name) && env[name]
      const fromFile = Object.hasOwn(local, name) && local[name]
      if (fromEnv) loaded.add(fromEnv)
      if (fromFile) loaded.add(fromFile)
      const value = fromEnv || fromFile || user.adapters?.[adapter.name]?.apiKey
      if (value) values.set(name, value)
    }
    secrets.set(adapter.name, values)
  }
  const masks = [...loaded].filter((value) => value.length >= 8).toSorted((left, right) => right.length - left.length)
  const budgets = [user.budgetUsd, project.budgetUsd].filter((value) => value !== undefined)
  return {
    bridges,
    orderFor(capability: AssetCapability, selected?: string, kind = '') {
      if (selected) return [selected]
      const defaults = [
        ...adapters,
        ...bridges.map(({ name, config }) => ({ name, capabilities: config.capabilities })),
      ]
        .filter((adapter) => adapter.capabilities.includes(capability))
        .map((adapter) => adapter.name)
        .filter((name) => {
          if (capability !== 'pbr' || name !== 'replicate') return true
          const entry = options.replicate
          return (
            entry && 'models' in entry && Object.values(entry.models ?? {}).some((model) => model.capability === 'pbr')
          )
        })
        .toSorted((left, right) => rank(left) - rank(right))
      const preferred = [...(project.prefer?.[capability] ?? []), ...(user.prefer?.[capability] ?? [])]
      if (isSprite(kind) && defaults.includes('pixellab')) preferred.push('pixellab')
      if (capability === 'music' && defaults.includes('stable-audio')) preferred.push('stable-audio')
      return [...new Set([...preferred, ...defaults])].filter((name) => name !== 'pixellab' || isSprite(kind))
    },
    modelFor(name: string, model?: string) {
      return model ?? project.models?.[name] ?? options[name]?.model
    },
    estimateFor(adapter: AssetAdapter, brief: AssetBrief, generation: GenerateOptions) {
      const entry = options[adapter.name]
      if (!adapter.estimateCost) return entry?.perCallUsd ?? 0
      if (!isRouter(adapter.name) && entry?.perCallUsd !== undefined) return entry.perCallUsd
      const fields: Record<string, Json | undefined> = entry ?? {}
      return adapter.estimateCost(brief, generation, {
        setting: (name) => (Object.hasOwn(fields, name) ? fields[name] : undefined),
      })
    },
    secret(adapter: string, name: string) {
      return secrets.get(adapter)?.get(name)
    },
    off: new Set(project.off),
    promptSuffix: project.promptSuffix ?? {},
    budgetUsd: budgets.length ? Math.min(...budgets) : undefined,
    adapters: options,
    redact(value: string) {
      for (const secret of masks) value = value.replaceAll(secret, '[secret]')
      return value
    },
  }
}
