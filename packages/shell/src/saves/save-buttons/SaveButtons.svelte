<script lang="ts">
  import SaveChoice from '../save-choice/SaveChoice.svelte'
  import { getContext, onMount } from 'svelte'
  import type { Host } from '../../host/host.ts'
  import { shape } from '../../theme/shape.ts'

  /** Board 4b, placement A: the film camera and the camera beside the replay's cross, and what was just saved. */
  const host = getContext<Host>('host')
  const { t } = host
  const { canVideo, saved, savedGameOnly } = host.film
  onMount(() => void host.film.check())
  // "Video saved to this device", or to the host by its own name, never translated.
  const said = $derived($saved && `${$saved}Saved${host.saveFiles === 'handoff' ? 'ToHost' : 'Here'}`)
  const corner = { corner: host.look.corners.small }
</script>

{#if host.saveFiles !== 'none'}
  <div data-film="out" class="film-buttons">
    <SaveChoice />
    {#if $canVideo}
      <button
        class="chip film-video"
        aria-label={$t('saveVideo')}
        use:shape={corner}
        onclick={() => void host.film.saveVideo()}
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"
          ><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></svg
        >
      </button>
    {/if}
    <button class="chip" aria-label={$t('savePicture')} use:shape={corner} onclick={() => void host.film.savePicture()}>
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg
      >
    </button>
  </div>
{/if}
{#if said}<span data-film="out" class="film-saved" role="status"
    >{$t(said, { host: host.destination })}: {$t($savedGameOnly ? 'saveGameOnly' : 'saveWholeScreen')}</span
  >{/if}
