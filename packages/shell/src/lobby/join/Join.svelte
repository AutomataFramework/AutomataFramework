<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import { insetFocus } from '../../theme/classes.ts'
  import type { Host } from '../../host/host.ts'
  import { type Local, deviceName } from '../../local-input/local.ts'
  import { padPicture } from '../../hints/pad-pictures.ts'
  import { keyName, padName } from '../../remap/remap.ts'
  import PlayerChip from '../../local-input/PlayerChip.svelte'
  let { local }: { local: Local } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  // svelte-ignore state_referenced_locally
  const board = local.board.get()!
  let snapshot = $state.raw(board.read())
  const taken = $derived(snapshot.seats.filter(Boolean).length)
  const freeKeys = $derived(
    local
      .joinKeys()
      .flatMap((code, set) => (code && !snapshot.seats.some((one) => one?.keys === set) ? [keyName(code)] : [])),
  )
  const missing = $derived(snapshot.places.findIndex((one) => one.action === 'takeOver'))
  const status = $derived(
    snapshot.status === 'joinOtherWay' || snapshot.status === 'tooFewPlayers'
      ? $t(snapshot.status)
      : local.paused
        ? missing < 0
          ? $t('nPlaying', { n: taken })
          : $t('padUnplugged', { player: $t('player', { number: missing + 1 }) })
        : snapshot.count
          ? $t('startingIn', { n: snapshot.count })
          : taken < local.least
            ? $t('needPlayers', { n: local.least })
            : $t('readyCount', { a: snapshot.ready, b: taken }),
  )
  onMount(() => {
    let frame = 0
    function draw() {
      snapshot = board.read()
      local.preview(snapshot.seats)
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  })
  const device = (event: PointerEvent) => (event.pointerType === 'mouse' ? { keys: 0 } : {})
  function down(event: PointerEvent, open: boolean) {
    if (event.button !== 0) return
    if (event.isTrusted) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    board.down(device(event), open)
    snapshot = board.read()
  }
</script>

{#snippet padA()}
  <i class="pad-a" aria-hidden="true"><span>A</span></i>
{/snippet}

<section class="join screen">
  <header>
    {#if local.paused}<strong class="above">{$t('paused')}</strong>{/if}
    <h1>{$t(local.paused ? 'players' : 'whoIsPlaying')}</h1>
    <p role="status">
      {#if local.paused && snapshot.status === 'gameFull'}<small>{$t('gameFull')}</small>{:else}
        <span
          class:count={!!snapshot.count && snapshot.status !== 'joinOtherWay' && snapshot.status !== 'tooFewPlayers'}
          >{status}</span
        >
      {/if}
    </p>
  </header>
  <div class="places">
    {#each snapshot.places as place, index (index)}
      {@const seat = snapshot.seats[index]}
      {@const open = !seat && (!place.action || place.action === 'tapToJoin')}
      {@const key = seat?.keys === undefined ? undefined : local.joinKeys()[seat.keys]}
      <button
        class="place {insetFocus}"
        class:open
        class:empty={!seat}
        aria-label={open && !snapshot.canTouch && !freeKeys.length ? $t('tapToJoin') : undefined}
        style:--ink={open ? 'var(--muted)' : `var(--player-${index + 1})`}
        onpointerdown={(event) => down(event, !seat)}
        onpointerup={(event) => board.release(device(event))}
        onpointercancel={(event) => board.release(device(event))}
        onclick={(event) => {
          if (!event.detail) board.press({ keys: 0 }, !seat)
        }}
      >
        {#if open}
          {#if snapshot.canTouch}<strong>＋ {$t('tapToJoin')}</strong>{/if}
          <span class="free"
            >{@render padA()}
            {#each freeKeys as name, set (set)}<kbd>{name}</kbd>{/each}</span
          >
        {:else}
          {#if place.held > 0}<span class="rails" style:width="{place.held * 100}%"></span>{/if}
          <span class="who">
            <PlayerChip
              player={index}
              label={$t('player', { number: index + 1 })}
              shape={host.look.playerMarks[index] ?? 'circle'}
            />
            {#if place.held > 0}<svg class="hold-ring" viewBox="0 0 36 36" aria-hidden="true"
                ><circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="currentColor"
                  opacity=".2"
                  stroke-width="3"
                /><circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="3"
                  pathLength="1"
                  stroke-dasharray="{place.held} 1"
                /></svg
              >{/if}
          </span>
          <span class="device"
            ><svg viewBox="0 0 24 24" aria-hidden="true"
              ><path
                d={!seat
                  ? place.action === 'takeOver'
                    ? 'M9 3v5m6-5v5M6 8h12v4a6 6 0 0 1-12 0ZM12 18v4M3 21 21 3'
                    : 'M4 3h12l4 4v14H4ZM8 3v6h8V3M8 21v-7h8v7'
                  : seat.pad !== undefined
                    ? 'M7 6h10q4 0 5 11-1 5-6-2H8q-5 7-6 2Q3 6 7 6ZM6 11h4M8 9v4m7-2h.2m2-2h.2'
                    : seat.keys !== undefined
                      ? 'M2 5h20v14H2ZM6 9h.2M10 9h.2M14 9h.2M18 9h.2M7 14h10'
                      : 'M9 13V4a2 2 0 0 1 4 0v6q9 0 7 7l-2 5H9l-6-8q0-4 6 1Z'}
              /></svg
            >{seat ? deviceName(seat, $t) : $t(place.action === 'takeOver' ? 'unplugged' : 'savedPlace')}</span
          >
          <span class="hints">
            {#if seat}
              {#if seat.keys === undefined && seat.pad === undefined}{$t('hintScreenButtons')}
              {:else}
                {#each local.actions.slice(0, 2) as action (action.id)}
                  {@const binding = local.bindings[seat.keys ?? index]}
                  {@const picture =
                    seat.pad !== undefined
                      ? padPicture(binding?.pad[action.id]?.[0] ?? action.pad[0] ?? '')
                      : undefined}
                  <span
                    >{$t(action.label)}
                    {#if picture}<span class="glyph" role="img" aria-label={$t(picture.word)}>{@html picture.svg}</span
                      >{:else}
                      <kbd
                        >{seat.pad !== undefined
                          ? padName(binding?.pad[action.id]?.[0] ?? action.pad[0] ?? '')
                          : (binding?.keys[action.id] ?? []).map(keyName).join(' ')}</kbd
                      >{/if}</span
                  >
                {/each}
              {/if}
            {/if}
          </span>
          <span class="pill" class:on={place.action === 'ready'}>
            {#if place.action === 'ready'}✓{:else if place.action === 'readyAsk' || place.action === 'takeOver' || place.action === 'take'}
              {#if key}<kbd>{keyName(key)}</kbd
                >{:else if !seat || seat.pad !== undefined}{@render padA()}{:else}☝︎{/if}{/if}
            {place.action ? $t(place.action) : ''}</span
          >
        {/if}
      </button>
    {/each}
  </div>
  {#if !local.paused}<small aria-live="polite">{$t(snapshot.status === 'gameFull' ? 'gameFull' : 'holdToLeave')}</small
    >{/if}
  <footer>
    <button class={insetFocus} onclick={() => host.send('back')}>‹ {$t('back')}</button>
    {#if local.paused}<button
        class="resume {insetFocus}"
        disabled={!snapshot.canResume}
        onclick={() => host.send('resume')}
        >{snapshot.resumeWithout
          ? $t('resumeWithout', { player: $t('player', { number: snapshot.resumeWithout }) })
          : $t('resume')}</button
      >{/if}
  </footer>
</section>

<style>
  .pad-a {
    display: inline-grid;
    place-items: center;
    width: 1.05em;
    height: 1.05em;
    border-radius: 50%;
    background: var(--button-words);
    color: var(--button);
    font-style: normal;
    line-height: 1;
  }
  .pad-a span {
    font-size: 0.75em;
  }
  .empty .pad-a {
    color: var(--page);
    background: var(--words);
  }
</style>
