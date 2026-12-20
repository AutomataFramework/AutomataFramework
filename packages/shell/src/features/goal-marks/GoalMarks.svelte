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
    if (!stage || !goals.length || !width || !height) return []
    const bounds = stage.getBoundingClientRect()
    const { canvas, view, scale, uncovered } = hints.view()
    const project = ({ x, y }: Vector2D) => ({
      x: canvas.left + (x - view.left) * scale,
      y: canvas.top + (y - view.top) * scale,
    })
    const margin = Math.min(28, width / 2, height / 2)
    const visible = {
      left: bounds.left + margin,
      top: bounds.top + margin,
      width: width - margin * 2,
      height: height - margin * 2,
    }
    const start = uncovered && project({ x: uncovered.left, y: uncovered.top })
    const end = uncovered && project({ x: uncovered.right, y: uncovered.bottom })
    const left = Math.max(visible.left, (start?.x ?? bounds.left) + margin)
    const top = Math.max(visible.top, (start?.y ?? bounds.top) + margin)
    const right = Math.min(bounds.right, end?.x ?? bounds.right) - margin
    const bottom = Math.min(bounds.bottom, end?.y ?? bounds.bottom) - margin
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
      let best = { x: edge.x, y: edge.y }
      let least = Infinity
      for (const { x, y } of candidates(edge, safe)) {
        const area = box(x, y, 40)
        if (!taken.every((other) => clear(area, other))) {
          const padded = box(x, y, 56)
          let overlap = 0
          for (const other of taken) {
            const across = Math.min(other.right, padded.right) - Math.max(other.left, padded.left)
            const down = Math.min(other.bottom, padded.bottom) - Math.max(other.top, padded.top)
            if (across > 0 && down > 0) overlap += across * down
          }
          if (overlap < least) {
            least = overlap
            best = { x, y }
          }
          continue
        }
        least = 0
        best = { x, y }
        break
      }
      if (edge.inside && least > 0) return []
      taken.push(box(best.x, best.y, 40))
      return [
        {
          x: best.x - bounds.left,
          y: best.y - bounds.top,
          inside: edge.inside,
          angle: Math.atan2(to.y - best.y, to.x - best.x),
        },
      ]
    })
  })

  // Walk both ways around the perimeter, starting at the ray intersection.
  function* candidates(edge: ReturnType<typeof edgePoint2D>, safe: Parameters<typeof edgePoint2D>[0]) {
    yield edge
    if (edge.inside) return
    const { left, top, width: across, height: down } = safe
    const x = edge.x - left,
      y = edge.y - top
    const length = 2 * (across + down)
    const start = y < 0.01 ? x : across - x < 0.01 ? across + y : down - y < 0.01 ? 2 * across + down - x : length - y
    for (let step = 4; step <= length / 2; step += 4) {
      for (const offset of [step, -step]) {
        const distance = (start + offset + length) % length
        yield {
          x: left + clamp(Math.min(distance, 2 * across + down - distance), 0, across),
          y: top + clamp(Math.min(distance - across, length - distance), 0, down),
        }
      }
    }
  }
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
