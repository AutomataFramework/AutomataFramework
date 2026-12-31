import { z } from 'zod'
import { provenanceSchema, type AssetAdapter } from '../contract/contract.ts'
import type { Outside } from '../contract/outside.ts'
import type { BridgeConfig } from '../settings.ts'
import { acquireFolder } from './cli.ts'
import { expandTemplate, validateTemplate } from './template.ts'

const file = z.union([
  z.object({ class: z.string(), url: z.url() }),
  z.object({ class: z.string(), base64: z.base64() }),
])
const delivery = z.object({ files: z.array(file).min(1), provenance: provenanceSchema })

export function mcpAdapter(
  name: string,
  config: Extract<BridgeConfig, { kind: 'mcp' }>,
  connect: Outside['connect'],
  root: string,
  env: Record<string, string>,
): AssetAdapter {
  const { capabilities, source, perCallUsd, server } = config
  validateTemplate(config.arguments)
  return {
    name,
    label: name,
    capabilities,
    source,
    hosts: [],
    authMode: 'mcp',
    ...(perCallUsd > 0 && source !== 'stock' && { estimateCost: () => perCallUsd }),
    async generate(brief, options, context) {
      const { language, manner, seconds, longest } = brief.request
      const args = expandTemplate(config.arguments, {
        prompt: brief.prompt,
        subject: brief.subject,
        seed: options.seed,
        longest,
        language,
        manner,
        seconds,
        triangles: options.remesh ?? brief.budget.triangles,
      })
      const client = await connect(
        'url' in server
          ? server
          : {
              command: server.command[0]!,
              args: server.command.slice(1),
              cwd: acquireFolder(root),
              env,
            },
      )
      try {
        if (perCallUsd > 0) context.charge(perCallUsd)
        const result = await client.callTool({ name: config.tool, arguments: args })
        if ('toolResult' in result || result.isError) throw Error(name + ' tool failed.')
        const { content, structuredContent } = result
        const parsed = delivery.safeParse(structuredContent)
        if (parsed.success) {
          const files = await Promise.all(
            parsed.data.files.map(async (item) => ({
              class: item.class,
              name: item.class,
              bytes: 'url' in item ? await context.download(item.url) : Buffer.from(item.base64, 'base64'),
            })),
          )
          return { files, provenance: parsed.data.provenance }
        }
        const blobs = content.flatMap((item) =>
          item.type === 'resource' && 'blob' in item.resource ? [item.resource.blob] : [],
        )
        const data = blobs.length
          ? blobs
          : content.flatMap((item) => (item.type === 'image' || item.type === 'audio' ? [item.data] : []))
        if (data.length !== brief.outputs.length) throw Error('Expected one tool result per output.')
        const files = brief.outputs.map(({ class: kind }, index) => ({
          class: kind,
          name: kind,
          bytes: Buffer.from(data[index]!, 'base64'),
        }))
        const provenance = provenanceSchema.parse(
          structuredContent?.provenance ?? {
            provider: name,
            model: null,
            sourceUrl: null,
            license: 'proprietary',
            prompt: brief.prompt,
            seed: options.seed,
            costUsd: perCallUsd,
          },
        )
        return { files, provenance }
      } finally {
        await client.close()
      }
    },
  }
}
