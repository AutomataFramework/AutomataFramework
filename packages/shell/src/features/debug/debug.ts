/** What the debug window shows, read fresh each frame. */
export type DebugRead = {
  fps: number
  lowest: number
  tick: number
  hash: string
  screen: string
  graphics: string
  sounds: number
  /** How many entities the game's world has, and how many have each named trait. */
  entities: number
  traits: [name: string, count: number][]
  /** Each group's time and each of its sets' times, in milliseconds, from the last time it ran ("update/move"). */
  groups: [group: string, ms: number][]
  sets: [groupAndSet: string, ms: number][]
}

/** What the debug window's buttons do. */
export type DebugActions = {
  /** Holds the game still, or lets it go on. */
  freeze(on: boolean): void
  /** One tick while held still. */
  stepOnce(): void
  send(event: string): void
}

/** True when the page's address asks for the debug window: `?debug`. */
export const wantsDebug = (search: string): boolean => new URLSearchParams(search).has('debug')

/** The lines the debug window shows, in order: the same text a test reads. */
export function debugLines(now: DebugRead): string[] {
  return [
    `fps ${Math.round(now.fps)} (lowest ${Math.round(now.lowest)})`,
    `tick ${now.tick}`,
    `hash ${now.hash.slice(0, 12)}`,
    `screen ${now.screen}`,
    `graphics ${now.graphics}`,
    `sounds played ${now.sounds}`,
    `entities ${now.entities}`,
    ...(now.traits.length === 0 ? [] : [`things ${now.traits.map(([name, count]) => `${name} ${count}`).join(', ')}`]),
    ...timeLines(now),
  ]
}

/** One line a group, in the order they run, and a short line under it for each of its sets, so none is cut off. */
function timeLines(now: DebugRead): string[] {
  const lines: string[] = []
  for (const [group, ms] of now.groups.toSorted(([one], [other]) => runOrder(one) - runOrder(other))) {
    lines.push(`time ${group} ${ms.toFixed(2)} ms`)
    for (const [key, setMs] of now.sets)
      if (key.startsWith(`${group}/`)) lines.push(`  ${key.slice(group.length + 1)} ${setMs.toFixed(2)} ms`)
  }
  return lines
}

/** The groups in the order the framework runs them; a name it does not know goes last. */
const groupOrder = ['start', 'input', 'update', 'late', 'draw']
const runOrder = (group: string): number => {
  const place = groupOrder.indexOf(group)
  return place === -1 ? groupOrder.length : place
}

/**
 * The `?debug` window, on Dear ImGui (jsimgui), in its own small canvas over the game's top-left corner, so the game
 * keeps every other touch. The library is loaded here, with a dynamic import, only when `?debug` asks for it: a player
 * never downloads it. Gives back what the tests read: the lines shown, and where each button is on the page.
 */
export async function openDebug(parts: {
  box: HTMLElement
  read(): DebugRead
  actions: DebugActions
  /** The flow's events, one button each. */
  events: string[]
}) {
  const { ImGui, ImGuiCond, ImGuiImplWeb, ImVec2 } = await import('@mori2003/jsimgui')
  const canvas = document.createElement('canvas')
  canvas.className = 'automata-debug'
  canvas.style.cssText = 'position:absolute;left:0;top:0;width:420px;height:420px;z-index:10;touch-action:none'
  parts.box.append(canvas)
  await ImGuiImplWeb.Init({ canvas, backend: 'webgl2' })
  let frozen = false
  let lines: string[] = []
  const buttons = new Map<string, { x: number; y: number }>()
  /** A button that also notes where it sits, in page pixels, so a test can press it with the mouse. */
  const button = (label: string): boolean => {
    const pressed = ImGui.Button(label)
    const min = ImGui.GetItemRectMin()
    const max = ImGui.GetItemRectMax()
    const box = canvas.getBoundingClientRect()
    const scale = box.width / (canvas.clientWidth || 1)
    buttons.set(label, { x: box.left + ((min.x + max.x) / 2) * scale, y: box.top + ((min.y + max.y) / 2) * scale })
    return pressed
  }
  const frame = (): void => {
    const ratio = globalThis.devicePixelRatio || 1
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    ImGuiImplWeb.BeginRender()
    ImGui.SetNextWindowPos(new ImVec2(8, 8), ImGuiCond.FirstUseEver)
    ImGui.SetNextWindowSize(new ImVec2(canvas.clientWidth - 16, canvas.clientHeight - 16), ImGuiCond.FirstUseEver)
    ImGui.Begin('Debug')
    lines = debugLines(parts.read())
    for (const line of lines) ImGui.Text(line)
    if (button(frozen ? 'Go on' : 'Hold still')) {
      frozen = !frozen
      parts.actions.freeze(frozen)
    }
    ImGui.SameLine()
    if (button('Step one tick')) parts.actions.stepOnce()
    ImGui.Separator()
    for (const event of parts.events) if (button(event)) parts.actions.send(event)
    ImGui.End()
    ImGuiImplWeb.EndRender()
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  return {
    lines: (): string[] => lines,
    /** Where a button is on the page, by its label. */
    at: (label: string): { x: number; y: number } | undefined => buttons.get(label),
    frozen: (): boolean => frozen,
  }
}
