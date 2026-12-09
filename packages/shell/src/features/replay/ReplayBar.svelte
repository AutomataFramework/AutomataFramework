<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { dotsFor } from './dots.ts'
  import { speeds } from './viewer.ts'

  const host = getContext<Host>('host')
  const { t, stageWidth } = host
  const { mode, at, speed, marks } = host.replay
  const speedWords = { slow: 'speedSlow', normal: 'speedNormal', fast: 'speedFast' } as const
  // Two rows (the line and the time, then the buttons) on a narrow stage; one row anywhere else.
  const wrap = $derived($stageWidth < 480)
  const seconds = (ticks: number): number => Math.round(ticks / 60)
  const clock = (ticks: number): string =>
    `${Math.floor(seconds(ticks) / 60)}:${String(seconds(ticks) % 60).padStart(2, '0')}`
  const share = $derived($at.last > $at.first ? ($at.now - $at.first) / ($at.last - $at.first) : 1)
  let lineWidth = $state(0)
  const dots = $derived(dotsFor($marks, $at.first, $at.last, Math.max(0, lineWidth - 24)))

  // The line: a tap anywhere, or a drag of the handle, moves the replay there. A finger lifted outside or taken by the
  // browser ends the drag at the last moment it reached.
  let line: HTMLElement | undefined = $state()
  let dragging = -1
  const tickAt = (x: number): number => {
    const box = line?.getBoundingClientRect()
    const along = box ? Math.min(1, Math.max(0, (x - box.left - 12) / Math.max(1, box.width - 24))) : 0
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

<div class={['replay-bar', wrap && 'wrap']}>
  <button class="play" aria-label={$t(playName)} onclick={() => host.replay.command('play-or-pause')}>
    {#if $mode === 'ended'}<svg class="again" viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M3.5 3.5v5h5" /></svg
      >
    {:else if $mode === 'playing'}<i class="bars"><b></b><b></b></i>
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
    <span class="handle"></span>
  </div>
  <span class="time">
    {clock($at.now - $at.first)}{#if wrap || $stageWidth >= 600}&nbsp;/ {clock($at.last - $at.first)}{/if}
  </span>
  <div class="speeds" role="radiogroup" aria-label={$t('hintSpeed')}>
    {#each speeds as one (one)}
      <button role="radio" aria-checked={$speed === one} class:on={$speed === one} onclick={() => pick(one)}>
        {$t(speedWords[one])}
      </button>
    {/each}
  </div>
</div>
