<script lang="ts">
  import { onMount } from 'svelte'
  import QuickItems from '../ui-quick-items/QuickItems.svelte'
  import { length2D } from '@automataframework/core'
  import { getHost, type OverlayProps } from '@automataframework/shell/kit'
  import { heldItems, type ItemsFile } from '../items/items.ts'
  import ItemTile from '../ui-item-tile/ItemTile.svelte'
  import { place } from '../ui-wheel-place/place.ts'
  let { show }: OverlayProps = $props()
  const host = getHost()
  const { game, t, drawnTick } = host
  const { wheel } = game
  const { player } = wheel
  const { held } = game.holders
  const story = game.held
  const options = game.select()?.wheel
  function resize(node: HTMLElement) {
    const observer = new ResizeObserver(() => {
      if (player.get() !== undefined) ring = place(node, host)
    })
    observer.observe(node)
    return { destroy: () => observer.disconnect() }
  }
  let stage = $state<HTMLElement>()!
  let ring = $state({ x: 0, y: 0, radius: 82 })
  let index = $state(-1)
  const rows = $derived.by(() => {
    void $drawnTick
    if (!options) return []
    const file = game.file('items', options.items) as ItemsFile
    return heldItems(file, game.memory($player))
      .filter(({ item }) => !options.kinds || options.kinds.includes(item.kind))
      .slice(0, 8)
  })
  const turn = $derived((2 * Math.PI) / Math.max(1, rows.length))
  const arc = $derived.by(() => {
    const angle = Math.min(turn / 2, Math.PI - 0.001)
    const x = 100 * Math.sin(angle),
      y = -100 * Math.cos(angle)
    return `M0 0L${-x} ${y}A100 100 0 ${angle > Math.PI / 2 ? 1 : 0} 1 ${x} ${y}Z`
  })
  function aim(x: number, y: number) {
    index =
      length2D({ x, y }) < 0.25 || !rows.length
        ? -1
        : (Math.round(Math.atan2(x, -y) / turn) + rows.length) % rows.length
  }
  function point(event: PointerEvent) {
    if ($player === undefined) return
    const rect = stage.getBoundingClientRect()
    aim((event.clientX - rect.x - ring.x) / ring.radius, (event.clientY - rect.y - ring.y) / ring.radius)
  }
  onMount(() => {
    if (!options) return
    const unlisten = wheel.listen(aim, (owner) => {
      const row = rows[index]
      if (row) game.command('items.use', { id: row.item.id }, owner)
    })
    const reset = player.listen((owner) => {
      index = -1
      if (owner !== undefined && stage) ring = place(stage, host)
    })
    return () => {
      reset()
      unlisten()
      wheel.finish(false)
    }
  })
</script>

<svelte:window
  onpointermove={point}
  onpointerup={(event) => {
    if ($player !== undefined) {
      point(event)
      wheel.finish(true)
    }
  }}
  onpointercancel={() => wheel.finish(false)}
/>
{#if options && !$held.includes('menu') && !$story}
  <div bind:this={stage} use:resize class="layer" data-film="out">
    <QuickItems {rows} {index} {show} />
    {#if $player !== undefined}
      <div role="dialog" aria-label={$t('quickItems')} class="shade">
        <section style:left={ring.x + 'px'} style:top={ring.y + 'px'} style:width={ring.radius * 2 + 'px'}>
          <svg aria-hidden="true" viewBox="-100 -100 200 200">
            {#each rows as row, i (row.item.id)}<path d={arc} transform={`rotate(${(i * 360) / rows.length})`} />{/each}
            {#if index >= 0}
              <g transform={`rotate(${(index * 360) / rows.length})`}>
                <path d={arc} fill="white" stroke="#2955fb" stroke-width="5" transform="scale(1.04)" />
              </g>
            {/if}
          </svg>
          {#each rows as row, i (row.item.id)}
            {@const distance = ring.radius - 23}

            <div
              class="slice"
              style:left={ring.radius - 22 + distance * Math.sin(i * turn) + 'px'}
              style:top={ring.radius - 22 - distance * Math.cos(i * turn) + 'px'}
            >
              <ItemTile
                {...row}
                compact
                chosen={index === i}
                pick={() => {
                  index = i
                  wheel.finish(true)
                }}
              />
            </div>
          {/each}
          {#if index >= 0}<svg aria-hidden="true" viewBox="-100 -100 200 200" class="pointer">
              <path
                transform={`rotate(${(index * 360) / rows.length})`}
                d="M-9 -40L0 -51L9 -40Z"
                fill="#2955fb"
                stroke="white"
              />
            </svg>{/if}
          <span>{rows[index] ? $t(rows[index]!.item.name) : '×'}</span>
        </section>
      </div>
    {/if}
  </div>
{/if}

<style>
  .layer,
  .shade {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .shade {
    background: #0005;
    pointer-events: auto;
    touch-action: none;
    z-index: 3;
  }
  section {
    position: absolute;
    background: var(--page);
    color: var(--words);
    border-radius: 50%;
    outline: 2px solid currentColor;
    display: grid;
    place-items: center;
    transform: translate(-50%, -50%);
    aspect-ratio: 1;
  }
  svg {
    position: absolute;
    inset: 0;
    fill: #e2e7ec;
    stroke: #131a22;
    stroke-width: 1.6;
    overflow: visible;
  }
  .pointer {
    pointer-events: none;
    z-index: 1;
  }
  .slice {
    position: absolute;
  }
  span {
    position: relative;
    display: grid;
    place-items: center;
    width: 42%;
    aspect-ratio: 1;
    background: #f4f6f8;
    color: #131a22;
    border: 5px solid #141b22;
    border-radius: 50%;
    text-align: center;
    line-height: 1.1;
    font-weight: bold;
    overflow-wrap: anywhere;
    font-size: min(1em, 16px);
  }
</style>
