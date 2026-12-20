<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import { talkLogMost } from '../talk/talk.ts'
  import { tick } from 'svelte'
  let { id }: { player: number; id: string } = $props()
  const { game, t } = getHost()
  const lines = game.talkLog().slice(-talkLogMost)
  let log: HTMLElement
  $effect(() => {
    if (!lines.length) return
    void tick().then(() => {
      const list = log?.parentElement
      if (list) list.scrollTop = list.scrollHeight
    })
  })
</script>

<div bind:this={log} data-log={id}>
  {#if lines.length === talkLogMost}{$t('talkEarlier')}{/if}
  {#each lines as [speaker, words, chosen]}
    <p class="entry" class:chosen>
      {#if speaker || chosen}<strong
          >{chosen ? '↳ ' : ''}{$t('speakerSays', { speaker: $t(chosen ? 'you' : speaker), words: '' })}</strong
        >{/if}{$t(words)}
    </p>
  {:else}{$t('talkNone')}{/each}
</div>

<style>
  div p.entry {
    display: block;
    background: none;
    padding: 0;
    margin: 0 0 10px;
    min-height: 0;
  }
  .chosen {
    font-weight: bold;
  }
</style>
