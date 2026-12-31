<script lang="ts">
  import { getHost, type TabProps } from '@automataframework/shell/kit'
  import { createRuleManager, type Vector2D, clamp, length2D } from '@automataframework/core'
  import type { MapFile } from '../maps/schema.ts'
  import { mapWaypoint } from '../maps/waypoint.ts'
  import { floorAt } from '../map-geometry/floors.ts'
  import { legendFilters, visibleLegend } from './plan/markers.ts'
  import { canTravel, mapPins } from '../maps/maps.ts'
  import { playerUp } from './minimap/radar.ts'
  import Drawing from './drawing/Drawing.svelte'
  import { currentMap } from './plan/plan.ts'
  let { tab, screen, short }: TabProps = $props()
  const host = getHost()
  const { game, t, assetUrl, drawnTick, settings, hud } = host
  const { playerPosition } = host.parts
  const { depth } = game
  const plan = $derived(currentMap(host, String(tab.map)))
  const file = $derived(plan.file!)
  const player = $derived(screen.player)
  const rotating = $derived.by(() => {
    const item = $hud?.items.find((one) => one.type === 'minimap' && (!one.map || one.map === file.id))
    return playerUp($settings.minimapHeading, item?.type === 'minimap' && item.heading)
  })
  const memory = () => game.memory(player)
  const kinds = $derived.by(() => {
    void $drawnTick
    return visibleLegend(file, memory())
  })
  const saved = legendFilters(game)
  let hidden = $derived(saved.get(file.id) ?? [])
  let floorId = $state<string>()
  const altitude = $derived($playerPosition && 'z' in $playerPosition ? $playerPosition.y : undefined)
  const activeFloor = $derived(floorId ?? floorAt(plan.floors, altitude)?.id)
  let zoom = $state(1),
    center = $state<Vector2D>(),
    revision = $state(0)
  let drawing: Drawing
  type Place = MapFile['places'][number]
  let selection = $state.raw<{ point: Vector2D; place?: Place | undefined; slot?: number | undefined }>()
  const waypoint = $derived.by(() => {
    void $drawnTick
    void revision
    return mapWaypoint(file, memory())
  })
  const selectedWaypoint = $derived(waypoint && selection?.point.x === waypoint.x && selection.point.y === waypoint.y)
  const place = $derived(selection?.place)
  const rules = createRuleManager()
  const travel = $derived(place && canTravel(file, memory(), place.id, rules, { tick: $drawnTick, player }))
  const asking = $derived($depth > 1 && place)
  const view = $derived({ plan, floorId, player, hidden, center, zoom, waypoint, revision })
  function choose(point: Vector2D, target?: Place, slot?: number) {
    selection = { point, place: target, slot }
    if (target && !selectedWaypoint) {
      center = point
      zoom = Math.max(zoom, 1.5)
    }
  }
  function command(name: string, params: Record<string, string | number>) {
    game.command('map.' + name, { map: file.id, ...params }, player)
    revision++
    selection = undefined
  }
  let drag: { x: number; y: number; origin: Vector2D } | undefined
  let moved = false
  function local(event: MouseEvent & { currentTarget: HTMLElement }) {
    const rect = event.currentTarget.getBoundingClientRect()
    return drawing.world(event.clientX - rect.left, event.clientY - rect.top)
  }
  function pan(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (!drag) return
    const point = local(event)
    if (!moved && length2D({ x: event.clientX - drag.x, y: event.clientY - drag.y }) < 5) return
    moved = true
    const current = drawing.world()
    center = { x: current.x + drag.origin.x - point.x, y: current.y + drag.origin.y - point.y }
  }
</script>

<div data-pack class="atlas" class:short inert={!!asking}>
  <section>
    <button
      class="surface"
      aria-label={$t('addPin')}
      onpointerdown={(event) => {
        moved = false
        event.currentTarget.setPointerCapture(event.pointerId)
        drag = { x: event.clientX, y: event.clientY, origin: local(event) }
      }}
      onpointermove={pan}
      onlostpointercapture={() => (drag = undefined)}
      onclick={(event) => {
        if (!event.detail || !moved) choose(event.detail ? local(event) : drawing.world())
      }}
    ></button>
    <Drawing bind:this={drawing} selected={place?.id} {choose} {...view} />
    <nav>
      <button
        aria-label={$t('findMe')}
        onclick={() => {
          center =
            $playerPosition && 'z' in $playerPosition ? { x: $playerPosition.x, y: $playerPosition.z } : $playerPosition
          floorId = undefined
          zoom = 2
        }}>➤</button
      >
      {#each [1, -1] as step}<button
          aria-label={$t(step === 1 ? 'zoomIn' : 'zoomOut')}
          onclick={() => (zoom = clamp(zoom * 2 ** step, 1, 8))}>{step === 1 ? '+' : '−'}</button
        >{/each}
      <button
        aria-label={$t('fitMap')}
        onclick={() => {
          center = undefined
          zoom = 1
          selection = undefined
        }}>⛶</button
      >
    </nav>
  </section>
  {#if selection}
    <article>
      <button aria-label={$t('back')} onclick={() => (selection = undefined)}>←</button>
      {#if place}
        <strong>{$t(place.name)}</strong>
        {#if place.travel}
          <button data-travel disabled={!travel} onclick={game.card}
            >{!travel ? '🔒 ' : ''}{$t('travelHere')}{#if !travel}<br /><small>{$t('travelLocked')}</small>{/if}</button
          >
        {/if}
      {/if}
      {#if selectedWaypoint}
        <button class="primary" onclick={() => command('unwaypoint', {})}>{$t('clearWaypoint')}</button>
      {:else}
        <button class="primary" onclick={() => command('waypoint', { ...selection!.point })}>{$t('setWaypoint')}</button
        >
      {/if}
      {#if selection.slot !== undefined}
        <button onclick={() => command('unpin', { slot: selection!.slot! })}>{$t('removePin')}</button>
      {:else if !place && !selectedWaypoint}
        <button disabled={mapPins(file, memory()).length >= 8} onclick={() => command('pin', { ...selection!.point })}
          >{$t('addPin')}</button
        >
      {/if}
    </article>
  {:else}
    <aside>
      {#if waypoint}<button onclick={() => command('unwaypoint', {})}>{$t('clearWaypoint')}</button>{/if}
      <button data-part="chip" aria-pressed={rotating} onclick={() => host.set('minimapHeading', rotating ? 1 : 2)}
        >{$t('rotateMinimap')}</button
      >
      {#each plan.floors.length >= 2 ? plan.floors : [] as floor}
        <button data-part="chip" aria-pressed={activeFloor === floor.id} onclick={() => (floorId = floor.id)}
          >{floor.label ? $t(floor.label) : floor.id}</button
        >
      {/each}
      {#each kinds as kind}
        {@const on = !hidden.includes(kind.id)}
        <button
          aria-pressed={on}
          onclick={() => {
            hidden = on ? [...hidden, kind.id] : hidden.filter((id) => id !== kind.id)
            saved.set(file.id, hidden)
          }}
          >{#if kind.icon}<img width="18" alt="" src={assetUrl(kind.icon)} />{/if}{on ? '✓' : '−'}
          {$t(kind.label)}</button
        >
      {/each}
    </aside>
  {/if}
</div>
{#if asking}
  <div role="dialog" aria-modal="true" aria-label={$t('askTravel', { place: $t(asking.name) })}>
    <strong>{$t('askTravel', { place: $t(asking.name) })}</strong>
    <button
      class="primary"
      onclick={() => {
        command('travel', { place: asking.id })
        game.close()
      }}>{$t('yes')}</button
    >
    <button onclick={game.back}>{$t('stay')}</button>
  </div>
{/if}

<style>
  .atlas {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 6px;
    gap: 6px;
  }
  section {
    position: relative;
    flex: 1;
    background: #24313c;
    --viewport: 0 56px 0 0;
    overflow: hidden;
    border-radius: 8px;
    border: 1px solid;
  }
  :global(.contrast-2) section {
    background: black;
  }
  button,
  article,
  [role='dialog'] {
    background: var(--page);
    color: var(--words);
    border-radius: 7px;
  }
  button {
    min-width: 44px;
    min-height: 44px;
    border: 1px solid;
    padding: 3px 7px;
    font-weight: 700;
    line-height: 1.08;
  }
  button:focus-visible {
    outline: 3px solid var(--words);
    outline-offset: -5px;
  }
  .surface {
    position: absolute;
    inset: var(--viewport);
    touch-action: none;
    cursor: grab;
  }
  section:has(.surface:focus-visible) {
    outline: 3px solid var(--words);
  }
  nav,
  aside,
  article {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }
  nav {
    position: absolute;
    right: 6px;
    width: 44px;
    bottom: 6px;
    flex-direction: column;
  }
  aside,
  article {
    max-height: 46%;
    overflow: auto;
    align-items: center;
  }
  aside {
    order: -1;
  }
  img {
    display: inline;
    vertical-align: middle;
  }
  [aria-pressed='false'],
  button:disabled {
    border: 2px dashed;
  }
  [aria-pressed='false']:not([data-part='chip']) {
    text-decoration: line-through;
  }
  article {
    border: 1px solid;
    padding: 4px;
    line-height: 1.1;
  }
  .primary:enabled {
    background: var(--words);
    color: var(--page);
  }
  [role='dialog'] {
    position: absolute;
    inset: 50% auto auto 50%;
    translate: -50% -50%;
    width: min(94%, 22em);
    padding: 8px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 8em), 1fr));
    gap: 6px;
    box-shadow: 0 0 0 200vmax #000a;
    text-align: center;
    border: 2px solid;
  }
  [role='dialog'] strong,
  .short article :is(.primary, [data-travel]) {
    grid-column: 1/-1;
  }
  .short :is(article, aside) {
    order: 1;
    width: 42%;
    max-height: 100%;
    align-content: flex-start;
  }
  .short {
    flex-direction: row;
  }
  .short section {
    --viewport: 0 0 0 102px;
  }
  .short nav {
    left: 5px;
    width: 92px;
    flex-direction: row;
  }
  .short article {
    display: grid;
    width: clamp(42%, 16em, 54%);
    grid: max-content max-content / auto 1fr;
    line-height: 1;
  }
</style>
