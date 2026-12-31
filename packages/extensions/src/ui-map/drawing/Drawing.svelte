<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import { type Camera, markerBounds, projection } from './projection.ts'
  import { createRoute, objective } from './route.ts'
  import { floorPaths } from './paths.ts'
  import type { mapPlan } from '../plan/plan.ts'
  import type { Vector2D } from '@automataframework/core'
  import Markers from './Markers.svelte'
  import { type Choose, savedMarkers, onFloor, visibleMarkers } from '../plan/markers.ts'
  import Fog from './Fog.svelte'
  type Props = {
    plan: ReturnType<typeof mapPlan>
    floorId?: string | undefined
    player?: number | undefined
    camera?: Camera | undefined
    zoom?: number
    center?: Vector2D | undefined
    hidden?: string[]
    choose?: Choose
    selected?: string | undefined
    waypoint?: Vector2D | null
    revision?: number
  }
  let {
    plan,
    floorId,
    player,
    camera,
    zoom = 1,
    center,
    hidden = [],
    choose,
    selected,
    waypoint = null,
    revision = 0,
  }: Props = $props()
  const { game, assetUrl, parts, drawnTick } = getHost()
  const { markers, playerPosition, facing } = parts
  const file = $derived(plan.file)
  const route = $derived(createRoute(plan.routes))
  const line = $derived.by(() => {
    const target = objective(waypoint, $markers)
    const from = $markers.find((marker) => marker.kind === 'player')?.position2D ?? $facing?.position2D
    if (!from || !target) return
    return (
      'M' +
      route(from, target)
        .map(({ x, y }) => x + ' ' + y)
        .join('L')
    )
  })
  const altitude = $derived($playerPosition && 'z' in $playerPosition ? $playerPosition.y : undefined)
  const layer = $derived(plan.layer(altitude, floorId))
  const paths = $derived(layer.floor ? floorPaths(layer.floor) : [])
  const contents = $derived.by(() => {
    void $drawnTick
    void revision
    if (!file) return []
    const memory = game.memory(player)
    return savedMarkers(file, memory, plan.authored, hidden, waypoint)
  })
  const mask = $props.id()
  const fog = $derived.by(() => {
    void $drawnTick
    return layer.readFog?.(game.memory(player))
  })
  const points = $derived([...layer.rooms, ...plan.places, ...contents, ...$markers])
  const locations = $derived(fog ? visibleMarkers(points, fog) : [])
  let width = $state(0),
    height = $state(0)
  const bounds2D = $derived(plan.bounds2D ?? markerBounds(points))
  const map = $derived(projection(width, height, bounds2D, choose ? 24 : 6, zoom, center, camera))
  export function world(x?: number, y?: number) {
    return map.world(x, y)
  }
</script>

<div class="drawing" bind:clientWidth={width} bind:clientHeight={height}>
  <svg aria-hidden={fog && choose ? undefined : true} width="100%" height="100%">
    <g transform={map.transform} fill="none" fill-rule="evenodd">
      {#if fog}<Fog id={mask} {fog} {bounds2D} />{/if}
      <g mask={fog ? 'url(#' + mask + ')' : undefined}>
        {#if layer.picture}
          <image href={assetUrl(layer.picture)} {...bounds2D} preserveAspectRatio="none" />
        {:else}
          {#each paths as [kind, d]}
            <path data-layer={kind} {d} vector-effect="non-scaling-stroke" />
          {/each}
        {/if}
        {#if locations.length}
          <foreignObject {width} {height} transform={map.inverse}>
            <Markers points={locations} {map} {choose} {selected} />
          </foreignObject>
        {/if}
      </g>
    </g>
    {#if line}
      <g fill="none" stroke-linejoin="round">
        <path data-layer="route-under" transform={map.transform} d={line} vector-effect="non-scaling-stroke" />
        <path
          data-layer="route"
          transform={map.transform}
          d={line}
          vector-effect="non-scaling-stroke"
          stroke-dasharray={choose ? '7 6' : '3 3'}
        />
      </g>
    {/if}
  </svg>
  <Markers points={fog ? points.filter((point) => !onFloor(point)) : points} {map} {choose} {selected} />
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
  [data-layer='route-under'] {
    stroke: var(--map-route-under, #00000080);
    stroke-width: 4;
  }
  [data-layer='route'] {
    stroke: var(--map-route, var(--map-goal, #f3bd6b));
    stroke-width: 2;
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
