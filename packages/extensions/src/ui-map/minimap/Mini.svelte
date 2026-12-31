<script lang="ts">
  import { getHost, type HudPieceProps } from '@automataframework/shell/kit'
  import { mapWaypoint } from '../../maps/waypoint.ts'
  import { objective } from '../drawing/route.ts'
  import Drawing from '../drawing/Drawing.svelte'
  import { currentMap } from '../plan/plan.ts'
  import { markerBounds } from '../drawing/projection.ts'
  import { playerUp, radar, trackHeading } from './radar.ts'
  let { item }: HudPieceProps = $props()
  const host = getHost()
  const { game, t, online, drawnTick, round, settings, parts } = host
  const { markers, facing } = parts
  const room = online?.room
  const plan = $derived.by(() => {
    void $drawnTick
    return currentMap(
      host,
      typeof item.map === 'string' ? item.map : undefined,
      typeof item.level === 'string' ? item.level : undefined,
    )
  })
  const file = $derived(plan.file)
  const player = $derived(typeof item.player === 'number' ? item.player : $room?.place)
  let width = $state(0),
    height = $state(0)
  const position = $derived($markers.find((marker) => marker.kind === 'player')?.position2D ?? $facing?.position2D)
  const track = $derived.by(() => {
    void $round
    void plan
    return trackHeading()
  })
  let degrees = $state<number>()
  $effect(() => {
    degrees = track(position, $facing?.degrees)
  })
  const camera = $derived(
    position && width && height
      ? radar(
          width,
          height,
          plan.bounds2D ?? markerBounds($markers),
          position,
          degrees,
          playerUp($settings.minimapHeading, item.heading),
          typeof item.range === 'number' ? item.range : undefined,
        )
      : undefined,
  )
  const waypoint = $derived.by(() => {
    void $drawnTick
    return file ? mapWaypoint(file, game.memory(player)) : null
  })
  const edge = $derived(camera?.edge(objective(waypoint, $markers)))
  function open() {
    const select = game.select()
    if (!select || !file) return
    const { tabs } = game.file('select', select.id) as { tabs: { type: string; map?: string }[] }
    const index = tabs.findIndex((tab) => tab.type === 'map' && tab.map === file.id)
    if (index >= 0 && game.show({ type: 'select', id: select.id, player: player ?? 0 })) game.pickTab(index)
  }
</script>

<button
  aria-label={$t('map')}
  disabled={!file}
  onclick={open}
  bind:clientWidth={width}
  bind:clientHeight={height}
  style:--direction={(camera?.direction ?? 0) + 'deg'}
>
  <Drawing {plan} {player} {camera} {waypoint} />
  {#if camera?.cone}
    <span aria-hidden="true" style:width={2 * camera.cone + 'px'}></span>
  {/if}
  {#if camera?.north}
    <strong aria-hidden="true" style:left={camera.north.x + 'px'} style:top={camera.north.y + 'px'}>N</strong>
  {/if}
  {#if edge}
    <svg
      data-objective
      aria-hidden="true"
      width="16"
      height="16"
      style:left={edge.x + 'px'}
      style:top={edge.y + 'px'}
      style:rotate={edge.angle + 'rad'}
    >
      <path d="M4 2L12 8 4 14 6 8Z" fill="var(--map-goal, #f3bd6b)" stroke="var(--map-goal-line, #5a3d0a)" />
    </svg>
  {/if}
</button>

<style>
  button {
    position: relative;
    pointer-events: auto;
    width: clamp(76px, 13cqw, 140px);
    aspect-ratio: 1.45;
    min-height: 44px;
    border: 2px solid var(--page);
    border-radius: 8px;
    overflow: hidden;
  }
  button :global([data-kind='player'] svg) {
    rotate: calc(var(--direction) - 90deg);
  }
  svg,
  span,
  strong {
    position: absolute;
    translate: -50% -50%;
    pointer-events: none;
  }
  span {
    top: 50%;
    left: 50%;
    aspect-ratio: 1;
    rotate: var(--direction);
    background: conic-gradient(from -30deg, var(--map-cone, #f4f6f93d) 60deg, transparent 60deg);
    mask: radial-gradient(closest-side, black, transparent);
  }
  strong {
    color: var(--map-compass, white);
    font-size: 10px;
    line-height: 1;
    text-shadow: 0 1px 2px black;
  }
  button:focus-visible {
    outline: 3px solid var(--words);
    box-shadow: 0 0 0 6px var(--page);
  }
</style>
