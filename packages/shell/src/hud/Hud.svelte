<script lang="ts">
  import { getContext } from 'svelte'
  import { clamp } from '@automataframework/core'
  import type { ReadableAtom as Readable } from 'nanostores'
  import { shape } from '../theme/shape.ts'
  import type { Hud } from '../formats/screen-schemas.ts'
  import type { Host } from '../host/host.ts'
  import { spaceSlots } from './slots.ts'
  import Stats from '../hud-zones/Stats.svelte'
  import Objective from '../hud-zones/Objective.svelte'
  import SystemBar from '../hud-zones/SystemBar.svelte'
  import { zones, places, type Entry } from '../hud-zones/zones.ts'
  import PlayerChip from '../local-input/PlayerChip.svelte'
  import Temporary from '../hud-bar/bar/Temporary.svelte'
  import HudBar from '../hud-bar/bar/HudBar.svelte'
  import Words from './hud-words/Words.svelte'
  import Picture from '../hud-bar/Picture.svelte'
  import { isChip } from './read-path.ts'
  import { chipName, chipText } from './chip.ts'
  import { countLook, countOf } from '../hud-bar/count.ts'

  /** `players` is how many play now: an item for a player who is not there is left out. In a replay the pause button
   * is a cross that closes it, in the same place. */
  let {
    hud,
    values,
    players = 1,
    replaying = false,
  }: { hud: Hud | undefined; values: Readable<string[]>; players?: number; replaying?: boolean } = $props()
  const host = getContext<Host>('host')
  let width = $state(0)
  let height = $state(0)
  const { talk } = host.game
  const playing = host.local?.playing
  const room = host.online?.room
  const present = (player: number) =>
    $room
      ? $room.places.some((seat) => seat.place === player && seat.connected)
      : $playing
        ? !!$playing[player]
        : player < players
  const { t, settings, hudShares } = host
  const { saving: filming } = host.film
  const groups = $derived(zones($talk?.talk.choices && height <= 260 ? undefined : hud, present))
  const share = (value: string): number => clamp(Number(value) || 0)
</script>

{#snippet render({ item, index }: Entry)}
  {@const opacity = $hudShares[index] ?? 1}
  {#snippet player()}
    {#if item.player !== undefined}
      <PlayerChip
        shape={host.look.playerMarks[item.player] ?? 'circle'}
        label={$t('player', { number: item.player + 1 })}
        compact={!!host.local &&
          ((height > 0 && height <= 256) || (width > 0 && width < 440 && $settings.textSize > 1))}
        player={item.player}
      />
    {/if}
  {/snippet}
  {@const piece = host.ui.hudItems.get(item.type)}
  {#if !isChip(item) || piece}
    {#if piece}
      <span
        class="chip"
        inert={(!opacity && item.type !== 'goal') || replaying}
        style:padding={isChip(item) ? undefined : '0'}
        style:min-height={isChip(item) ? undefined : '0'}
        style:opacity={item.type === 'minimap' || item.type === 'goal' ? undefined : opacity}
        style:pointer-events={opacity ? undefined : 'none'}
      >
        <piece.component {item} value={$values[index] ?? ''} show={item.show ?? piece.show} />
      </span>
    {/if}
  {:else if item.type === 'text' && item.as === 'words'}
    <Words {opacity} {item} value={$values[index] ?? ''} label={chipName(item, '', $t)} children={player} />
  {:else if item.type === 'bar' && item.temporary}
    <Temporary
      item={replaying ? undefined : item}
      share={share($values[index] ?? '')}
      name={chipName(item, $values[index] ?? '', $t)}
      children={player}
    />
  {:else}
    {@const text = chipText(item, $values[index] ?? '', $settings.language)}
    {@const label = chipName(item, $values[index] ?? '', $t)}
    <span
      style:opacity
      style:pointer-events={opacity ? undefined : 'none'}
      class="chip {item.type}"
      role={item.type === 'bar' ? 'meter' : item.type === 'text' ? 'group' : 'img'}
      aria-label={item.type === 'text' && item.icon ? label + ': ' + text : label}
      aria-valuenow={item.type === 'bar' ? share($values[index] ?? '') : undefined}
      aria-valuemin={item.type === 'bar' ? 0 : undefined}
      aria-valuemax={item.type === 'bar' ? 1 : undefined}
      use:shape={{ corner: host.look.corners.small }}
    >
      {@render player()}
      {#if item.type === 'bar'}
        <HudBar share={share($values[index] ?? '')} player={item.player} />
      {:else if item.type === 'text'}
        {#if item.icon}
          <Picture icon={item.icon} filled />
          {#if !item.where || item.where === 'top-left'}<span data-stat-label>{$t(item.label)}</span>{/if}
        {:else}<span>{$t(item.label)}</span>{/if} <b>{text}</b>
      {:else if item.type === 'count'}
        {@const look = countLook(countOf($values[index] ?? ''))}
        {#if 'number' in look}<Picture icon={item.icon} filled={look.picture === 'filled'} /><b>{look.number}</b>
        {:else}{#each { length: look.filled }, at (at)}<Picture
              icon={item.icon}
              filled
            />{/each}{#each { length: look.empty }, at (at)}<Picture icon={item.icon} filled={false} />{/each}{/if}
      {:else}
        <b>{$values[index] ?? ''}</b>
      {/if}
    </span>
  {/if}
{/snippet}

<div
  aria-hidden={$filming ? true : undefined}
  bind:clientWidth={width}
  bind:clientHeight={height}
  class="hud"
  data-part="hud"
  use:spaceSlots={host.placedHud}
>
  <div class="slot top-left">
    <Stats entries={groups.stats} {render} />
    {#each groups.objectives as entry (entry.index)}
      <Objective opacity={$hudShares[entry.index] ?? 1}>{@render render(entry)}</Objective>
    {/each}
    {#each groups.slots['top-left'] ?? [] as entry (entry.index)}
      {@render render(entry)}
    {/each}
  </div>
  <SystemBar minimap={groups.minimap} {render} {replaying} />
  {#each places as where (where)}
    <div class="slot {where}">
      {#each groups.slots[where] ?? [] as entry (entry.index)}
        {@render render(entry)}
      {/each}
    </div>
  {/each}
</div>
