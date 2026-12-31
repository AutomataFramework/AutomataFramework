<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import type { Choose, MapMarker } from '../plan/markers.ts'
  import type { projection } from './projection.ts'
  import { glyphs } from './glyphs.ts'
  import type { GlyphName } from '../../maps/glyphs.ts'
  type Props = {
    points: MapMarker[]
    map: ReturnType<typeof projection>
    choose: Choose | undefined
    selected: string | undefined
  }
  let { points, map, choose, selected }: Props = $props()
  const { assetUrl, t } = getHost()
</script>

{#snippet symbol(point: MapMarker, rotation?: number)}
  {#if point.kind === 'room'}
    {$t(point.label!)}
  {:else if point.icon}
    <img alt="" src={assetUrl(point.icon)} />
  {:else}
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      {#if point.kind === 'goal' || point.kind === 'waypoint'}
        {#if rotation !== undefined}<path data-pointer transform="rotate({rotation} 12 12)" d="M20 9l3 3-3 3" />{/if}
        {#if point.kind === 'waypoint'}<circle cx="12" cy="12" r="11" fill="var(--map-solid, #0c0f13)" />{/if}
        <path d="M12 5l7 7-7 7-7-7Z" fill="var(--map-goal, #f3bd6b)" />
      {:else if point.kind === 'player'}
        <path
          d="M3 3l18 9-18 9 4-9Z"
          fill="var(--map-player, var(--accent, #f4f6f9))"
          stroke="var(--map-player-line, var(--on-accent, #0c0f13))"
        />
      {:else if point.glyph && Object.hasOwn(glyphs, point.glyph)}
        <path d={glyphs[point.glyph as GlyphName]} />
      {:else}
        <circle cx="12" cy="12" r="5" fill="currentColor" />
      {/if}
    </svg>
  {/if}
{/snippet}

{#each points as point}
  {@const flag = choose && point.kind === 'goal' ? map.flag(point.position2D) : undefined}
  {@const style = flag?.style ?? map.at(point.position2D)}
  {#if choose}
    <button
      data-kind={point.kind}
      class:pin={point.kind === 'pin'}
      {style}
      aria-label={$t(point.label ?? point.id ?? (point.kind === 'player' ? 'you' : point.kind))}
      aria-pressed={point.place && selected === point.place.id}
      onclick={() => choose?.(point.position2D, point.place, point.slot)}
    >
      {@render symbol(point, flag?.rotation)}
    </button>
  {:else}
    <b data-kind={point.kind} class:pin={point.kind === 'pin'} {style} aria-hidden="true">
      {@render symbol(point, flag?.rotation)}
    </b>
  {/if}
{/each}

<style>
  button,
  b {
    position: absolute;
    translate: -50% -50%;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 0;
    background: none;
    color: var(--map-player, #f4f6f9);
    border: none;
    border-radius: 50%;
  }
  button {
    width: 44px;
    height: 44px;
    pointer-events: auto;
  }
  button:focus-visible {
    outline: 2px solid currentColor;
  }
  button[aria-pressed='true'] {
    box-shadow: inset 0 0 0 3px #4080ff;
  }
  b {
    width: 10px;
    height: 10px;
    font-size: 10px;
    line-height: 1;
  }
  img,
  svg {
    width: min(100%, 24px);
    height: min(100%, 24px);
    shape-rendering: var(--icon-render);
  }
  [data-kind='room'] {
    color: var(--map-room-label, #f4f6f9);
    white-space: nowrap;
    text-shadow: 0 1px 2px black;
  }
  [data-kind='place'] {
    color: var(--words);
    background: var(--page);
  }
  button:is([data-kind='place'], .pin) {
    border: 2px solid var(--words);
  }
  .pin {
    background: #ff6983;
    color: black;
  }
</style>
