<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import { seenTips, type TipsFile } from '../tips/entry.ts'
  import TipWords from '../ui-tip-words/TipWords.svelte'
  let { id, player }: { id: string; player: number } = $props()
  const { game, t } = getHost()
  const tips = $derived(seenTips(game.file('tips', id) as TipsFile, game.memory(player)))
</script>

{#each tips as tip}
  <div class="entry"><TipWords {tip} /></div>
{:else}{$t('tipsNone')}{/each}

<style>
  .entry {
    font-weight: 600;
  }
</style>
