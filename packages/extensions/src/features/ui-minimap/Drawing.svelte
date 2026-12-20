<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import { pathSize, projection } from '../ui-map-geometry/geometry.ts'
  import type { Vector2D } from '@automataframework/core'
  import type { MapFile } from '../maps/schema.ts'
  import type { PathsFile } from '../paths-schema/schema.ts'
  import { placeFound, mapPins } from '../maps/maps.ts'
  type Place = MapFile['places'][number]
  type Props = {
    file: MapFile
    player?: number | undefined
    zoom?: number
    center?: Vector2D | undefined
    hidden?: string[]
    choose?: (point: Vector2D, place?: Place, slot?: number) => void
    selected?: string | undefined
    revision?: number
  }
  let { file, player, zoom = 1, center, hidden = [], choose, selected, revision = 0 }: Props = $props()
  const { game, assetUrl, parts, drawnTick, t } = getHost()
  const { markers } = parts
  const paths = $derived(file.paths ? (game.file('paths', file.paths) as PathsFile) : undefined)
  const grid = $derived(paths?.grid)
  const nodes = $derived(new Map(paths?.graph?.places.map((one) => [one.id, one.position2D])))
  let naturalWidth = $state(0),
    naturalHeight = $state(0)
  const picture = $derived(file.picture ? assetUrl(file.picture) : undefined)
  const size = $derived(
    file.size ?? (naturalWidth ? { width: naturalWidth, height: naturalHeight } : undefined) ?? pathSize(grid, nodes),
  )
  const contents = $derived.by(() => {
    void $drawnTick
    void revision
    const memory = game.memory(player)
    return {
      places: file.places.filter((one) => !hidden.includes(one.legend) && placeFound(file, memory, one.id)),
      pins: mapPins(file, memory),
    }
  })
  let width = $state(0),
    height = $state(0)
  const map = $derived(projection(width, height, size, choose ? 24 : 6, zoom, center))
  export function world(x: number, y: number) {
    return map.world(x, y)
  }
</script>

<div class="drawing" bind:clientWidth={width} bind:clientHeight={height} class:mini={!choose}>
  <img hidden alt="" src={picture} bind:naturalWidth bind:naturalHeight />
  <svg aria-hidden="true" width="100%" height="100%">
    <g transform={map.transform}>
      {#if file.picture}<image href={picture} width={size.width} height={size.height} />
      {:else if grid}
        {#each grid.rows as row, y}{#each [...row] as cell, x}{#if cell === '.'}<rect
                x={x * grid.cellSize}
                y={y * grid.cellSize}
                width={grid.cellSize}
                height={grid.cellSize}
              />{/if}{/each}{/each}
      {:else}
        {#each paths?.graph?.edges ?? [] as edge}
          {@const a = nodes.get(edge.from)!}
          {@const b = nodes.get(edge.to)!}
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
        {/each}
      {/if}
    </g>
  </svg>
  {#each contents.places as place}
    {@const icon = file.legend.find((one) => one.id === place.legend)!.icon}
    {#if choose}<button
        style={map.at(place.position2D)}
        aria-pressed={selected === place.id}
        aria-label={$t(place.name)}
        onclick={() => choose?.(place.position2D, place)}
        ><img width="24" height="24" alt="" src={assetUrl(icon)} /></button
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
        ><svg viewBox="-20 -20 40 40" width="100%" height="100%" stroke="#161a22" stroke-width="2" fill="#ffcf35">
          {#if flag.rotation !== undefined}<path
              data-pointer
              transform="rotate({flag.rotation})"
              d="M10 -8L19 0L10 8Z"
            />{/if}
          <path d="M-6 10V-9H9L5 -2L9 5H-6Z" />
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
    fill: #687c90;
    stroke: #b6c5d3;
    stroke-width: 7;
  }
  :global(.contrast-2) .drawing {
    background: black;
    stroke: white;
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
    color: #7194ff;
    background: none;
    border: none;
    font-size: 28px;
    -webkit-text-stroke: 1px white;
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
