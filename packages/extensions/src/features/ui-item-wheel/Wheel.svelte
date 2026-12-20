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
  const background = $derived(
    index < 0
      ? 'var(--page)'
      : `conic-gradient(from ${(index - 0.5) * turn}rad, var(--button) ${turn}rad, var(--page) 0)`,
  )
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
      if (owner !== undefined) ring = place(stage, host)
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
{#if options}
  <div bind:this={stage} use:resize class="layer" data-film="out">
    <QuickItems {rows} {show} />
    {#if $player !== undefined}
      <div role="dialog" aria-label={$t('quickItems')} class="shade">
        <section
          style:background
          style:left={ring.x + 'px'}
          style:top={ring.y + 'px'}
          style:width={ring.radius * 2 + 'px'}
        >
          {#each rows as row, i (row.item.id)}
            {@const distance = ring.radius - 25}
            <i style:transform={`rotate(${(i - 0.5) * turn}rad)`}></i>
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
  }
  section {
    transform: translate(-50%, -50%);
    aspect-ratio: 1;
  }
  i {
    position: absolute;
    top: 0;
    height: 50%;
    width: 2px;
    background: var(--line);
    transform-origin: bottom;
  }
  .slice {
    position: absolute;
  }
  span {
    position: relative;
    background: var(--page);
    padding: 5px;
    border-radius: 12px;
    max-width: 45%;
    text-align: center;
  }
</style>
