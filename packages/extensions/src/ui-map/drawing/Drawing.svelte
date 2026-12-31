<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import { markerBounds, projection } from './projection.ts'
  import { floorPaths } from './paths.ts'
  import type { mapPlan } from './plan.ts'
  import type { Vector2D } from '@automataframework/core'
  import type { MapFile } from '../../maps/schema.ts'
  import { placeFound, mapPins } from '../../maps/maps.ts'
  type Place = MapFile['places'][number]
  type Props = {
    plan: ReturnType<typeof mapPlan>
    player?: number | undefined
    zoom?: number
    center?: Vector2D | undefined
    hidden?: string[]
    choose?: (point: Vector2D, place?: Place, slot?: number) => void
    selected?: string | undefined
    revision?: number
  }
  let { plan, player, zoom = 1, center, hidden = [], choose, selected, revision = 0 }: Props = $props()
  const { game, assetUrl, parts, drawnTick, t } = getHost()
  const { markers, playerPosition } = parts
  const file = $derived(plan.file)
  const altitude = $derived($playerPosition && 'z' in $playerPosition ? $playerPosition.y : undefined)
  const layer = $derived(plan.layer(altitude))
  const paths = $derived(layer.floor ? floorPaths(layer.floor) : [])
  const contents = $derived.by(() => {
    void $drawnTick
    void revision
    if (!file) return { places: [], pins: [] }
    const memory = game.memory(player)
    return {
      places: file.places.filter((one) => !hidden.includes(one.legend) && placeFound(file, memory, one.id)),
      pins: mapPins(file, memory),
    }
  })
  let width = $state(0),
    height = $state(0)
  const bounds2D = $derived(plan.bounds2D ?? markerBounds([...contents.places, ...contents.pins, ...$markers]))
  const map = $derived(projection(width, height, bounds2D, choose ? 24 : 6, zoom, center))
  export function world(x?: number, y?: number) {
    return map.world(x, y)
  }
</script>

<div class="drawing" bind:clientWidth={width} bind:clientHeight={height} class:mini={!choose}>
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
  {#each contents.places as place}
    {@const icon = file!.legend.find((one) => one.id === place.legend)!.icon}
    {#if choose}<button
        style={map.at(place.position2D)}
        aria-pressed={selected === place.id}
        aria-label={$t(place.name)}
        onclick={() => choose?.(place.position2D, place)}
        >{#if icon}<img width="24" height="24" alt="" src={assetUrl(icon)} />{:else}●{/if}</button
      >
    {:else}<i style={map.at(place.position2D)}></i>{/if}
  {/each}
  {#each contents.pins as pin}
    {#if choose}<button
        class="pin"
        style={map.at(pin.position2D)}
        aria-label={$t('removePin')}
        onclick={() => choose?.(pin.position2D, undefined, pin.slot)}>♦</button
      >
    {:else}<i class="pin" style={map.at(pin.position2D)}></i>{/if}
  {/each}
  {#each $markers as marker}
    {#if marker.kind === 'goal'}
      {@const flag = map.flag(marker.position2D)}
      <b class="goal" style={flag.style} aria-hidden="true"
        ><svg
          viewBox="-20 -20 40 40"
          width="100%"
          height="100%"
          stroke="var(--map-player-line, var(--on-accent, #0c0f13))"
          stroke-width="2"
          fill="var(--map-goal, #f3bd6b)"
        >
          {#if flag.rotation !== undefined}<polygon
              data-pointer
              transform="rotate({flag.rotation})"
              points="10,-8 19,0 10,8"
            />{/if}
          <polygon points="-6,10 -6,-9 9,-9 5,-2 9,5 -6,5" />
        </svg></b
      >
    {:else}<b style={map.at(marker.position2D)}>➤</b>{/if}
  {/each}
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
  button,
  i,
  b {
    position: absolute;
    translate: -50% -50%;
    display: grid;
    place-items: center;
    width: 44px;
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--page);
    pointer-events: auto;
    border: 2px solid var(--words);
  }

  .pin {
    background: #ff6983;
    color: black;
  }
  b {
    pointer-events: none;
    color: var(--map-player, var(--accent, #f4f6f9));
    background: none;
    border: none;
    font-size: 28px;
    -webkit-text-stroke: 1px var(--map-player-line, var(--on-accent, #0c0f13));
  }
  .goal {
    width: 40px;
  }
  button[aria-pressed='true'] {
    box-shadow: inset 0 0 0 3px #4080ff;
  }
  .mini :is(b, i) {
    width: 10px;
    font-size: 12px;
    line-height: 1;
    border-width: 1px;
  }
</style>
