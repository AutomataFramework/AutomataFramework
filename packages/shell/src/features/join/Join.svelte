<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { type Local, deviceName } from '../local-input/local.ts'
  import { padPicture } from '../pad-pictures/pad-pictures.ts'
  import { keyName, padName } from '../remap/remap.ts'
  import PlayerChip from '../player-chip/PlayerChip.svelte'
  let { local }: { local: Local } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  // svelte-ignore state_referenced_locally
  const board = local.board.get()!
  let snapshot = $state.raw(board.read())
  const taken = $derived(snapshot.seats.filter(Boolean).length)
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
  }
</script>

<section class="join screen">
  <header>
    <h1>{$t(local.paused ? 'players' : 'whoIsPlaying')}</h1>
    <p role="status"><span class:count={!!snapshot.count && !snapshot.status}>{status}</span></p>
  </header>
  <div class="places">
    {#each snapshot.places as place, index (index)}
      {@const seat = snapshot.seats[index]}
      {@const open = !seat && (!place.action || place.action === 'tapToJoin')}
      {@const key = seat?.keys === undefined ? undefined : local.joinKeys()[seat.keys]}
      <button
        class="place"
        class:open
        class:empty={!seat}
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
            ><b>Ⓐ</b>
            {#each local.joinKeys() as code, set (set)}
              {#if code && !snapshot.seats.some((one) => one?.keys === set)}<kbd>{keyName(code)}</kbd>{/if}
            {/each}</span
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
                  stroke-width="3"
                  pathLength="1"
                  stroke-dasharray="{place.held} 1"
                /></svg
              >{/if}
          </span>
          <span class="device"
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
            {#if place.action === 'ready'}✓{:else if place.action === 'readyAsk'}{key
                ? keyName(key)
                : seat?.pad !== undefined
                  ? 'Ⓐ'
                  : '☝︎'}{/if}
            {place.action ? $t(place.action) : ''}</span
          >
        {/if}
      </button>
    {/each}
  </div>
  <small aria-live="polite">{$t(snapshot.status === 'gameFull' ? 'gameFull' : 'holdToLeave')}</small>
  <footer>
    <button onclick={() => host.send('back')}>‹ {$t('back')}</button>
    {#if local.paused}<button class="resume" disabled={!snapshot.canResume} onclick={() => host.send('resume')}
        >{snapshot.resumeWithout
          ? $t('resumeWithout', { player: $t('player', { number: snapshot.resumeWithout }) })
          : $t('resume')}</button
      >{/if}
  </footer>
</section>
