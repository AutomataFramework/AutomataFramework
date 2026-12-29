import type { PipelineManifest, SimulationHost, Controls, GameDefinition, HostPort } from '@automataframework/core'
import { gameTick, gameFromPlan, type createFeed, createSaves } from '@automataframework/core'
import { openSafeBox } from '../page/safe-box.ts'
import { type prepareGame, configureControls } from '../stage/prepare.ts'
import { watchActivity } from '../platform/storage.ts'
import { computed } from 'nanostores'
import { m as shellMessages } from '../../compiled/messages.js'
import { type Events } from '../events/bus.ts'
import { type Credits, type PageFile, type Theme } from '../formats/screen-schemas.ts'
import { levelsDiffer } from '../page/graphics.ts'
import { loadingPictures } from '../loading/art/loading-art.ts'
import { type createLoading, pickTip } from '../loading/loading.ts'
import { quietBrowser } from '../page/gestures.ts'
import { screenControls } from '../platform/screen.ts'
import { fullGate } from '../first-steps/full-gate.ts'
import { placeTopBar } from '../page/open.ts'
import { createParts } from '../parts/parts.ts'
import type { createSafeStart } from '../startup/safe-start.ts'
import type { createNavigator } from '../navigate/navigate.ts'
import { prepareStage, stageHints } from '../stage/open.ts'
import type { createSession, Session } from '../play/session.ts'
import { layoutsBindings } from '../controls/layouts.ts'
import type { watchDevice } from '../devices/device.ts'
import { createSaveFiles } from '../saves/saves-screen/files.ts'
import { createSavingSign } from '../saves/saves-screen/sign.ts'
import type { StartOptions } from '../stage/options.ts'
import { levelStyle } from '../settings/settings.ts'
import { hasFontFace, registerFonts } from '../theme/css.ts'
import { lookOf } from '../theme/default.ts'
import { openLanguages } from '../words/languages.ts'
import { createWords, pageWords } from '../words/words.ts'
import type { createApi } from '../api/api.ts'
import type { extensionStart } from '../stage/extensions.ts'
import type { Host, SaveRow } from '../host/host.ts'
import { makeHost } from '../api/make-host.ts'
import { createFilm } from '../film/film.ts'
import { episodeReader } from '../files/episode.ts'
import { type Files, checkedReader, openBox } from '../files/page.ts'
import type { ShownFrame } from '../frames/shown.ts'
import type { EpisodeOptions } from '../play/run.ts'
import { stopLoading } from './cleanup.ts'

interface Saves extends ReturnType<typeof createSaves> {}
export type Setup<GameState> = ReturnType<typeof createApi<GameState>> & {
  extension: ReturnType<typeof extensionStart>
  safe: ReturnType<typeof createSafeStart>
  own: SimulationHost
  feed: ReturnType<typeof createFeed>
  events: Events
}

interface Context<GameState> extends Awaited<ReturnType<typeof prepareGame>>, Files {
  edition: EpisodeOptions['episodes']
  shown(): ShownFrame
  rows(): SaveRow[]
  source: GameDefinition<GameState>
  setup: Setup<GameState>
  root: HTMLElement
  options: StartOptions
  platform: HostPort
}

export async function openHosts<GameState>(context: Context<GameState>) {
  const { source, setup, root, options, platform, ofKind, manifest, plan, settings, store, loading, holder, blob } =
    context
  const theme = ofKind<Theme>('theme')[0]
  const saves: Saves = createSaves(store, manifest.id, () => Date.now(), plan.version, setup.own)
  const { controls, actions } = configureControls(
    settings,
    ofKind<Controls>('controls')[0],
    context.flow.players?.most ?? 1,
  )
  const languages = openLanguages(settings, setup.api)
  const assetUrl = (id: string) => manifest.assets.find((asset) => asset.id === id)?.path
  const look = languages.look(lookOf(theme, 0, assetUrl))
  const words = createWords(
    { game: options.messages ?? pageWords(), shell: shellMessages, plain: { gameName: manifest.name } },
    () => settings.get('language'),
    languages.pack,
  )
  const page: Partial<PageFile> = ofKind<PageFile>('page')[0] ?? {}
  const pictures = loadingPictures(page, manifest)
  loading.art.set(pictures.path())
  const dress = (wait: ReturnType<typeof createLoading>, tip = pickTip(page.loadingTips)): void => {
    if (tip) wait.tip.set(words.word(tip))
    wait.word.set(words.word('loading'))
    wait.look.set(levelStyle(settings.all()).vars)
  }
  const firstTip = pickTip(page.loadingTips)
  dress(loading, firstTip)
  await Promise.all([registerFonts(manifest.assets, document.fonts), languages.ready()])
  // Japanese, Chinese and Korean words come in a later file: dressed again once they are in, with the same tip.
  dress(loading, firstTip)
  for (const font of manifest.assets) if (font.kind === 'font') loading.done(font.path)
  // The letters switch shows only where the game brought the font its theme names (the shell ships only Noto Sans).
  const readableFont = hasFontFace(document.fonts, look.fonts.readable)
  const box = openBox(root)
  const parts = createParts()
  const display = screenControls(platform, root, box, options.strip)
  const pageFullscreen = display.page
  const activity = watchActivity(platform)
  const gate = fullGate(manifest.fullscreen === 'required', pageFullscreen, parts, display.framed)
  const waitingForPress = gate.gate || page.pressToStart === true
  const barHeight = placeTopBar(root, box, pageFullscreen, page.topBar, settings, words)
  box.append(holder)
  const browser = quietBrowser(box, document, { waitForPress: waitingForPress, framed: display.framed })
  const checked = checkedReader(blob, manifest.assets)
  const readAsset = (path: string): Promise<Blob> => checked(path).finally(() => loading.done(path))
  const [pipelines] = ofKind<PipelineManifest>('pipelines')
  const { safeBox } = openSafeBox(box, root === document.body)
  const layout = await prepareStage(
    setup,
    {
      manifest: pictures.stage,
      quality: settings.get('graphics') || (matchMedia('(pointer: coarse)').matches ? 'medium' : 'high'),
      pixelArt: look.pixelArt,
      parent: box,
      read: readAsset,
      ...(pipelines && { pipelines }),
      pipelineProgress: loading.pipelineProgress,
    },
    safeBox,
    plan,
  )
  const game = gameFromPlan(source, plan, layout.renderer)
  const { stage, actionRow, placedHud } = layout
  const runEnded = () => {
    if (!layout.recovering()) layout.renderer().shutdown()
  }
  const createEpisodeReader = () =>
    episodeReader(setup.own, root, box, holder, (wait, episode, save) => {
      wait.art.set(pictures.path(episode, save))
      dress(wait)
    })
  const deliver: HostPort['deliver'] = (file, name) => platform.deliver(file, name)
  function saveFiles(session: Session, notice: (word: string) => void) {
    return createSaveFiles({
      deliver,
      flush: () => platform.storage.flush(),
      box,
      gameId: manifest.id,
      saves,
      rows: context.rows,
      changed: () => session.refreshSaves(),
      notice,
    })
  }
  function screenHost(screen: Screen<GameState>, shown: ShownFrame, access: Host['access']) {
    const { port, currentDevice, local, online, session, viewer, navigator, capture, touch, touchInput } = screen
    const { fullscreen, sideways, turn, sound } = screen
    return makeHost({
      ui: setup.extension.ui,
      game: port,
      drawnTick: shown.drawnTick,
      device: currentDevice.device,
      local,
      online,
      settings,
      words,
      keeper: languages,
      events: setup.events,
      look,
      picture: () => stage.canvas,
      actionRow,
      placedHud,
      lookAt: (palette, order = settings.get('playerOrder')) => {
        const chosen = languages.look(lookOf(theme, palette))
        if (!settings.get('contrast') && !palette) chosen.corners = look.corners
        chosen.colours.player = order.map((index) => chosen.colours.player[index]!)
        return chosen
      },
      readableFont,
      languages: manifest.languages,
      actions,
      saves,
      session,
      viewer,
      saving: createSavingSign(setup.events),
      navigator,
      capture,
      touch,
      has:
        page.buzz === false
          ? computed(currentDevice.has, (has) => ({ ...has, canRumblePad: false }))
          : currentDevice.has,
      touchStick: controls?.touchStick ?? 'floating',
      layouts: controls?.layouts ?? [],
      layoutBindings: (id) => layoutsBindings(controls, id) ?? settings.defaultBindings(),
      touchInput,
      hints: stageHints(stage, setup, () => gameTick(session.state())),
      attributions: manifest.attributions,
      credits: () => ofKind<Credits>('credits')[0],
      access,
      assetUrl,
      parts,
      fullscreen,
      sideways,
      turn,
      lowered: stage.looks?.lowered && (() => stage.looks?.lowered?.() ?? []),
      qualities: stage.looks?.qualities(),
      sharpScreen: levelsDiffer(window.devicePixelRatio || 1),
      canBuzz: page.buzz !== false && platform.can.haptics,
      saveFiles: platform.can.saveFiles,
      destination: platform.id,
      film: createFilm({
        own: setup.own,
        shown,
        game,
        session,
        stage,
        viewer,
        settings,
        sound,
        deliver,
        visible: activity.visible,
        refused: navigator.notice.set,
        name: manifest.id,
      }),
    })
  }
  const pageHost = { box, parts, display, activity, gate, waitingForPress, barHeight, browser, safeBox }
  const resources = { game, controls, actions, languages, words, page, checked, readableFont, saves }
  const services = { createEpisodeReader, runEnded, saveFiles, screenHost, stopLoading: () => stopLoading(context) }
  return Object.assign(context, layout, pageHost, { ...resources, ...services })
}

type Screen<GameState> = Pick<
  Parameters<typeof makeHost>[0],
  'local' | 'online' | 'viewer' | 'capture' | 'touch' | 'touchInput' | 'fullscreen' | 'sideways' | 'turn'
> & {
  session: ReturnType<typeof createSession<GameState>>
  navigator: ReturnType<typeof createNavigator>
  port: Host['game']
  currentDevice: ReturnType<typeof watchDevice>
  sound: Parameters<typeof createFilm>[0]['sound']
}
