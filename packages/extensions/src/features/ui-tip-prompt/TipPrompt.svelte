<script lang="ts">
  import { onMount } from 'svelte'
  import { ticksFromSeconds, type Feedback } from '@automataframework/core'
  import { getHost, type OverlayProps } from '@automataframework/shell/kit'
  import Bulb from '../ui-tip-words/Bulb.svelte'
  import TipWords from '../ui-tip-words/TipWords.svelte'
  import { tipRoom } from '../ui-tip-room/room.ts'
  const host = getHost()
  let { visible, show }: OverlayProps = $props()
  const { game, events, t, round, drawnTick, parts, online } = host
  const { held, talk } = game
  type Tip = Extract<Feedback, { type: 'tip' }>
  let queue = $state<Tip[]>([])
  let start: number | undefined
  let words = $state<ReturnType<typeof TipWords>>()
  const current = $derived(queue[0])
  function reset() {
    queue = []
    start = undefined
  }
  function receive(items: Feedback[]) {
    const seat = online?.play.lobby?.place
    for (const item of items)
      if (
        item.type === 'tip' &&
        queue.length < 9 &&
        (seat === undefined || item.player === undefined || seat === item.player)
      )
        queue.push(item)
  }
  onMount(() => {
    const stop = drawnTick.listen((now) => {
      if (!current || start === undefined || !visible || $held || $talk) return
      if (
        now - start >= ticksFromSeconds(show.for ?? 8) ||
        (current.action && game.pressed(current.action, current.player))
      ) {
        queue.shift()
        start = undefined
      }
    })
    const clear = round.listen(reset)
    events.on('feedback', receive)
    events.on('win', reset)
    events.on('lose', reset)
    return () => {
      stop()
      clear()
      events.off('feedback', receive)
      events.off('win', reset)
      events.off('lose', reset)
    }
  })
  function place(node: HTMLElement) {
    const shell = node.closest('.automata-shell')!
    function fit() {
      const spot = tipRoom(shell, node, host)
      node.style.visibility = spot ? 'visible' : 'hidden'
      node.toggleAttribute('data-placed', !!spot)
      if (!spot) {
        node.classList.add('smaller')
        return
      }
      node.style.left = spot.left + 'px'
      node.style.top = spot.top + 'px'
      if (start === undefined && current) {
        start = drawnTick.get()
        if (current.action) game.pressed(current.action, current.player)

        events.emit('say', { kind: 'game', words: t.get()('tipSays', { words: words!.spoken() }) })
      }
    }
    const observer = new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.target === shell)) node.classList.remove('smaller')
      fit()
    })
    observer.observe(node)
    observer.observe(shell)
    for (const pad of shell.querySelectorAll('.pad,.hud .chip,.hud button,.captions')) observer.observe(pad)
    const stop = parts.playerPosition.listen(fit)
    return () => {
      observer.disconnect()
      stop()
    }
  }
</script>

{#if visible && !$held && !$talk && current}
  {#key current}
    <div class="tip-prompt" {@attach place}>
      <Bulb />
      <TipWords tip={current} bind:this={words} />
    </div>
  {/key}
{/if}

<style>
  .tip-prompt {
    position: absolute;
    visibility: hidden;
    pointer-events: none;
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--page);
    color: var(--words);
    max-width: min(92%, 32em);
    width: max-content;
    border-radius: 8px;
    padding: 6px 10px;
    font-weight: 600;
  }
  .tip-prompt:global(.smaller) {
    font-size: 0.85em;
  }
</style>
