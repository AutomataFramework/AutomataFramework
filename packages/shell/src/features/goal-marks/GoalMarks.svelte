<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { goalMarks } from './goals.ts'
  import { ringControls } from '../ring-room/room.ts'
  const {
    parts: { markers, playerPosition },
    hints,
  } = getContext<Host>('host')
  let stage = $state<HTMLElement>()
  let width = $state(0),
    height = $state(0)
  const marks = $derived(
    stage && width && height && $markers.some((marker) => marker.kind === 'goal')
      ? goalMarks($markers, $playerPosition, stage.getBoundingClientRect(), width, height, hints, ringControls(stage))
      : [],
  )
</script>

<div bind:this={stage} bind:clientWidth={width} bind:clientHeight={height} aria-hidden="true">
  {#each marks as mark}
    <svg class="goal-mark" style:left="{mark.x}px" style:top="{mark.y}px" viewBox="-20 -20 40 40">
      {#if !mark.inside}<path
          class="direction"
          transform="rotate({(mark.angle * 180) / Math.PI})"
          d="M6 -9L19 0L6 9Z"
        />{/if}
      <circle r="11" fill="#161a22" stroke="white" />
      <path d="M-5 8V-7H7L4 -2L7 3H-5" stroke="#ffcf35" />
    </svg>
  {/each}
</div>

<style>
  div {
    position: absolute;
    inset: var(--safe-top, 0px) var(--safe-right, 0px) var(--safe-bottom, 0px) var(--safe-left, 0px);
    pointer-events: none;
  }
  svg {
    position: absolute;
    width: 40px;
    height: 40px;
    translate: -50% -50%;
    fill: #ffcf35;
    stroke: black;
    stroke-width: 1.5;
  }
</style>
