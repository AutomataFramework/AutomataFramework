<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import { clamp, type Vector2D } from '@automataframework/core'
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
    revision?: number
  }
  let { file, player, zoom = 1, center, hidden = [], choose, revision = 0 }: Props = $props()
  const { game, assetUrl, parts, drawnTick, t } = getHost()
  const { markers } = parts
  const paths = $derived(file.paths ? (game.file('paths', file.paths) as PathsFile) : undefined)
  const grid = $derived(paths?.grid)
  const nodes = $derived(new Map(paths?.graph?.places.map((one) => [one.id, one.position2D])))
  let naturalWidth = $state(0),
    naturalHeight = $state(0)
  const picture = $derived(file.picture ? assetUrl(file.picture) : undefined)
  const size = $derived(
    file.size ??
      (naturalWidth ? { width: naturalWidth, height: naturalHeight } : undefined) ??
      (grid
        ? { width: grid.rows[0]!.length * grid.cellSize, height: grid.rows.length * grid.cellSize }
        : {
            width: Math.max(1, ...Array.from(nodes.values(), (one) => one.x)),
            height: Math.max(1, ...Array.from(nodes.values(), (one) => one.y)),
          }),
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
  const inset = $derived(choose ? 24 : 6)
  const scale = $derived(
    clamp(Math.min((width - 2 * inset) / size.width, (height - 2 * inset) / size.height), 0.001, Infinity) * zoom,
  )
  const origin = $derived(center ?? { x: size.width / 2, y: size.height / 2 })
  const left = $derived(width / 2 - origin.x * scale),
    top = $derived(height / 2 - origin.y * scale)
  export function world(x: number, y: number) {
    return { x: (x - left) / scale, y: (y - top) / scale }
  }
  function at({ x, y }: Vector2D) {
    const a = left + x * scale,
      b = top + y * scale
    return a < inset - 0.01 || b < inset - 0.01 || a > width - inset + 0.01 || b > height - inset + 0.01
      ? 'display:none'
      : 'left:' + a + 'px;top:' + b + 'px'
  }
</script>

<div class="drawing" bind:clientWidth={width} bind:clientHeight={height} class:mini={!choose}>
  <img hidden alt="" src={picture} bind:naturalWidth bind:naturalHeight />
  <svg aria-hidden="true" width="100%" height="100%">
    <g transform="translate({left} {top}) scale({scale})">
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
        style={at(place.position2D)}
        aria-label={$t(place.name)}
        onclick={() => choose?.(place.position2D, place)}
        ><img width="24" height="24" alt="" src={assetUrl(icon)} /></button
      >
    {:else}<i style={at(place.position2D)}></i>{/if}
  {/each}
  {#each contents.pins as pin}
    {#if choose}<button
        class="pin"
        style={at(pin.position2D)}
        aria-label={$t('removePin')}
        onclick={() => choose?.(pin.position2D, undefined, pin.slot)}>♦</button
      >
    {:else}<i class="pin" style={at(pin.position2D)}></i>{/if}
  {/each}
  {#each $markers as marker}
    <b class:goal={marker.kind === 'goal'} style={at(marker.position2D)}>{marker.kind === 'goal' ? '⚑' : '➤'}</b>
  {/each}
</div>

<style>
  .drawing {
    position: absolute;
    inset: 0 0 0 var(--tools, 0);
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
    color: #ffcf35;
    -webkit-text-stroke: 1px black;
  }
  .mini :is(b, i) {
    width: 10px;

    font-size: 12px;
    line-height: 1;
    border-width: 1px;
  }
</style>
