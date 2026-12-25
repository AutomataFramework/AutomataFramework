import {
  jsonKeyRow,
  verifyAsset,
  coreKinds,
  type Entry,
  type SimulationHost,
  type Episodes,
  type LoadedManifest,
  type LoadOptions,
  type Problem,
  loadGame,
  parseJson,
} from '@automataframework/core'
import { type Flow, type Hud, type Screen } from '../formats/screen-schemas.ts'
import { shellKinds } from '../formats/game-formats.ts'
import { flowProblems } from '../round/flow.ts'

export const readText = (path: string): Promise<string> =>
  fetch(path).then((response) => (response.ok ? response.text() : Promise.reject(new Error(`${path} is not there.`))))
export const readBlob = (path: string): Promise<Blob> =>
  fetch(path).then((response) => (response.ok ? response.blob() : Promise.reject(new Error(`${path} is not there.`))))

/** Mistakes in a game's files, written on the page for a person. No game starts. */
export function say(root: HTMLElement, problems: Problem[]): void {
  const box = document.createElement('div')
  box.setAttribute('role', 'alert')
  box.style.cssText =
    'position:absolute;inset:0;overflow:auto;padding:1em;background:#000;color:#fff;font:17px/1.4 system-ui,sans-serif;white-space:pre-wrap'
  box.textContent = problems
    .map(({ file, line, message, fix }) => `${file}, line ${line}: ${message} ${fix}`)
    .join('\n')
  // The mark a dev-only card finds the game's box by (step 9's live change).
  box.dataset['automata'] = 'box'
  root.replaceChildren(box)
}

export type Files = {
  manifest: LoadedManifest
  ofKind<Value>(kind: string): Value[]
  flow: Flow
  screens: Map<string, Screen>
  huds: Map<string, Hud>
  /** The game's episodes and editions, when it is a game in episodes. */
  episodes: Episodes | undefined
}

/** Loads and checks the game's files: every file, then the flow's links. The mistakes, or what the shell needs. */
export async function loadFiles(
  read: (path: string) => Promise<string> = readText,
  /** The game's own context, which keeps its loaded files for `content(id)`. */
  into?: SimulationHost,
  options: LoadOptions = {},
): Promise<{ ok: true; value: Files } | { ok: false; problems: Problem[] }> {
  // An episode's files are read when it is played (`loadEpisode`), the first one before the game is made.
  // Core only needs the preset name. Restore the stage-specific fields after schema validation.
  let look: object | undefined
  let hint: Entry | undefined
  async function filesForCore(path: string) {
    if (hint && path === hint.path) {
      const text = await read(path).catch(() => '')
      const parsed = parseJson(text)
      const file = parsed.ok && coreKinds.pipelines.schema.safeParse(parsed.value)
      if (file && file.success && file.data.id === hint.id) return text
      // Deleting or outgrowing a generated hint must never prevent play. Authoring tools still check the file.
      return JSON.stringify({ ...hint, format: 1, entries: [] })
    }
    const text = await read(path)
    if (path !== 'automata.json') return text
    const parsed = parseJson(text)
    if (!parsed.ok) return text
    const value = parsed.value as { look3D?: { preset?: unknown }; content?: Entry[] }
    if (Array.isArray(value?.content)) hint = value.content.find((entry) => entry?.kind === 'pipelines')
    if (typeof value?.look3D?.preset !== 'string') return text
    look = value.look3D
    return JSON.stringify({ ...value, look3D: value.look3D.preset })
  }
  const loaded = await loadGame(filesForCore, into, { kinds: shellKinds, ...options, later: true })
  if (!loaded.ok) return loaded
  const { manifest, files } = loaded.value
  if (look) Object.assign(manifest, { look3D: look })
  const ofKind = <Value>(kind: string): Value[] =>
    manifest.content.filter((entry) => entry.kind === kind).map((entry) => files[entry.id] as Value)
  const flow = ofKind<Flow>('flow')[0]
  const screens = new Map(ofKind<Screen>('screen').map((screen) => [screen.id, screen]))
  const huds = new Map(ofKind<Hud>('hud').map((hud) => [hud.id, hud]))
  const episodes = ofKind<Episodes>('episodes')[0]
  if (!flow) {
    const fix = 'List a flow file that says which screen comes first.'
    return { ok: false, problems: [{ file: 'automata.json', line: 1, message: 'No "flow" file is listed.', fix }] }
  }
  const flowPath = manifest.content.find((entry) => entry.kind === 'flow')?.path ?? 'flow'
  const links = flowProblems(flow, new Set(screens.keys()), new Set(huds.keys()), episodes !== undefined)
  if (links.length > 0) {
    const text = await readText(flowPath).catch(() => '')
    const problems = links.map(({ name, message, fix }) => ({
      file: flowPath,
      line: jsonKeyRow(text, name),
      message,
      fix,
    }))
    return { ok: false, problems }
  }
  return { ok: true, value: { manifest, ofKind, flow, screens, huds, episodes } }
}

/** The box the canvas and the shell sit in, filling `root`; clipped, so a focus never scrolls the game out of place. */
export function openBox(root: HTMLElement): HTMLElement {
  if (root === document.body) {
    Object.assign(document.body.style, { margin: '0', background: '#000' })
    document.documentElement.style.background = '#000'
  }
  const box = document.createElement('div')
  box.style.cssText = `position:${root === document.body ? 'fixed' : 'absolute'};inset:0;overflow:clip;background:#000;display:flex;align-items:center;justify-content:center`
  // The mark a dev-only card finds the game's box by (step 9's live change).
  box.dataset['automata'] = 'box'
  root.replaceChildren(box)
  return box
}

/** Preserve the MIME type of the original Blob, including when the host supplies its own reader. */
export function checkedReader(read: typeof readBlob, assets: LoadedManifest['assets']) {
  const files = new Map(assets.filter((asset) => asset.sha256).map((asset) => [asset.path, asset]))
  return async (path: string) => {
    const file = await read(path)
    const asset = files.get(path)
    if (asset) await verifyAsset(asset, file)
    return file
  }
}
