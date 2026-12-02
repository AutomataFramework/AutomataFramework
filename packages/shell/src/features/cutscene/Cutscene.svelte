<script lang="ts">
  import { getContext } from 'svelte'
  import type { ReadableAtom } from 'nanostores'
  import type { Host } from '../host/host.ts'
  import type { Scene } from './cutscene.ts'

  /**
   * Over the game: while a cutscene plays, a big Skip button, its caption and its described sound; in play, the
   * objective, each a word name looked up in the player's language (the text itself when no word has that name).
   * `paused` puts the Skip button over the pause menu instead, where it goes back to the game and skips.
   */
  let { scene, paused = false }: { scene: ReadableAtom<Scene>; paused?: boolean } = $props()
  const host = getContext<Host>('host')
  const { t } = host

  function skip(): void {
    if (paused) host.send('resume')
    host.skipScene()
  }
</script>

{#if $scene.playing}
  <div class="cutscene absolute inset-0 pointer-events-none" class:over-pause={paused}>
    <button type="button" class="skip pointer-events-auto" onclick={skip}>{$t('skipScene')}</button>
    {#if !paused}
      <div class="lines" aria-live="polite">
        {#if $scene.caption}<p class="caption">{$t($scene.caption)}</p>{/if}
        {#if $scene.described}<p class="described">[{$t($scene.described)}]</p>{/if}
      </div>
    {/if}
  </div>
{:else if !paused && $scene.objective}
  <p class="objective absolute pointer-events-none" aria-live="polite">{$t($scene.objective)}</p>
{/if}

<style>
  /* Left of the game's pause button (48 px, at the top right), never over it. */
  .skip {
    position: absolute;
    right: calc(max(16px, env(safe-area-inset-right)) + 64px);
    top: max(16px, env(safe-area-inset-top));
    min-width: 7.5em;
    min-height: 64px;
    padding: 0.5em 1.4em;
    border-radius: 999px;
    border: 3px solid var(--words, #fff);
    background: var(--main, #1d6fd6);
    color: var(--on-main, #fff);
    font-size: 1.35em;
    font-weight: 700;
  }
  .over-pause .skip {
    z-index: 3;
  }
  .skip:focus-visible {
    outline: 4px solid var(--focus, #ffd23f);
    outline-offset: 3px;
  }
  .lines {
    position: absolute;
    left: 50%;
    bottom: max(24px, env(safe-area-inset-bottom));
    transform: translateX(-50%);
    width: min(90%, 40em);
    text-align: center;
  }
  .caption,
  .described,
  .objective {
    margin: 0.3em auto;
    padding: 0.35em 0.8em;
    border-radius: 0.5em;
    background: rgb(0 0 0 / 0.72);
    color: #fff;
    font-size: 1.3em;
    line-height: 1.35;
    width: fit-content;
  }
  .described {
    font-style: italic;
    font-size: 1.1em;
  }
  .objective {
    top: max(12px, env(safe-area-inset-top));
    left: 50%;
    transform: translateX(-50%);
    font-size: 1.15em;
  }
</style>
