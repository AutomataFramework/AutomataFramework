import { layoutsBindings } from '../controls/layouts.ts'
import {
  defaultBindings,
  type Controls,
  applyOverrides,
  engineFor,
  type GameDefinition,
  type HostPort,
  type SimulationHost,
  type EnginePlan,
  type KeyValue,
} from '@automataframework/core'
import * as shellMessages from '../../compiled/messages.js'
import { createLoading } from '../loading/loading.ts'
import { showLoading } from '../loading/show.ts'
import { addLook } from '../screens/look.ts'
import { pageTags } from '../startup/tags.ts'
import { watchVersion } from '../page/version.ts'
import { loadFiles, readBlob, readText } from '../files/page.ts'
import { openStorage } from '../platform/storage.ts'
import { browserAsks, levelStyle } from '../settings/settings.ts'
import { startSettings } from '../startup/startup.ts'
import { markLanguage } from '../words/page-language.ts'
import type { createSafeStart } from '../startup/safe-start.ts'

export async function prepareGame<GameState>(
  source: GameDefinition<GameState>,
  platform: HostPort,
  setup: { own: SimulationHost; safe: ReturnType<typeof createSafeStart> },
  root: HTMLElement,
  options: { read?: (path: string) => Promise<Blob> },
  load: NonNullable<Parameters<typeof loadFiles>[2]>,
) {
  // The loading screen comes first, in the shell's own look, in the device's language until the game's is known.
  addLook()
  const loading = createLoading(true)
  const holder = document.createElement('div')
  holder.style.cssText = 'position:absolute;inset:0;z-index:5;pointer-events:none'
  root.append(holder)
  const device = globalThis.navigator?.language?.toLowerCase().startsWith('es') ? 'es' : 'en'
  loading.word.set(shellMessages.loading({}, { locale: device }))
  const loadingScreen = showLoading(holder, loading)
  let firstList = ''
  const blob = options.read ?? readBlob
  const textOf = options.read ? (path: string) => blob(path).then((file) => file.text()) : readText
  const read = loading.track((path: string) =>
    textOf(path).then((text) => (path === 'automata.json' ? (firstList = text) : text)),
  )
  const tags = pageTags()
  let plan!: EnginePlan
  let store!: KeyValue
  let settings!: ReturnType<typeof startSettings>
  const loaded = await loadFiles(read, setup.own, {
    ...load,
    extensions: [
      ...(load.extensions ?? []),
      ...(source.modules ?? []).flatMap((item) => (item.extensionPackage ? [{ name: item.extensionPackage }] : [])),
    ],
    async prepareKinds(file) {
      const manifest = applyOverrides(file, tags)
      store = await openStorage(platform.storage, manifest.id)
      settings = startSettings(
        setup.own,
        setup.safe.open(store, manifest.id),
        manifest.id,
        manifest.languages,
        browserAsks(),
      )
      markLanguage(
        document.documentElement,
        settings.get('languageBefore') || settings.get('language'),
        manifest.direction,
      )
      loading.look.set(levelStyle(settings.all()).vars)
      const built = await engineFor(source).build({
        content: null,
        read: async (path) => new Uint8Array(await (await blob(path)).arrayBuffer()),
      })
      plan = built.plan
      setup.own.plan = plan
      return Object.fromEntries(plan.kinds)
    },
  })
  const newVersion = watchVersion({
    first: firstList,
    read: () =>
      options.read ? textOf('automata.json') : fetch('automata.json', { cache: 'no-store' }).then((r) => r.text()),
  })
  return { plan, store, settings, loaded, holder, loading, loadingScreen, firstList, tags, read, blob, newVersion }
}

export function configureControls(
  settings: ReturnType<typeof startSettings>,
  fileControls: Controls | undefined,
  most: number,
) {
  // A pad can take any place even when the game defines fewer keyboard sets.
  const controls =
    fileControls && most > 1
      ? {
          ...fileControls,
          players: Array.from(
            { length: most },
            (_, index) =>
              fileControls.players[index] ??
              (index === 0 ? {} : { keys: Object.fromEntries(fileControls.actions.map((action) => [action.id, []])) }),
          ),
        }
      : fileControls
  const actions = controls?.actions ?? []
  settings.configureControls(
    controls ? defaultBindings(controls) : [],
    (layout) => layoutsBindings(controls, layout),
    actions,
  )
  return { controls, actions }
}
