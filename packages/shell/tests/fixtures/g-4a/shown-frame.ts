import { flushSync } from 'svelte'
import { takeFeedback, takeSounds, type Context, type Feedback, type CueSide } from '@automataframework/core'
import { takeCues } from '@automataframework/core/browser'
import type { Viewer } from '../../../src/features/replay/viewer.ts'
import { paintLayer } from './film-layer.ts'

type Parts = {
  loop: { pause(): void }
  viewer: Viewer
  box: HTMLElement
  canvas: HTMLCanvasElement
  drawnTick: { set(tick: number): void }
  own: Context
  events: { emit(name: 'feedback', items: Feedback[]): void }
  word(key: string): string
  access: { show(words: string, side: CueSide | undefined): void; captions: { set(items: never[]): void } }
  refreshHud(): void
  tick(): number
  draw(): void
}

const task = () => new Promise<void>((resolve) => setTimeout(resolve))
const layout = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

export function install(parts: Parts) {
  const { viewer, box, canvas, own } = parts
  const waits = new Map<() => void, number>()
  let first = 0
  const now = () => ((parts.tick() - first) * 1000) / 60
  const clock = {
    now,
    wait(fire: () => void, ms: number) {
      waits.set(fire, now() + ms)
      return fire
    },
  }
  const output = document.createElement('canvas')
  const pen = output.getContext('2d')!
  let frame: DOMRect
  let density: number
  const observer = new MutationObserver(() => {})
  async function begin() {
    parts.loop.pause()
    if (viewer.mode.get() === 'playing') viewer.command('play-or-pause')
    first = 88
    viewer.command('go-to', first)
    Object.assign(globalThis, { filmClock: clock })
    parts.access.captions.set([])
    parts.drawnTick.set(first)
    parts.refreshHud()
    flushSync()
    const layer = box.querySelector<HTMLElement>('.automata-shell .layer')!
    const bar = box.querySelector<HTMLElement>('.replay-bar')!
    for (const item of layer.querySelectorAll<HTMLElement>('.cross,.film-buttons,.replay-bar')) {
      item.dataset.film = 'out'
      item.style.visibility = 'hidden'
    }
    await document.fonts.ready
    await layout()
    // The fixture has no safe-area insets. Match fitAboveBar's two gaps and keep button boxes.
    layer.style.bottom = bar.offsetHeight + 16 + 'px'
    await layout()
    frame = layer.getBoundingClientRect()
    density = canvas.width / canvas.getBoundingClientRect().width
    output.width = Math.round(frame.width * density)
    output.height = Math.round(frame.height * density)
    observer.observe(layer, { subtree: true, childList: true, attributes: true, characterData: true })
    return { x: frame.x, y: frame.y, width: frame.width, height: frame.height, density }
  }
  async function advance() {
    // Viewer.step calls port.step and drain(true) at Normal. Keep its slider at this same tick.
    viewer.command('play-or-pause')
    viewer.step()
    viewer.command('play-or-pause')
    takeSounds(own)
    parts.events.emit('feedback', takeFeedback(own))
    for (const cue of takeCues(own)) parts.access.show(parts.word(cue.words), cue.side)
    parts.drawnTick.set(parts.tick())
    for (const [fire, due] of waits)
      if (now() >= due) {
        waits.delete(fire)
        fire()
      }
    parts.refreshHud()
    flushSync()
    const changed = observer
      .takeRecords()
      .some(({ target }) => !(target instanceof Element ? target : target.parentElement)?.closest('[data-film]'))
    await (changed ? layout() : task())
    return picture(true).tick
  }
  function picture(video = false) {
    flushSync()
    const start = performance.now()
    parts.draw()
    const at = canvas.getBoundingClientRect()
    pen.setTransform(density, 0, 0, density, -frame.left * density, -frame.top * density)
    pen.fillStyle = '#000'
    pen.fillRect(frame.x, frame.y, frame.width, frame.height)
    pen.drawImage(canvas, at.x, at.y, at.width, at.height)
    const copied = performance.now()
    paintLayer(pen, frame, density, video)
    const painted = performance.now()
    return { tick: parts.tick(), viewer: viewer.at.get().now, paint: painted - copied, total: painted - start }
  }
  async function sample() {
    const samples = []
    for (let index = 0; index < 46; index++) {
      // oxlint-disable-next-line no-await-in-loop -- separate WebKit snapshot tasks
      await task()
      const result = picture()
      if (index >= 6) samples.push(result)
    }
    return samples
  }
  Object.assign(window, {
    experiment: { begin, advance, sample, save: () => ({ ...picture(), png: output.toDataURL() }) },
  })
}

declare global {
  interface Window {
    experiment: {
      begin(): Promise<{ x: number; y: number; width: number; height: number; density: number }>
      advance(): Promise<number>
      save(): { tick: number; viewer: number; png: string }
      sample(): Promise<{ paint: number; total: number }[]>
    }
  }
}
