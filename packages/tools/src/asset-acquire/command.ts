import { z } from 'zod'
import { input } from '../asset-adapters/contract/acquire-input.ts'
import type { AssetAdapter } from '../asset-adapters/contract/contract.ts'
import { loadAdapterSettings } from '../asset-adapters/settings.ts'
import type { Command, Io } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'
import { acquire, readiness, type PrepareListed } from './acquire.ts'
import { withBridges } from './outside.ts'
const unchanged = (line: string) => line
export function assetCommands(registered: readonly AssetAdapter[], prepareListed: PrepareListed): Command[] {
  function command(kind: 'fetch' | 'generate' | 'adapters', summary: string): Command {
    return {
      name: 'asset ' + kind,
      tool: 'asset_' + kind,
      summary,
      input: kind === 'adapters' ? z.object({}) : input,
      async run(values: z.infer<typeof input>, io: Io) {
        let redact = unchanged
        try {
          const settings = loadAdapterSettings(io.cwd, io.env, registered)
          redact = (line) => settings.redact(line).replace(/(https?:\/\/[^\s?"]+)\?[^"\s]+/g, '$1')
          const adapters = withBridges(io, settings, registered)
          const say = (line: string) => io.say(redact(line))
          if (kind === 'adapters') {
            const rows = adapters.map((adapter) => {
              const { name, capabilities, authMode, estimateCost } = adapter
              const paid = settings.adapters[name]?.perCallUsd ?? estimateCost
              const state = readiness(adapter, settings, io)
              return redact([name, capabilities.join(','), authMode, paid ? 'paid' : 'free', state].join('  '))
            })
            rows.forEach(say)
            return ok(rows)
          }
          const result = await acquire(kind, values, { ...io, say, settings, adapters, prepareListed })
          return JSON.parse(
            JSON.stringify(result, (_, value: unknown) => (typeof value === 'string' ? redact(value) : value)),
          )
        } catch (error) {
          return fail([
            { file: '', line: 0, message: redact(error instanceof Error ? error.message : String(error)), fix: '' },
          ])
        }
      },
    }
  }
  return [
    command('fetch', 'Search for CC0 files or fetch a selection.'),
    command('generate', 'Estimate or generate an asset from a brief.'),
    command('adapters', 'List asset adapters and their setup status.'),
  ]
}
