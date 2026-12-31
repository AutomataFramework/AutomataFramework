<script lang="ts">
  import SaveChoice from '../save-choice/SaveChoice.svelte'
  import { getContext, onMount } from 'svelte'
  import type { Host } from '../../host/host.ts'
  const host = getContext<Host>('host')
  const { t } = host
  const { canVideo } = host.film
  onMount(() => void host.film.check())
</script>

{#if host.saveFiles !== 'none'}
  <div class="film-buttons">
    {#if $canVideo}
      <button
        data-part="hud-button"
        class="film-video"
        aria-label={$t('saveVideo')}
        onclick={() => void host.film.saveVideo()}
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"
          ><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></svg
        >
      </button>
    {/if}
    <button data-part="hud-button" aria-label={$t('savePicture')} onclick={() => void host.film.savePicture()}>
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg
      >
    </button>
  </div>
  <i></i>
  <SaveChoice />
  <i></i>
{/if}
