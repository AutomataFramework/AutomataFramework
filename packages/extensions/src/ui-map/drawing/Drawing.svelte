<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import { type Camera, markerBounds, projection } from './projection.ts'
  import { floorPaths } from './paths.ts'
  import type { mapPlan } from './plan.ts'
  import type { Vector2D } from '@automataframework/core'
  import Markers from './Markers.svelte'
  import type { Choose } from './markers.ts'
  import { placeFound, mapPins } from '../../maps/maps.ts'
  type Props = {
    plan: ReturnType<typeof mapPlan>
    player?: number | undefined
    camera?: Camera | undefined
    zoom?: number
    center?: Vector2D | undefined
    hidden?: string[]
    choose?: Choose
    selected?: string | undefined
    revision?: number
  }
  let { plan, player, camera, zoom = 1, center, hidden = [], choose, selected, revision = 0 }: Props = $props()
  const { game, assetUrl, parts, drawnTick } = getHost()
  const { markers, playerPosition } = parts
  const file = $derived(plan.file)
  const altitude = $derived($playerPosition && 'z' in $playerPosition ? $playerPosition.y : undefined)
  const layer = $derived(plan.layer(altitude))
  const paths = $derived(layer.floor ? floorPaths(layer.floor) : [])
  const contents = $derived.by(() => {
    void $drawnTick
    void revision
    if (!file) return []
    const memory = game.memory(player)
    const found = plan.authored.filter(
      ({ place }) => place && !hidden.includes(place.legend) && placeFound(file, memory, place.id),
    )
    for (const { slot, position2D } of mapPins(file, memory))
      found.push({ slot, position2D, kind: 'pin', glyph: 'pin', label: 'removePin' })
    return found
  })
  const points = $derived([...layer.rooms, ...plan.places, ...contents, ...$markers])
  let width = $state(0),
    height = $state(0)
  const bounds2D = $derived(plan.bounds2D ?? markerBounds(points))
  const map = $derived(projection(width, height, bounds2D, choose ? 24 : 6, zoom, center, camera))
  export function world(x?: number, y?: number) {
    return map.world(x, y)
  }
</script>

<div class="drawing" bind:clientWidth={width} bind:clientHeight={height}>
  <svg aria-hidden="true" width="100%" height="100%">
    <g transform={map.transform} fill="none" fill-rule="evenodd">
      {#if layer.picture}
        <image href={assetUrl(layer.picture)} {...bounds2D} preserveAspectRatio="none" />
      {:else}
        {#each paths as [kind, d]}
          <path data-layer={kind} {d} vector-effect="non-scaling-stroke" />
        {/each}
      {/if}
    </g>
  </svg>
  <Markers {points} {map} {choose} {selected} />
</div>

<style>
  .drawing {
    position: absolute;
    inset: var(--viewport, 0);
    overflow: hidden;
    isolation: isolate;
    background: #24313c;
    pointer-events: none;
    background-image:
      linear-gradient(var(--map-grid, #ffffff09) 1px, transparent 1px),
      linear-gradient(90deg, var(--map-grid, #ffffff09) 1px, transparent 1px);
    background-size: 16px 16px;
  }
  [data-layer='floor'] {
    fill: var(--map-floor, #242b34);
  }
  [data-layer='solid'] {
    fill: var(--map-solid, #0c0f13);
  }
  [data-layer='wall'] {
    stroke: var(--map-wall, var(--ink-2, #b6bec9));
  }
  [data-layer='door'] {
    stroke: var(--map-door, var(--map-goal, #f3bd6b));
    stroke-width: 3;
  }
  [data-layer='line'] {
    stroke: var(--map-line, #ffffff33);
    stroke-width: 2;
  }
  :global(.contrast-2) .drawing {
    background: black;
  }
  :global(.contrast-2) [data-layer='line'] {
    stroke: var(--map-line, #ffffff99);
  }
  .drawing :global([data-kind='goal'] svg) {
    stroke: var(--map-goal-line, #5a3d0a);
  }
</style>
