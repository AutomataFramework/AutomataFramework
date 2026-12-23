<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { Face } from './face.ts'

  /** A control's face on a button: its pad picture, its key's cap, or its words (`face.ts`). */
  let { face }: { face: Face } = $props()
  const { t } = getContext<Host>('host')
</script>

{#if 'picture' in face}<span class="face picture" role="img" aria-label={$t(face.word)}>{@html face.picture}</span
  >{:else if 'cap' in face}<span class="face cap">{face.cap}</span>{:else}<span class="face">{face.word}</span>{/if}

<style>
  .face {
    display: inline-flex;
    font-size: 0.75em;
  }
  .picture {
    width: 24px;
    height: 24px;
  }
  .face :global(.cut) {
    fill: var(--page);
  }
  .cap {
    display: grid;
    place-items: center;
    min-width: 1.4em;
    height: 1.4em;
    padding: 0 4px;
    border: 2px solid var(--words);
    border-bottom-width: 3px;
    border-radius: 5px;
    font-weight: 800;
    line-height: 1;
  }
</style>
