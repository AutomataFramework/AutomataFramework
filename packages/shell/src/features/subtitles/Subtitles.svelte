<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import type { CueSide, Feedback } from '@automataframework/core'
  import type { Host } from '../host/host.ts'
  import { subtitleRoom } from '../subtitle-room/room.ts'
  import Subtitle from './Subtitle.svelte'
  const { events, drawnTick, t, settings, round, film, game, hints, parts, signBox } = getContext<Host>('host')
  const { playerPosition } = parts
  let { visible }: { visible: boolean } = $props()
  type Line = { at: number; ticks: number; words: string; side?: CueSide | undefined; cue: boolean }
  let lines = $state<Line[]>([])
  let box: HTMLElement
  let waiting = $state(false)
  const { talk } = game
  let smaller = $state(false)
  let bottom = $state(8)
  let skip = $state(0)
  const showing = $derived(
    $talk ? [] : lines.filter((line) => (line.cue ? $settings.captions : visible && $settings.subtitles)),
  )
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
      else if (line.type === 'hud' && line.name === 'sequences.skipped') lines = lines.filter((entry) => entry.cue)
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
    // Replay controls occupy the space below the picture.
    const layer = box.closest('.layer')!
    function fit() {
      const room = subtitleRoom(layer, box, playerPosition.get(), hints)
      bottom = room.bottom
      waiting = !room.fits
      if (waiting) {
        if (skip < showing.length - 1) skip++
        else if (!smaller && settings.get().subtitleSize > 0) smaller = true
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
    if ($signBox) observer.observe($signBox)
    observer.observe(layer)
    observer.observe(box)
    for (const pad of layer.querySelectorAll('.pad,.hud .chip,.hud .pausebtn')) observer.observe(pad)
    const stop = playerPosition.listen(fit)
    return () => {
      stop()
      observer.disconnect()
    }
  })
</script>

<div
  class="captions absolute left-1/2 -translate-x-1/2 w-max max-w-[min(90%,36em)] flex flex-col gap-4 items-center pointer-events-none"
  role="status"
  aria-live="polite"
  bind:this={box}
  style:visibility={waiting ? 'hidden' : undefined}
  style:bottom="{bottom}px"
>
  {#each showing.slice(skip) as line}
    <Subtitle words={line.words} side={line.side} {smaller} />
  {/each}
</div>
