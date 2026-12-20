<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import type { CueSide, Feedback } from '@automataframework/core'
  import type { Host } from '../host/host.ts'
  import Subtitle from './Subtitle.svelte'
  const { events, drawnTick, t, settings, round, film, game, hints, parts } = getContext<Host>('host')
  const { playerPosition } = parts
  let { visible }: { visible: boolean } = $props()
  type Line = { at: number; ticks: number; words: string; side?: CueSide | undefined; cue: boolean }
  let lines = $state<Line[]>([])
  let box: HTMLElement
  let smaller = $state(false)
  let bottom = $state(8)
  let skip = $state(0)
  const showing = $derived(lines.filter((line) => (line.cue ? $settings.captions : visible && $settings.subtitles)))
  function clear() {
    lines = []
  }
  function add(line: Line) {
    const same = lines.filter((other) => other.cue === line.cue)
    if (same.length >= (line.cue ? 3 : 2)) lines = lines.filter((other) => other !== same[0])
    lines.push(line)
  }
  function cue(data: { words: string; side: CueSide | undefined }) {
    add({ ...data, at: drawnTick.get(), ticks: 240, cue: true })
  }
  function receive(items: Feedback[]) {
    for (const line of items)
      if (line.type === 'sign') events.emit('say', { kind: 'game', words: $t(line.words) })
      else if (line.type === 'line') {
        const current = game.talk.get()?.talk
        if (current && current.words === line.words && current.speaker === line.speaker) continue
        const text = $t(line.words)
        const words = line.speaker ? $t('speakerSays', { speaker: $t(line.speaker), words: text }) : text
        events.emit('say', { words, kind: 'talk' })
        add({ ...line, words, cue: false })
      }
  }
  onMount(() => {
    const stop = drawnTick.listen((tick) => {
      if (lines.some((line) => tick < line.at || tick >= line.at + line.ticks))
        lines = lines.filter((line) => tick >= line.at && tick < line.at + line.ticks)
    })
    const reset = round.listen(clear)
    const filming = film.saving.listen((now, before) => {
      if (!!now !== !!before) clear()
    })
    events.on('cue', cue)
    events.on('feedback', receive)
    events.on('win', clear)
    events.on('lose', clear)
    return () => {
      stop()
      reset()
      filming()
      events.off('cue', cue)
      events.off('feedback', receive)
      events.off('win', clear)
      events.off('lose', clear)
    }
  })
  $effect(() => {
    if (!showing.length) return
    const shell = box.closest('.automata-shell')!
    const player = $playerPosition
    function fit() {
      const area = shell.getBoundingClientRect()
      const rect = box.getBoundingClientRect()
      let lift = 8
      const pads = Array.from(shell.querySelectorAll('.touch .pad'), (pad) => pad.getBoundingClientRect()).toSorted(
        (a, b) => b.bottom - a.bottom,
      )
      for (const bounds of pads) {
        if (
          bounds.right + 6 > rect.left &&
          bounds.left - 6 < rect.right &&
          bounds.bottom > area.bottom - rect.height - lift - 6
        )
          lift = Math.max(lift, area.bottom - bounds.top + 8)
      }
      if (player && area.height <= 260) {
        const { canvas, view, scale } = hints.view()
        const x = canvas.left + (player.x - view.left) * scale
        const y = canvas.top + (player.y - view.top) * scale
        if (
          x + 22 > rect.left &&
          x - 22 < rect.right &&
          y + 22 > area.bottom - lift - rect.height &&
          y - 12 < area.bottom - lift
        )
          lift = Math.max(lift, area.bottom - y + 12)
      }
      bottom = lift
      if (lift + rect.height > area.height - 8) {
        if (skip < showing.length - 1) skip++
        else if (!smaller) smaller = true
        else skip = showing.length
      }
    }
    skip = 0
    smaller = false
    const observer = new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.target !== box)) {
        skip = 0
        smaller = false
      }
      fit()
    })
    observer.observe(shell)
    observer.observe(box)
    for (const pad of shell.querySelectorAll('.pad')) observer.observe(pad)
    return () => observer.disconnect()
  })
</script>

<div
  class="captions absolute left-1/2 -translate-x-1/2 w-max max-w-[min(90%,36em)] flex flex-col gap-4 items-center pointer-events-none"
  role="status"
  aria-live="polite"
  bind:this={box}
  style:bottom="{bottom}px"
>
  {#each showing.slice(skip) as line}
    <Subtitle words={line.words} side={line.side} {smaller} />
  {/each}
</div>
