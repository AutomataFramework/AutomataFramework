import type { Extension, LoadOptions } from '@automataframework/core'
import type { ShellExtension, ShellUi } from '../host/extensions.ts'
import { shellKindsWith } from '../game-formats/formats.ts'

export type ExtensionOptions = Pick<LoadOptions, 'kinds'> & {
  extensions?: readonly Extension[]
  ui?: readonly ShellExtension[]
}

export function extensionStart({ kinds, extensions = [], ui = [] }: ExtensionOptions) {
  const byName = new Map(ui.map((entry) => [entry.name, entry]))
  if (byName.size !== ui.length) throw new Error('Hand in each extension UI once.')
  for (const entry of ui)
    if (!extensions.some((one) => one.name === entry.name))
      throw new Error(`Hand in the "${entry.name}" extension with its UI.`)
  const checked = extensions.map((extension) => {
    const { name } = extension
    const pieces = byName.get(name)
    function requirePiece(key: 'tabs' | 'hudItems') {
      return Object.fromEntries(
        Object.entries(extension[key] ?? {}).map(([type, schema]) => {
          if (Object.hasOwn(pieces?.[key] ?? {}, type)) return [type, schema]
          const fix = `Hand in "${name}Ui" from "@automataframework/extensions/ui/${name}".`
          return [
            type,
            schema.refine(() => false, {
              path: ['type'],
              message: `No UI draws "${type}".`,
              params: { fix, sentence: true },
            }),
          ]
        }),
      )
    }
    return { name, tabs: requirePiece('tabs'), hudItems: requirePiece('hudItems') }
  })
  const pieces: ShellUi = {
    difficulty: byName.get('difficulty')?.difficulty,
    hudItems: new Map(ui.flatMap((entry) => Object.entries(entry.hudItems ?? {}))),
    tabs: new Map(ui.flatMap((entry) => Object.entries(entry.tabs ?? {}))),
    screens: new Map(ui.flatMap((entry) => Object.entries(entry.screens ?? {}))),
    overlays: ui.flatMap((entry) => entry.overlays ?? []),
  }
  return { ui: pieces, load: { extensions, kinds: { ...kinds, ...shellKindsWith(checked) } } }
}
