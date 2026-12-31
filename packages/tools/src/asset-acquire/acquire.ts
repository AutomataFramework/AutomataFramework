import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { delimiter, dirname, join } from 'node:path'
import { z } from 'zod'
import { readBrief } from '../asset-adapters/brief.ts'
import type { input } from '../asset-adapters/contract/acquire-input.ts'
import { isSprite, provenanceSchema } from '../asset-adapters/contract/contract.ts'
import type { AssetAdapter, GenerateOptions } from '../asset-adapters/contract/contract.ts'
import { spritePath } from '../asset-adapters/image/sprite-brief.ts'
import { readLedger, saved, writeLedger } from '../asset-adapters/ledger.ts'
import { gate, meter } from '../asset-adapters/spend.ts'
import type { Io } from '../lib/command-types.ts'
import { nodeFolder } from '../lib/node-folder.ts'
import { fail, ok } from '../lib/result.ts'
import { context, extension, type Settings } from './outside.ts'

const present = (file: string) => existsSync(file) || existsSync(file + '.exe')
export function readiness(adapter: AssetAdapter, settings: Settings, io: Io) {
  const { name, secrets } = adapter
  if (settings.off.has(name)) return 'off'
  const missing = secrets?.find((key) => !settings.secret(name, key))
  if (missing) return 'needs ' + missing
  const entry = settings.adapters[name]
  if (entry && 'kind' in entry) return 'ready'
  if (name === 'soundfont' && !entry?.program) return 'needs adapters.soundfont.program'
  if (name === 'soundfont' && !entry?.soundFont) return 'needs adapters.soundfont.soundFont'
  if (name === 'comfyui' && !entry?.baseUrl) return 'needs baseUrl'
  if (name === 'comfyui' && !entry?.workflow) return 'needs workflow'
  if (name === 'blender' && !entry?.program) return 'needs program'
  if (name === 'blender' && !entry?.script) return 'needs script'
  if (name === 'local-speech' && !entry?.command) return 'needs command'
  const fallback = adapter.authMode === 'subscription-cli' ? name : undefined
  const program = name === 'blender' || name === 'soundfont' ? entry?.program : (entry?.command?.[0] ?? fallback)
  const folders = (io.env.PATH ?? '').split(delimiter)
  if (program && !present(program) && !folders.some((folder) => present(join(folder, program))))
    return 'needs ' + program
  return 'ready'
}
const digest = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex')
export type PrepareListed = (root: string, path: string, origin: 'ai' | 'unknown') => Promise<string>
type Session = Io & { adapters: readonly AssetAdapter[]; settings: Settings; prepareListed: PrepareListed }

export async function acquire(kind: 'fetch' | 'generate', values: z.infer<typeof input>, io: Session) {
  const { cwd, settings, adapters, say } = io
  const { brief: name, pick, confirm, again, rig, input: references } = values
  const { preparation, ...brief } = readBrief(cwd, name, settings.promptSuffix)
  const { id, subject, capability, outputs } = structuredClone(brief)
  const outputClass = outputs[0]!.class
  const sprite = isSprite(outputClass)
  const stock = kind === 'fetch'
  const planning = values.estimate || values.dryRun
  if (pick && (!stock || !/^[a-z0-9-]+:\S+$/.test(pick) || (values.adapter && !pick.startsWith(values.adapter + ':'))))
    throw Error('Use --pick source:id with asset fetch.')
  function choices(source: AssetAdapter['source'], selected?: string) {
    const ordered = settings.orderFor(capability, selected, outputClass)
    const matches = adapters.filter((item) => item.source === source && item.capabilities.includes(capability))
    return ordered.flatMap((key) => matches.filter((item) => item.name === key && !settings.off.has(key)))
  }
  const selected = choices(stock ? 'stock' : 'generated', pick?.split(':')[0] ?? values.adapter)
  const adapter = selected[0]
  if (!adapter) throw Error('No ' + capability + ' adapter available. Run automata asset adapters.')
  async function search(item: AssetAdapter) {
    const host = context(io, settings, item, capability, meter(0).charge, () => {})
    const results = await item.search!(brief, { words: stock ? (values.query ?? subject) : subject, limit: 5 }, host)
    return results
      .filter((row) => row.license === 'CC0-1.0')
      .slice(0, 5)
      .map((row) => Object.assign({}, row, { source: item.name, sourceUrl: row.sourceUrl.split('?')[0]! }))
  }
  if (stock && !pick && !planning) {
    const sources = selected.filter((item) => item.search)
    const results = await Promise.all(sources.map(search))
    results.forEach((rows, index) => {
      say('Source: ' + sources[index]!.label)
      rows.forEach(({ source, id: choice, title, license, sourceUrl }, number) =>
        say(number + 1 + '. ' + source + ':' + choice + '  ' + title + '  ' + license + '  ' + sourceUrl),
      )
    })
    return ok(results.flat())
  }
  const key = id + '.' + outputClass
  const vector = 'intake/vectors/' + id + '.svg'
  const folder = nodeFolder(cwd)
  const path = join(cwd, 'intake/.acquire', key + '.json')
  if ([dirname(path), path].some((file) => lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()))
    throw Error('Remove the acquire link.')
  const previous = existsSync(path) ? saved.parse(JSON.parse(readFileSync(path, 'utf8'))) : undefined
  const initial = Number.parseInt(digest(key + '.' + subject).slice(0, 8), 16)
  const seed = values.seed ?? (again && previous ? (previous.seed + 1) >>> 0 : initial)
  const paths = typeof references === 'string' ? references.split(',').map((file) => file.trim()) : (references ?? [])
  if (paths.includes('')) throw Error('Provide a file for each --input entry.')
  const inputs = await Promise.all(paths.map(async (file) => ({ path: file, bytes: await folder.read(file) })))
  const model = settings.modelFor(adapter.name, values.model)
  const remesh = values.remesh ?? brief.budget.triangles
  const options: GenerateOptions = {
    seed,
    inputs,
    ...(model && { model }),
    ...(pick && { pick }),
    ...(rig && { rig }),
    ...(remesh && { remesh }),
  }
  const request = { brief, adapter: adapter.name, ...options, inputs: inputs.map((item) => digest(item.bytes)) }
  const hash = digest(
    JSON.stringify(request, (_, value: unknown) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : 1)))
        : value,
    ),
  )
  const prior = !again && previous?.hash === hash ? previous : undefined
  const resume = prior?.status === 'pending' ? prior.taskId : undefined
  const estimateUsd = settings.estimateFor(adapter, brief, options)
  const plan = { adapter: adapter.name, model, seed, estimateUsd, outputs, prompt: settings.redact(brief.prompt) }
  const problem = gate({ estimateUsd, budgetUsd: settings.budgetUsd, confirmUsd: confirm, label: adapter.label })
  if (planning) {
    say(JSON.stringify(plan))
    return ok(plan)
  }
  function save(fields: object) {
    const text = JSON.stringify({ hash, seed, ...fields }, (_, value: unknown) => {
      if (typeof value === 'string' && settings.redact(value) !== value)
        throw Error('Remove secrets before saving the asset record.')
      return value
    })
    mkdirSync(dirname(path), { recursive: true })
    const temp = path + '.' + randomUUID()
    writeFileSync(temp, text + '\n', { flag: 'wx' })
    renameSync(temp, path)
  }
  const host = context(io, settings, adapter, capability, meter(estimateUsd ? (confirm ?? 0) : 0).charge, (taskId) =>
    save({ status: 'pending', taskId }),
  )
  const today = host.now().toISOString().slice(0, 10)
  async function delivery() {
    if (prior && prior.status !== 'pending' && prior.files.length === outputs.length) {
      const { files, rawSha256, provenance, at } = prior
      const valid = await Promise.all(
        files.map(async (file, index) => {
          const target = outputs[index]!.file
          const svg = capability === 'image' && file === vector
          if (!svg && file.replace(/\.(ogg|mp3)$/, '.wav') !== target) return false
          return digest(await folder.read(file)) === rawSha256[index]
        }),
      ).catch((error) => {
        if (error.code !== 'ENOENT') throw error
      })
      if (valid?.every(Boolean)) return { files, rawSha256, provenance, at }
    }
    if (problem) return fail([problem])
    if (!stock && !values.skipStock && !resume) {
      const free = choices('stock').filter((item) => item.search && readiness(item, settings, io) === 'ready')
      const matches = await Promise.all(free.map(search)).catch(() => {
        throw Error('Could not look for free files. Add --skip-stock to continue.')
      })
      const message = matches
        .flat()
        .slice(0, 5)
        .map((row) => row.source + ':' + row.id + ' ' + row.title)
        .join('\n')
      const fix = 'Run automata asset fetch ' + name + ' --pick <source:id>, or add --skip-stock.'
      if (message) return fail([{ file: '', line: 0, message, fix }])
    }
    const result = await adapter!.generate(brief, { ...options, ...(resume && { resume }) }, host)
    const provenance = provenanceSchema.parse(result.provenance)
    if (stock && (provenance.license !== 'CC0-1.0' || !provenance.sourceUrl))
      throw Error('Choose a CC0-1.0 file with a source URL.')
    if (result.files.length !== outputs.length) throw Error('Expected one file per output.')
    const data = outputs.map((output) => {
      const file = result.files.find((item) => item.class === output.class)
      if (!file) throw Error('Missing ' + output.class + ' file.')
      const format = extension(capability, file.bytes)
      return { path: format === 'svg' ? vector : output.file.replace(/\.wav$/, '.' + format), bytes: file.bytes }
    })
    const record = {
      files: data.map((item) => item.path),
      rawSha256: data.map((item) => digest(item.bytes)),
      provenance,
      at: today,
    }
    await Promise.all(data.map((item) => folder.writeWhole(item.path, item.bytes)))
    save({ ...record, status: 'fetched' })
    return record
  }
  const record = await delivery()
  if ('ok' in record) return record
  const { files, provenance, at, rawSha256 } = record
  const ledger = await readLedger(cwd)
  for (const output of outputs)
    ledger.assets[id + '.' + output.class] = { ...provenance, at, adapter: adapter.name, rawSha256 }
  await writeLedger(cwd, ledger, settings.redact)
  const summary = { adapter: adapter.name, files, prepared: false, provenance, costUsd: provenance.costUsd }
  if (files[0] === vector) {
    say('Saved ' + vector + '.')
    return ok(summary)
  }
  const clearance = stock
    ? 'LICENSE: CC0-1.0. ' + adapter.label + ' ' + provenance.sourceUrl + ' fetched ' + at + '.'
    : (values.clearance ?? io.env.CLEARANCE ?? settings.adapters[adapter.name]?.clearance)?.replaceAll('{date}', today)
  if (clearance && settings.redact(clearance) !== clearance) throw Error('Remove secrets from the clearance.')
  if (!clearance) {
    preparation.forEach(({ commands }, index) => {
      const file = files[index]!
      const next = commands[0]!.replace(outputs[index]!.file, file)
      const repeat = sprite ? ` --adapter ${summary.adapter} --seed ${seed}` : ''
      say('Saved ' + file + '. Prepare it with: ' + next + repeat)
      if (sprite && (model || inputs.length)) say('Keep the same model and input files when repeating this request.')
    })
    return ok(summary)
  }
  if (sprite) {
    const target = spritePath(cwd, id)
    if (target !== preparation[0]!.prepare.file) throw Error('Run automata asset brief again for ' + id + '.')
    await folder.writeWhole('public/' + target, await folder.read(files[0]!))
    await io.prepareListed(cwd, target, stock ? 'unknown' : 'ai')
  } else {
    const origin = stock ? 'licensed' : 'generated'
    for (const [index, { prepare }] of preparation.entries()) {
      const file = files[index]!
      // oxlint-disable-next-line no-await-in-loop -- Each map updates the same source ledger.
      const prepared = await io.command!('asset prepare')!({ ...prepare, file, origin, clearance })
      if (!prepared.ok) return prepared
    }
  }
  if (capability === 'model3D') {
    const budget = await io.command!('asset budget')!({})
    if (!budget.ok) return budget
  }
  const check = await io.command!('check')!({})
  if (!check.ok) return check
  save({ ...record, status: 'prepared' })
  return ok({ ...summary, prepared: true })
}
