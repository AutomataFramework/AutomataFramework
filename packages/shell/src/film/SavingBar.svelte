<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { clock } from '../replay/viewer.ts'

  /** While a video is made, in the replay bar's place: how far it has got, and Stop, which saves nothing (board 4b). */
  const host = getContext<Host>('host')
  const { t, stageWidth } = host
  const { saving } = host.film
</script>

{#if $saving}
  <div data-film="out" class={['replay-bar film-bar', $stageWidth < 480 && 'wrap']}>
    <span class="rec"><i></i>{$t('savingVideo')}</span>
    <span
      class="made"
      role="progressbar"
      aria-label={$t('savingVideo')}
      aria-valuemin={0}
      aria-valuemax={$saving.all}
      aria-valuenow={$saving.done}><i style:width="{(100 * $saving.done) / Math.max(1, $saving.all)}%"></i></span
    >
    <span class="time">{clock($saving.done)}&nbsp;/ {clock($saving.all)}</span>
    <button class="stop" onclick={() => host.film.stop()}>{$t('stopSaving')}</button>
  </div>
{/if}
