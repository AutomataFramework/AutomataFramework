<script lang="ts">
  import { clamp } from '@automataframework/core'
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { dotsFor } from './dots.ts'
  import { clock, seconds, speeds } from './viewer.ts'

  const host = getContext<Host>('host')
  const { t } = host
  const { mode, at, speed, marks } = host.replay
  const speedWords = { slow: 'speedSlow', normal: 'speedNormal', fast: 'speedFast' } as const
  const share = $derived($at.last > $at.first ? ($at.now - $at.first) / ($at.last - $at.first) : 1)
  let lineWidth = $state(0)
  const dots = $derived(dotsFor($marks, $at.first, $at.last, Math.max(0, lineWidth - 24)))

  // The line: a tap anywhere, or a drag of the handle, moves the replay there. A finger lifted outside or taken by the
  // browser ends the drag at the last moment it reached.
  let line: HTMLElement | undefined = $state()
  let dragging = -1
  const tickAt = (x: number): number => {
    const box = line?.getBoundingClientRect()
    const along = box ? clamp((x - box.left - 12) / Math.max(1, box.width - 24)) : 0
    return $at.first + along * ($at.last - $at.first)
  }
  function down(event: PointerEvent): void {
    dragging = event.pointerId
    line?.setPointerCapture?.(event.pointerId)
    host.replay.command('go-to', tickAt(event.clientX))
  }
  const move = (event: PointerEvent): void =>
    void (event.pointerId === dragging && host.replay.command('go-to', tickAt(event.clientX)))
  const up = (event: PointerEvent): void => void (event.pointerId === dragging && (dragging = -1))
  function pick(wanted: (typeof speeds)[number]): void {
    const by = speeds.indexOf(wanted) - speeds.indexOf($speed)
    for (let n = 0; n < Math.abs(by); n += 1) host.replay.command(by > 0 ? 'faster' : 'slower')
  }
  const playName = $derived($mode === 'ended' ? 'watchAgain' : $mode === 'playing' ? 'pauseReplay' : 'playReplay')
</script>

<div data-film="out" data-part="replay-bar" class="replay-bar">
  <button class="play" aria-label={$t(playName)} onclick={() => host.replay.command('play-or-pause')}>
    {#if $mode === 'ended'}<svg viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M3.5 3.5v5h5" /></svg
      >
    {:else if $mode === 'playing'}<svg viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M8.5 5v14M15.5 5v14" stroke-width="3.2" /></svg
      >
    {:else}<i class="triangle"></i>{/if}
  </button>
  <div
    class="line"
    role="slider"
    tabindex="0"
    aria-label={$t('replay')}
    aria-valuemin={0}
    aria-valuemax={seconds($at.last - $at.first)}
    aria-valuenow={seconds($at.now - $at.first)}
    aria-valuetext={$t('replayAt', { now: seconds($at.now - $at.first), all: seconds($at.last - $at.first) })}
    style:--share={share}
    bind:this={line}
    bind:clientWidth={lineWidth}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    onlostpointercapture={up}
  >
    {#each dots as dot (dot.tick)}
      <span class={['dot', $at.now >= dot.tick && 'passed']} style:left="{12 + dot.x}px"></span>
    {/each}
    <span class="track"><i></i></span>
    <span class="thumb"></span>
  </div>
  <span class="time">
    {clock($at.now - $at.first)}&nbsp;/ {clock($at.last - $at.first)}
  </span>
  <div data-film="out" class="speeds" role="radiogroup" aria-label={$t('hintSpeed')}>
    {#each speeds as one (one)}
      <button role="radio" aria-checked={$speed === one} onclick={() => pick(one)}>
        {$t(speedWords[one])}
      </button>
    {/each}
  </div>
</div>
