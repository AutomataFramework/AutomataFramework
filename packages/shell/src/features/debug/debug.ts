import type { Change } from '@automataframework/core'
import { debugFrame } from '../debug-frame/frame.ts'

/** What the debug window shows, read fresh each frame. */
export type DebugRead = {
  fps: number
  lowest: number
  /** The longest single frame since the page warmed up, in milliseconds. */
  worstMs: number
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
  /** The game's own named timers (`timed`), in milliseconds, from the last time each ran. */
  timers: [name: string, ms: number][]
  /** The debug window's own speed, 1 at Normal. */
  speed: number
}

/** What the debug window's buttons do. */
export type DebugActions = {
  /** Holds the game still, or lets it go on. */
  freeze(on: boolean): void
  /** One tick while held still. */
  stepOnce(): void
  send(event: string): void
  /** Sets the debug window's speed, 0.01 to 10. */
  setSpeed(speed: number): void
}

/** The Speed line's value: the speed as a whole percent, held between 1% and 10 times. */
export const speedPercent = (speed: number): number => Math.min(1000, Math.max(1, Math.round(speed * 100)))

/** True when the page's address asks for the debug window: `?debug`. */
export const wantsDebug = (search: string): boolean => new URLSearchParams(search).has('debug')

/** The lines the debug window shows, in order: the same text a test reads. */
export function debugLines(now: DebugRead): string[] {
  return [
    ...(now.speed === 1 ? [] : [`speed ${speedPercent(now.speed)}%`]),
    `fps ${Math.round(now.fps)} (lowest ${Math.round(now.lowest)}, worst frame ${Math.round(now.worstMs)} ms)`,
    `tick ${now.tick}`,
    `hash ${now.hash.slice(0, 12)}`,
    `screen ${now.screen}`,
    `graphics ${now.graphics}`,
    `sounds played ${now.sounds}`,
    `entities ${now.entities}`,
    ...(now.traits.length === 0 ? [] : [`things ${now.traits.map(([name, count]) => `${name} ${count}`).join(', ')}`]),
    ...timeLines(now),
    ...now.timers.map(([name, ms]) => `timer ${name} ${ms.toFixed(2)} ms`),
  ]
}

/** A change's row in the list of the last changes: when it last was, what changed, and how many times in a row. */
export const changeRow = (change: Change): string =>
  `tick ${change.tick}  ${change.key}${change.count > 1 ? `  (${change.count} times)` : ''}`

/** A value as text, cut to 160 characters so a big value cannot fill the window. */
function shown(value: unknown): string {
  const text = value === undefined ? 'missing' : JSON.stringify(value)
  return text.length > 160 ? `${text.slice(0, 157)}...` : text
}

/** The picked change's value before and after. */
export const changeDetail = (change: Change): string[] => [
  `before ${shown(change.before)}`,
  `after ${shown(change.after)}`,
]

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
 * The `?debug` window, on Dear ImGui (jsimgui), in its own canvas under the bar of `debugFrame`, so the game keeps every
 * other touch. The library is loaded here, with a dynamic import, only when `?debug` asks for it: a player never
 * downloads it. Gives back what the tests read: the lines shown, and where each button is on the page.
 */
export async function openDebug(parts: {
  box: HTMLElement
  read(): DebugRead
  actions: DebugActions
  /** The flow's events, one button each. */
  events: string[]
  /** The last changes to the game state, newest first (`recordChanges`). */
  changes(): Change[]
}) {
  const { ImGui, ImGuiCond, ImGuiImplWeb, ImGuiSliderFlags, ImGuiWindowFlags, ImVec2 } =
    await import('@mori2003/jsimgui')
  const canvas = document.createElement('canvas')
  const onPage = debugFrame(parts.box, canvas)
  await ImGuiImplWeb.Init({ canvas, backend: 'webgl2' })
  // A finger has no move before its down, and the library's pointerdown sends no place, so the place goes in first
  // (capture runs before the library's listener); Dear ImGui holds the press a frame, and the tap lands where it is.
  const place = (down: PointerEvent, box = canvas.getBoundingClientRect()): void =>
    ImGui.GetIO().AddMousePosEvent(down.clientX - box.left, down.clientY - box.top)
  canvas.addEventListener('pointerdown', (down) => place(down), { capture: true })
  const fixed =
    ImGuiWindowFlags.NoTitleBar | ImGuiWindowFlags.NoMove | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoSavedSettings
  let frozen = false
  let lines: string[] = []
  let rows: { change: Change; label: string }[] = []
  let picked: Change | undefined
  const speed: [number] = [100]
  const buttons = new Map<string, { x: number; y: number; left: number; right: number }>()
  /** Each button's width in the window, kept from the frame before (the library's text measure reads 0 here). */
  const widths = new Map<string, number>()
  /** Frames drawn since it opened: the first lays the buttons out with no widths yet, so places count from the second. */
  let drawn = 0
  /**
   * Draws a button (or a tab, a row or the slider) and notes where it sits under `name`, in page pixels, so a test can
   * press it with the mouse.
   */
  const noted = (label: string, draw = (): boolean => ImGui.Button(label), name = label): boolean => {
    const pressed = draw()
    const min = ImGui.GetItemRectMin()
    const max = ImGui.GetItemRectMax()
    widths.set(name, max.x - min.x)
    const box = canvas.getBoundingClientRect()
    const scale = box.width / (canvas.clientWidth || 1)
    const [left, right] = [box.left + min.x * scale, box.left + max.x * scale]
    if (drawn > 1) buttons.set(name, { x: (left + right) / 2, y: box.top + ((min.y + max.y) / 2) * scale, left, right })
    return pressed
  }
  /** The next button goes beside the last one when it fits in the window, else on a new line. */
  const besideIfRoom = (label: string): void => {
    const style = ImGui.GetStyle()
    const right = ImGui.GetItemRectMax().x + style.ItemSpacing.x + (widths.get(label) ?? 0)
    if (right <= canvas.clientWidth - style.WindowPadding.x - style.ScrollbarSize) ImGui.SameLine()
  }
  /** Hold still, Step one tick and the game's events, then the Speed line: all above the lines, so none moves. */
  const buttonRows = (): void => {
    // Go on takes Hold still's width, so the buttons beside it stay put.
    const label = frozen ? 'Go on' : 'Hold still'
    if (noted(label, () => ImGui.Button(label, new ImVec2(frozen ? (widths.get('Hold still') ?? 0) : 0, 0)))) {
      frozen = !frozen
      parts.actions.freeze(frozen)
    }
    ImGui.SameLine()
    if (noted('Step one tick')) parts.actions.stepOnce()
    for (const event of parts.events) {
      besideIfRoom(event)
      if (noted(event)) parts.actions.send(event)
    }
    ImGui.Text('Speed')
    ImGui.SameLine()
    ImGui.SetNextItemWidth(Math.min(200, canvas.clientWidth / 2))
    const flags = ImGuiSliderFlags.Logarithmic | ImGuiSliderFlags.AlwaysClamp
    if (noted('Speed', () => ImGui.SliderInt('##speed', speed, 1, 1000, '%d%%', flags)))
      parts.actions.setSpeed(speed[0] / 100)
    ImGui.SameLine()
    if (noted('Normal')) parts.actions.setSpeed(1)
    ImGui.Separator()
  }
  const frame = (): void => {
    const now = parts.read()
    lines = debugLines(now)
    speed[0] = speedPercent(now.speed)
    // Only what is drawn this frame can be pressed, so the notes start over each frame; folded, nothing is drawn.
    buttons.clear()
    // `###` keeps a row's id to its place, so a row whose count goes up every tick can still be clicked.
    rows = parts.changes().map((change, index) => ({ change, label: `${changeRow(change)}###row ${index}` }))
    drawn = onPage.open() ? drawn + 1 : 0
    if (drawn > 0) draw()
    requestAnimationFrame(frame)
  }
  const draw = (): void => {
    const ratio = globalThis.devicePixelRatio || 1
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    ImGuiImplWeb.BeginRender()
    ImGui.SetNextWindowPos(new ImVec2(0, 0), ImGuiCond.Always)
    ImGui.SetNextWindowSize(new ImVec2(canvas.clientWidth, canvas.clientHeight), ImGuiCond.Always)
    ImGui.Begin('Debug', null, fixed)
    ImGui.BeginTabBar('tabs')
    if (noted('Now', () => ImGui.BeginTabItem('Now'))) {
      buttonRows()
      for (const line of lines) ImGui.Text(line)
      ImGui.EndTabItem()
    }
    // The last changes to the game state, newest first; the one picked shows its value before and after under them.
    if (noted('Changes', () => ImGui.BeginTabItem('Changes'))) {
      if (rows.length === 0) ImGui.Text('No changes yet')
      ImGui.BeginChild('rows', new ImVec2(0, 200))
      for (const [index, row] of rows.entries())
        if (noted(row.label, () => ImGui.Selectable(row.label, row.change === picked), `row ${index}`))
          picked = row.change
      ImGui.EndChild()
      ImGui.TextWrapped('Only changes made with setKey show here, not a value changed in place.')
      for (const line of picked ? changeDetail(picked) : []) ImGui.TextWrapped(line)
      ImGui.EndTabItem()
    }
    ImGui.EndTabBar()
    ImGui.End()
    ImGuiImplWeb.EndRender()
  }
  requestAnimationFrame(frame)
  return {
    lines: (): string[] => lines,
    /** The rows of the last changes (each label ends in `###row` and its place), and the picked one's before and after. */
    changes: (): { rows: string[]; picked: string[] } => ({
      rows: rows.map((row) => row.label),
      picked: picked ? changeDetail(picked) : [],
    }),
    /** Where a button is on the page, by its label, with its left and right edges; a row of changes by `row 0` on. */
    at: (label: string): { x: number; y: number; left: number; right: number } | undefined => buttons.get(label),
    frozen: (): boolean => frozen,
  }
}
