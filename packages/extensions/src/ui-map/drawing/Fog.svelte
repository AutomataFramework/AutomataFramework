<script lang="ts">
  import type { MapBounds } from '../../map-geometry/geometry.ts'
  import type { Explored } from '../../map-fog/fog.ts'
  import { outlines } from './paths.ts'

  let { id, bounds2D, fog }: { id: string; bounds2D: MapBounds; fog: Explored } = $props()
  const rows = $derived(
    fog.rectangles.map(({ x, y, width, height }) => `M${x} ${y}h${width}v${height}h${-width}Z`).join(''),
  )
</script>

<rect {...bounds2D} fill="var(--map-fog, #080a0e)" />
<mask {id} maskUnits="userSpaceOnUse" {...bounds2D}>
  <g fill="white" fill-rule="evenodd" style="filter: var(--map-fog-edge)">
    {#if rows}<path d={rows} />{/if}
    {#each fog.rooms as loops}<path d={outlines(loops)} />{/each}
  </g>
</mask>
