import { assetSettings } from '../lib/asset-settings.ts'
import { exportKind } from '../lib/export-settings.ts'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Manifest, coreKinds, kindsOf, readContent } from '@automataframework/core'
import { z } from 'zod'
import { fail, ok } from '../lib/result.ts'
import { extensionsFor } from '../check-content/packages/extensions.ts'
import { shellKindsFor } from '../check-models/packages/shell.ts'
import { type KindMap, readerFor, schemaOf } from '../check-models/read-model.ts'
import type { Io } from '../lib/command-types.ts'

// What every content file starts with, for a kind with no shape written down yet.
const firstLines = {
  type: 'object',
  required: ['format', 'id', 'kind'],
  properties: { format: { type: 'integer', minimum: 1 }, id: { type: 'string' }, kind: { type: 'string' } },
}

export const content = {
  summary: 'List the content files, each with its kind and the shape it must have.',
  input: z.object({}),
  async run(_input: object, io: Io) {
    // The game's code is not run: its own kinds are files it lists, the framework's come from core and the shell.
    const read = (path: string): unknown => JSON.parse(readFileSync(join(io.cwd, 'public', path), 'utf8')) as unknown
    let manifest: Manifest | undefined
    try {
      const checked = readContent(coreKinds.manifest, read('automata.json'), { file: 'automata.json' })
      if (checked.ok) manifest = checked.value
    } catch {
      // The answer below covers a file that is missing, broken or not a manifest.
    }
    if (!manifest) {
      return fail([
        {
          file: 'public/automata.json',
          line: 1,
          message: 'public/automata.json is missing or has a mistake.',
          fix: 'Run automata check to see what is wrong.',
        },
      ])
    }
    const { extensions, problems } = await extensionsFor(io.cwd)
    if (problems.length)
      return fail(
        problems.map((problem) => ({
          message: problem.message,
          fix: problem.fix,
          line: problem.line,
          file: 'public/' + problem.file,
        })),
      )
    const framework: KindMap = {
      ...coreKinds,
      export: exportKind,
      assetSettings,
      ...(await readerFor(io.cwd))?.sceneKinds3D,
      ...kindsOf(extensions),
      ...(await shellKindsFor(io.cwd, extensions)),
    }
    const own = new Map(Object.entries(manifest.kinds ?? {}))
    const shapeOf = (kind: string): unknown => {
      const path = own.get(kind)
      if (path !== undefined)
        try {
          return read(path)
        } catch {
          return firstLines
        }
      const known = framework[kind]
      return known
        ? JSON.parse(JSON.stringify(z.toJSONSchema(schemaOf(known), { io: 'input', unrepresentable: 'any' })))
        : firstLines
    }
    const files = manifest.content.map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      path: `public/${entry.path}`,
      schema: shapeOf(entry.kind),
    }))
    for (const f of files) io.say(`${f.id}: a "${f.kind}" file, ${f.path}`)
    if (files.length === 0) io.say('The game lists no content files in public/automata.json.')
    return ok(files)
  },
}
