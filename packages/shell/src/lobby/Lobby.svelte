<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { RoomSession } from '../room/session.ts'
  import { insetFocus } from '../theme/classes.ts'
  import PlayerChip from '../local-input/PlayerChip.svelte'
  import Progress from '../dialogs/progress/Progress.svelte'
  import Code from './Code.svelte'
  let { name, online }: { name: string; online: RoomSession } = $props()
  const host = getContext<Host>('host')
  const { t, send } = host
  const room = $derived(online.room)
  const code = $derived($room?.code || online.play.code)
  let copied = $state(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      copied = true
    } catch {
      window.prompt($t('copy'), code)
    }
  }
  const waking = $derived(name === 'onlineWaking')
  const retry = $derived(name === 'onlineCouldNotReturn' || name === 'onlineNoServer')
</script>

{#snippet action(label: string, event: string, main = false, detail = '')}
  <button class="item {insetFocus}" class:primary={main} onclick={() => send(event)}>
    {$t(label)}
    {#if detail}<small>{$t(detail, { n: host.local?.most })}</small><i aria-hidden="true">›</i>{/if}
  </button>
{/snippet}
{#if name === 'code'}
  <Code />
{:else if name === 'room' && $room}
  {@const seats = $room.places}
  <section class="screen join lobby room">
    <header>
      <div>
        <strong class="above">{$t('roomCode')}</strong>
        <div class="code-row">
          <h1 aria-label="{$t('roomCode')} {code}">{code}</h1>
          <button class="copy {insetFocus}" aria-label={$t(copied ? 'copied' : 'copy')} onclick={copy}>
            <span aria-hidden="true" class="invisible">✓ {$t('copied')}</span>
            <span>{copied ? '✓ ' + $t('copied') : '⧉ ' + $t('copy')}</span>
          </button>
          {#if typeof navigator.share === 'function'}
            <button class="share {insetFocus}" onclick={() => navigator.share({ text: code }).catch(() => {})}
              >{$t('share')}</button
            >
          {/if}
        </div>
      </div>
      <p role="status">
        <span class:count={$room.count > 0}
          >{$room.count
            ? $t('startingIn', { n: $room.count })
            : $room.waiting
              ? $t('waitingPlayers')
              : $t('readyCount', { a: seats.filter((s) => s.ready).length, b: seats.length })}</span
        >
      </p>
    </header>
    <div class="places">
      {#each Array($room.most) as _, player (player)}
        {@const seat = seats.find((one) => one.place === player)}
        {@const mine = player === $room.place}
        {#if seat}
          <div class="place" class:mine style:--ink="var(--player-{player + 1})">
            <span class="who"
              ><PlayerChip
                {player}
                shape={host.look.playerMarks[player] ?? 'circle'}
                label={$t('player', { number: player + 1 })}
              /></span
            >
            <b class="pill" class:on={seat.connected && seat.ready}
              >{seat.connected && seat.ready ? '✓ ' : ''}{$t(
                !seat.connected ? 'lostLineShort' : mine ? 'you' : seat.ready ? 'ready' : 'notReady',
              )}</b
            >
          </div>
        {:else}
          <strong class="place empty open" style:--ink="var(--words)">{$t('roomOpen')}</strong>
        {/if}
      {/each}
    </div>
    <footer>
      <button class="item {insetFocus}" class:primary={!$room.ready} onclick={() => send('room-ready')}
        >{$t($room.ready ? 'takeReadyBack' : 'ready')}</button
      >
      {@render action('leaveRoom', 'leave-room')}
    </footer>
  </section>
{:else if name === 'game-menu' || name === 'multiplayer'}
  <section class="screen lobby choices" class:match={name === 'game-menu'}>
    {#if name === 'game-menu'}
      <header>
        <h1>{$t('gameMenu')}</h1>
        <p>{$t('matchGoesOn')}</p>
      </header>
      {@render action('backToGame', 'resume', true)}
      <button
        class="item {insetFocus}"
        onclick={copy}
        aria-label="{$t('roomCode')} {code} {$t(copied ? 'copied' : 'copy')}"
        ><span>{$t('roomCode')}</span> <b>{code}</b> {copied ? '✓' : '⧉'}</button
      >
      {@render action('settings', 'settings')}
      {@render action('leaveRoom', 'leave-room')}
    {:else}
      <h1>{$t('multiplayer')}</h1>
      {@render action('playTogether', 'play-together', false, 'playTogetherSays')}
      {@render action('makeRoom', 'make-room', false, 'roomSays')}
      {@render action('joinRoom', 'join-room', false, 'roomSays')}
      {@render action('back', 'back')}
    {/if}
  </section>
{:else}
  <div class="screen lobby answer" role="dialog" aria-labelledby="room-message" data-notice={name}>
    <h1>{retry || !code ? $t('multiplayer') : code}</h1>
    <p id="room-message">{$t(name, { code })}</p>
    {#if waking}<Progress />{/if}
    <footer>
      {#if retry}{@render action(name === 'onlineNoServer' ? 'tryAgain' : 'joinRoom', 'room-retry', true)}{/if}
      {#if waking || retry}{@render action('back', 'back')}{:else}{@render action('ok', 'room-ok', true)}{/if}
    </footer>
  </div>
{/if}
