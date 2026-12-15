<script lang="ts">
  import type { Problem } from '@automataframework/core'
  import { liveWord } from './words.ts'

  /**
   * "A file has a mistake" (board 2), over a game being made: at the bottom of the game's box, so the game, its HUD and
   * its pause button stay in view and keep playing. It takes no focus; its cross is reached with Tab. Its words follow
   * the page's language, which the shell sets.
   */
  let { problem, close }: { problem: Problem; close: () => void } = $props()
  let language = $state(document.documentElement.lang || 'en')
  $effect(() => {
    const watch = new MutationObserver(() => (language = document.documentElement.lang || 'en'))
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
    return () => watch.disconnect()
  })
</script>

<div class="room">
  <div class="card" role="alert" lang={language}>
    <div class="words">
      <h3>{liveWord(language, 'fileHasMistake')}</h3>
      <div class="where">{liveWord(language, 'fileAndLine', { file: problem.file, line: problem.line })}</div>
      <div>{problem.message} {problem.fix}</div>
      <div class="keep">{liveWord(language, 'keepsLastGoodFile')}</div>
    </div>
    <button type="button" class="close" aria-label={liveWord(language, 'close')} onclick={close}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
    </button>
  </div>
</div>

<style>
  /* The whole box is the card's room, so a short box (the 212 px one) can make its words smaller. */
  .room {
    position: absolute;
    inset: 0;
    z-index: 40;
    pointer-events: none;
    container-type: size;
  }
  .card {
    position: absolute;
    left: 50%;
    bottom: 8px;
    transform: translateX(-50%);
    box-sizing: border-box;
    width: min(100% - 16px, 31em);
    display: flex;
    gap: 8px;
    align-items: flex-start;
    padding: 12px 8px 12px 16px;
    border-radius: 14px;
    background: #f4f6f8;
    color: #131a22;
    box-shadow: 0 14px 34px rgba(0, 0, 0, 0.5);
    font:
      15px/1.35 'Noto Sans',
      system-ui,
      sans-serif;
    overflow-wrap: normal;
    pointer-events: auto;
  }
  .words {
    flex: 1;
    min-width: 0;
  }
  h3 {
    margin: 0 0 2px;
    font:
      800 17px/1.25 'Noto Sans',
      system-ui,
      sans-serif;
  }
  .where {
    font-weight: 600;
  }
  .keep {
    color: #4c5866;
  }
  .close {
    flex: none;
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: 10px;
    background: #e2e7ec;
    cursor: pointer;
  }
  .close:focus-visible {
    outline: 3px solid #2f5bff;
    outline-offset: 2px;
  }
  svg {
    width: 18px;
    height: 18px;
    stroke: #131a22;
    stroke-width: 3;
    stroke-linecap: round;
    fill: none;
  }
  /* A short box: smaller words and less room around them, so the card stays clear of the HUD and the pause button. */
  @container (max-height: 300px) {
    .card {
      bottom: 6px;
      padding: 8px 6px 8px 12px;
      font-size: 13px;
      line-height: 1.3;
    }
    h3 {
      font-size: 14px;
    }
  }
</style>
