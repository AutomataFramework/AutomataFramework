<script lang="ts">
  import type { Rect } from '../touch-places/places.ts'

  let { at, hold, radius }: { at: { x: number; y: number }; hold: Rect; radius: number } = $props()
  const middle = $derived({ x: (hold.left + hold.right) / 2, y: (hold.top + hold.bottom) / 2 })
  const angle = $derived(Math.atan2(middle.y - at.y, middle.x - at.x))
</script>

{#if Math.abs(middle.x - at.x) > 0.01}
  <svg class="leader" width="100%" height="100%" aria-hidden="true">
    <line
      x1={at.x + radius * Math.cos(angle)}
      y1={at.y + radius * Math.sin(angle)}
      x2={middle.x}
      y2={middle.y}
      stroke="var(--words)"
      stroke-width="2"
    />
  </svg>
{/if}

<style>
  .leader {
    position: absolute;
    inset: 0;
  }
</style>
