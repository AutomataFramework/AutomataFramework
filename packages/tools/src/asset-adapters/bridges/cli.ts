import { lstatSync, mkdirSync, readFileSync, realpathSync } from 'node:fs'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { z } from 'zod'
import { provenanceSchema, type AdapterContext, type AssetAdapter, type AssetBrief } from '../contract/contract.ts'
import type { BridgeConfig } from '../settings.ts'

const text = z.string().min(1)
const candidate = z.object({
  id: text,
  title: text,
  sourceUrl: z.url(),
  license: text,
  detail: text.exactOptional(),
})
const delivery = z.object({
  files: z.array(z.object({ class: text, path: text })).min(1),
  provenance: provenanceSchema,
})

export function acquireFolder(root: string, child?: string) {
  let folder = resolve(root)
  for (const part of ['intake', '.acquire', ...(child ? [child] : [])]) {
    folder = join(folder, part)
    const info = lstatSync(folder, { throwIfNoEntry: false })
    if (!info) mkdirSync(folder)
    else if (!info.isDirectory()) throw Error('Use a directory without symbolic links for bridge output.')
  }
  return folder
}

function inside(folder: string, path: string) {
  const key = relative(folder, path)
  if (!key || isAbsolute(key) || key.split(sep).includes('..'))
    throw Error('Bridge files must be inside the output folder.')
  return key
}

function readOutput(folder: string, path: string) {
  if (path.split(/[/\\]/).includes('..')) throw Error('Bridge files must be inside the output folder.')
  const key = inside(folder, resolve(folder, path))
  let target = folder
  for (const part of key.split(sep)) {
    target = join(target, part)
    if (lstatSync(target).isSymbolicLink()) throw Error('Bridge files cannot cross symbolic links.')
  }
  inside(realpathSync(folder), realpathSync(target))
  if (!lstatSync(target).isFile()) throw Error('Expected a regular bridge output file.')
  return readFileSync(target)
}

export function cliAdapter(name: string, config: Extract<BridgeConfig, { kind: 'cli' }>, root: string): AssetAdapter {
  const { capabilities, source, perCallUsd } = config
  async function run(
    operation: 'generate' | 'search',
    brief: AssetBrief,
    options: object,
    context: AdapterContext,
    seed = 0,
  ) {
    const child = 'bridge-' + name + '-' + seed
    const outputFolder = acquireFolder(root, child)
    const input = JSON.stringify({ format: 1, operation, brief, options, outputFolder }) + '\n'
    if (operation === 'generate' && perCallUsd > 0) context.charge(perCallUsd)
    const { code, output } = await context.run(config.command, input)
    if (code) throw Error(name + ' stopped with code ' + code + '. ' + output.slice(0, 200))
    const result: unknown = JSON.parse(output.trimEnd().split('\n').at(-1)!)
    acquireFolder(root, child)
    return { result, outputFolder }
  }
  return {
    name,
    label: name,
    capabilities,
    source,
    hosts: [],
    authMode: 'subscription-cli',
    ...(perCallUsd > 0 && source !== 'stock' && { estimateCost: () => perCallUsd }),
    async search(brief, query, context) {
      const { result } = await run('search', brief, query, context)
      return z.object({ candidates: z.array(candidate) }).parse(result).candidates
    },
    async generate(brief, options, context) {
      const { result, outputFolder } = await run('generate', brief, options, context, options.seed)
      const { files, provenance } = delivery.parse(result)
      return {
        files: files.map(({ class: kind, path }) => ({
          class: kind,
          name: basename(path),
          bytes: readOutput(outputFolder, path),
        })),
        provenance,
      }
    },
  }
}
