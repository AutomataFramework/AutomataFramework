import { z } from 'zod'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  createEngine,
  isSavedStore,
  kind,
  schemaFromJson,
  type ContentKind,
  type GameAction,
  type FieldMeta,
  type Module,
  type Problem,
} from '@automataframework/core'
import { importFresh } from '../lib/fresh-import.ts'
import type { ToolModule } from '../lib/tool-module.ts'
import { extensionFolder } from '../extensions/discover.ts'
import type { Enabled } from '../extensions/index-source.ts'
import type { ExtensionManifest } from '../extensions/manifest.ts'

async function registrations(folder: string, entry: ExtensionManifest, tools: ToolModule | undefined, cwd: string) {
  const definitions: ContentKind[] = [...(tools?.kinds ?? [])]
  for (const path of entry.files.kinds ?? []) {
    const name = path.split('/').at(-1)!.split('.')[0]!
    const schema = schemaFromJson(JSON.parse(readFileSync(join(folder, path), 'utf8')) as object)
    definitions.push(kind({ name, format: 1, path: 'content/' + name + '/{id}.json', schema }))
  }
  const module = entry.files.module
    ? (await importFresh<{ default: Module }>(join(folder, entry.files.module), cwd)).default
    : undefined
  if (entry.files.module && !module?.build) throw Error('Export a default Module from ' + entry.files.module)
  const actions: GameAction[] = []
  const offers = {
    kinds: [] as string[],
    state: [] as string[],
    actions: [] as string[],
    effects: [] as string[],
    components: Object.keys(module?.offers?.components2D ?? {}),
    nodes: module?.offers?.nodes ?? [],
    shaders: module?.offers?.shaders ?? [],
    deformers: module?.offers?.deformers ?? [],
    commands: tools?.commands?.map((command) => command.name) ?? [],
  }
  const engine = createEngine()
  engine.kinds = (...items) => {
    definitions.push(...items)
    return engine
  }
  engine.shared = (...keys) => {
    for (const key of keys) {
      if ('scope' in key && isSavedStore(key)) offers.state.push(key.name)
      if ('keep' in key) offers.effects.push(key.name)
    }
    return engine
  }
  engine.actions = (...items) => {
    actions.push(...items)
    return engine
  }
  engine.traits = (...items) => {
    offers.components.push(...items.map((item) => item.traitName))
    return engine
  }
  module?.build(engine)
  offers.kinds = [...new Set(definitions.map((item) => item.name))]
  offers.actions = actions.map((item) => item.name)
  return {
    offers,
    actions,
    flags: module?.presentationFlags ?? [],
    definitions,
    components2D: module?.offers?.components2D,
  }
}

function checkAction(action: GameAction, report: (message: string, fix: string) => void) {
  if (!action.label?.trim()) report(action.name + ' needs a label.', 'Set the action label to a non-empty name.')
  function visit(schema: z.core.JSONSchema.JSONSchema, path: string, inherited?: FieldMeta) {
    const note = (schema['x-automata'] as FieldMeta | undefined) ?? inherited
    if ((schema.type === 'number' || schema.type === 'integer') && !note?.unit && !note?.unitless?.trim())
      report(path + ' needs a unit.', 'Give field() a unit or explain why the number is unitless.')
    for (const [key, child] of Object.entries(schema.properties ?? {})) {
      if (typeof child === 'boolean') continue
      const name = path + '.' + key
      const meta = child['x-automata'] as FieldMeta | undefined
      if (!meta?.label?.trim())
        report(name + ' needs a label.', 'Wrap the parameter in field(schema, { label: "Name" }).')
      visit(child, name)
    }
    for (const choice of [...(schema.anyOf ?? []), ...(schema.oneOf ?? []), ...(schema.allOf ?? [])])
      visit(choice, path, note)
    for (const item of [schema.items, schema.additionalProperties, ...(schema.prefixItems ?? [])])
      if (item && typeof item === 'object' && !Array.isArray(item)) visit(item, path + '[]', note)
  }
  visit(z.toJSONSchema(action.params, { io: 'input', unrepresentable: 'any' }), action.name + '.params')
}

export async function checkExtensions(cwd: string, on: Enabled, tools: ReadonlyMap<string, ToolModule | undefined>) {
  const problems: Problem[] = []
  const kinds: ContentKind[] = []
  const components2D: Record<string, ContentKind['schema']> = {}
  for (const [key, entry] of on) {
    const file = key.startsWith('./') ? 'extensions/' + key.slice(2) + '/extension.json' : key + '/extension.json'
    function report(message: string, fix = 'Match the manifest to the registrations of ' + entry.id + '.') {
      problems.push({ file, line: 1, message, fix })
    }
    try {
      // oxlint-disable-next-line no-await-in-loop -- inspect registrations in dependency order
      const actual = await registrations(extensionFolder(cwd, key), entry, tools.get(key), cwd)
      for (const action of actual.actions) checkAction(action, report)
      kinds.push(...actual.definitions)
      Object.assign(components2D, actual.components2D)
      for (const field of Object.keys(actual.offers) as (keyof ExtensionManifest['offers'])[]) {
        const declared = entry.offers[field] ?? []
        const found = actual.offers[field]
        if (JSON.stringify(declared.toSorted()) !== JSON.stringify(found.toSorted()))
          report(
            'offers.' +
              field +
              ' lists [' +
              declared.join(', ') +
              '] but the extension registers [' +
              found.join(', ') +
              '].',
          )
      }
      const flags = entry.flags ?? []
      for (const name of new Set([
        ...(entry.offers.state ?? []),
        ...actual.offers.state,
        ...[...flags, ...actual.flags].map((flag) => flag.id),
        ...(entry.monitors ?? []).map((channel) => channel.id),
      ]))
        if (!name.startsWith(entry.id + ':') || !/^[^.:]+:[^.:]+$/.test(name))
          report(
            'Invalid extension store, flag or monitor id "' + name + '".',
            'Use the form ' + entry.id + ':<name> with one colon and no dot.',
          )
      for (const id of new Set([...flags, ...actual.flags].map((flag) => flag.id))) {
        const written = flags.filter((flag) => flag.id === id)
        const registered = actual.flags.filter((flag) => flag.id === id)
        if (written.length !== 1 || registered.length !== 1)
          report('List flag "' + id + '" once in both flags and presentationFlags.')
        else
          for (const field of ['label', 'help', 'default'] as const)
            if (written[0]![field] !== registered[0]![field]) report('Flag "' + id + '" differs in ' + field + '.')
      }
    } catch (error) {
      report(
        entry.id + ': ' + String(error),
        'Export the declared module and use ' + entry.id + ':<name> for stores and flags.',
      )
    }
  }
  return { kinds, problems, components2D }
}
