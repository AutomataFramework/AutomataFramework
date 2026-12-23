<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import type { Host, OpenTalk } from '../../host/host.ts'
  import PlayerChip from '../../local-input/PlayerChip.svelte'
  import Face from '../../action-hints/Face.svelte'
  import { faceOf } from '../../action-hints/face.ts'
  import { scrollBar } from '../../dialogs/scroll-bar.ts'
  let { current, replay }: { current: { talk: OpenTalk; player: number }; replay: boolean } = $props()
  const { game, t, events, controls, usingPad, local, online, look } = getContext<Host>('host')
  const playing = local?.playing
  const { talk, player } = $derived(current)
  const face = $derived(
    faceOf(
      $controls.find((row) => row.id === 'use'),
      $usingPad,
    ),
  )
  let box: HTMLElement
  // Space clicks on release, often after a new line has replaced the focused button.
  let ignoreClick = false
  let ignorePress = false
  function press(index: number, click?: MouseEvent) {
    if (replay || (click?.detail === 0 && ignoreClick) || (talk.choices && !talk.choices[index]?.open)) return
    if (click) {
      game.pressed('use', player)
      ignorePress = true
    } else ignoreClick = true
    if (talk.choices) game.command('talk.choose', { index }, player)
    else game.command('talk.next', undefined, player)
  }
  function tap(event: MouseEvent) {
    if (
      !talk.choices &&
      event.target instanceof Element &&
      !event.target.closest('button') &&
      matchMedia('(pointer: coarse)').matches
    )
      press(0, event)
  }
  onMount(() => {
    if (replay) return
    ignoreClick = game.pressed('use', player) || game.down('use', player)
    let frame: number
    function poll() {
      const down = game.down('use', player)
      if (game.pressed('use', player) && !ignorePress) {
        const index = Array.from(box.querySelectorAll('button')).findIndex(
          (button) => button === document.activeElement,
        )
        if (index >= 0) press(index)
        else if (!talk.choices) press(0)
      }
      if (!down) ignorePress = ignoreClick = false
      frame = requestAnimationFrame(poll)
    }
    frame = requestAnimationFrame(poll)
    box.addEventListener('click', tap)
    return () => {
      box.removeEventListener('click', tap)
      cancelAnimationFrame(frame)
    }
  })
  $effect(() => {
    const words = $t(talk.words)
    const speaker = talk.speaker && $t(talk.speaker)
    if (!replay) box.querySelector('button')?.focus({ preventScroll: true })
    events.emit('say', { kind: 'talk', words: speaker ? $t('speakerSays', { speaker, words }) : words })
  })
</script>

<section class="view dialogue" class:choices={!!talk.choices} bind:this={box}>
  {#key current}
    <div class="items" use:scrollBar={() => {}}>
      {#if !online?.play.state && $playing && $playing.filter(Boolean).length > 1}<PlayerChip
          shape={look.playerMarks[player] ?? 'circle'}
          label={$t('player', { number: player + 1 })}
          {player}
        />
      {/if}
      {#if talk.speaker}<strong>{$t('speakerSays', { speaker: $t(talk.speaker), words: '' })}</strong>
      {/if}{$t(talk.words)}
    </div>
    {#if !replay}
      {#if talk.choices}
        <div class="answers items pairs">
          {#each talk.choices as choice, index}
            <button aria-disabled={!choice.open} onclick={(event) => press(index, event)}
              >{$t(choice.words)}
              {#if !choice.open}<span aria-hidden="true"> · {$t('choiceClosed')}</span>{/if}</button
            >
          {/each}
        </div>
      {:else}
        <button class="next" onclick={(event) => press(0, event)}><Face {face} />{$t('talkNext')}</button>
      {/if}
    {/if}
  {/key}
</section>

<style>
  :global(.layer:has(.dialogue) .hud .pausebtn) {
    z-index: 1;
  }
  :global(.layer:has(.dialogue) .hud .pausebtn .shape .body) {
    stroke: var(--words);
    stroke-width: 2px;
  }
  .dialogue {
    position: absolute;
    bottom: calc(var(--safe-bottom, 0px) + 12px);
    left: 50%;
    transform: translateX(-50%);
    width: min(92%, 720px);
    max-height: 50%;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: var(--page);
    color: var(--words);
    border: 2px solid currentColor;
    border-radius: 16px;
    padding: 12px;
    pointer-events: auto;
    line-height: 1.3;
  }
  .items {
    overflow-y: auto;
    padding-right: 8px;
    overscroll-behavior: contain;
  }
  .answers {
    display: grid;
    gap: 6px;
    flex: none;
    margin-top: auto;
    padding: 0;
  }
  button {
    min-height: 44px;
    border: 2px solid currentColor;
    border-radius: 10px;
    padding: 4px 10px;
    font: inherit;
  }
  button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -5px;
  }
  button[aria-disabled='true'] {
    border-style: dashed;
    color: color-mix(in srgb, var(--words) 80%, var(--page));
  }
  .next {
    align-self: end;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  @container (height <= 260px) {
    .dialogue {
      bottom: 0;
      max-height: 100%;
      width: 100%;
      padding: 6px 8px;
      gap: 4px;
    }
    .choices {
      height: 100%;
    }
    .choices .items:not(.answers) {
      padding-right: 68px;
    }
    .dialogue:not(.choices) .items {
      min-width: 0;
      flex: 1;
      max-height: calc(100cqh - 84px);
    }
    .dialogue:not(.choices) {
      flex-direction: row;
      align-items: center;
    }
    .next {
      flex: none;
      align-self: center;
    }
    .answers {
      grid-template-columns: 1fr 1fr;
      gap: 4px;
    }
  }
</style>
