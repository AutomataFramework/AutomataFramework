<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { edgePoint2D } from '../edge-pointer/edge-pointer.ts'
  import { box, clear, ringControls } from '../ring-room/room.ts'
  import { clamp, type Vector2D } from '@automataframework/core'
  const {
    parts: { markers, playerPosition },
    hints,
  } = getContext<Host>('host')
  let stage = $state<HTMLElement>()
  let width = $state(0),
    height = $state(0)
  const marks = $derived.by(() => {
    const goals = $markers.filter((one) => one.kind === 'goal')
    if (!stage || !goals.length || width < 44 || height < 44) return []
    const bounds = stage.getBoundingClientRect()
    const { canvas, view, scale, uncovered } = hints.view()
    const project = ({ x, y }: Vector2D) => ({
      x: canvas.left + (x - view.left) * scale,
      y: canvas.top + (y - view.top) * scale,
    })
    const visible = { left: bounds.left + 20, top: bounds.top + 20, width: width - 40, height: height - 40 }
    const start = uncovered && project({ x: uncovered.left, y: uncovered.top })
    const end = uncovered && project({ x: uncovered.right, y: uncovered.bottom })
    const left = Math.max(visible.left, (start?.x ?? bounds.left) + 20)
    const top = Math.max(visible.top, (start?.y ?? bounds.top) + 20)
    const right = Math.min(bounds.right, end?.x ?? bounds.right) - 20
    const bottom = Math.min(bounds.bottom, end?.y ?? bounds.bottom) - 20
    const safe = right > left && bottom > top ? { left, top, width: right - left, height: bottom - top } : visible
    const player = $playerPosition
      ? project($playerPosition)
      : { x: bounds.left + width / 2, y: bounds.top + height / 2 }
    const from = {
      x: clamp(player.x, safe.left, safe.left + safe.width),
      y: clamp(player.y, safe.top, safe.top + safe.height),
    }
    if (from.y !== player.y || from.x !== player.x) {
      from.x = safe.left + safe.width / 2
      from.y = safe.top + safe.height / 2
    }
    const taken = [...ringControls(stage), box(player.x, player.y, 32)]
    return goals.flatMap((goal) => {
      const to = project(goal.position2D)
      const direct = edgePoint2D(visible, from, to)
      const edge =
        direct.inside && taken.every((other) => clear(box(to.x, to.y, 40), other))
          ? direct
          : edgePoint2D(safe, from, to)
      const vertical = Math.abs(edge.x - safe.left) < 0.01 || Math.abs(edge.x - safe.left - safe.width) < 0.01
      for (let step = 0; step <= (edge.inside ? 0 : Math.max(width, height)); step += 4) {
        for (const offset of [step, -step]) {
          const x = edge.x + (vertical ? 0 : offset),
            y = edge.y + (vertical ? offset : 0)
          if (
            !edge.inside &&
            (x < safe.left - 0.01 ||
              y < safe.top - 0.01 ||
              x > safe.left + safe.width + 0.01 ||
              y > safe.top + safe.height + 0.01)
          )
            continue
          const area = box(x, y, 40)
          if (!taken.every((other) => clear(area, other))) continue
          taken.push(area)
          return [{ x: x - bounds.left, y: y - bounds.top, inside: edge.inside, angle: Math.atan2(to.y - y, to.x - x) }]
        }
      }
      return []
    })
  })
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
