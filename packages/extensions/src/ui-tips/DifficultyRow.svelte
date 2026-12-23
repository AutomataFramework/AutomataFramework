<script lang="ts">
  import { classes, getHost, RowNote } from '@automataframework/shell/kit'
  const { game, online, t } = getHost()
  const { level, file, pick } = game.difficulty!
  const locked = !!online?.play.state
</script>

<div class="item difficulty" role="radiogroup" aria-label={$t('difficulty')}>
  <strong>{$t('difficulty')}</strong>
  {#each file.levels as choice (choice.id)}
    <button
      class={classes.insetFocus}
      role="radio"
      aria-label={[$t(choice.name), choice.says ? $t(choice.says) : ''].join(' ').trim()}
      aria-checked={$level === choice.id}
      aria-disabled={locked}
      aria-describedby={locked ? 'difficulty-online' : undefined}
      onclick={() => {
        if (!locked) pick(choice.id)
      }}
    >
      <span aria-hidden="true" class="mark"></span>
      <span
        ><strong>{$t(choice.name)}</strong>{#if choice.says}<small>{$t(choice.says)}</small>{/if}</span
      >
    </button>
  {/each}
  {#if locked}<RowNote id="difficulty-online" words={$t('difficultyOnline')} />{/if}
</div>

<style>
  .item.difficulty {
    display: grid;
    flex: none;
    text-align: left;
    gap: 0.35em;
    padding: 0.45em;
    line-height: 1.15;
    background: var(--button);
    color: var(--button-words);
    border-radius: 0.8em;
  }
  button {
    display: flex;
    align-items: center;
    gap: 0.45em;
    padding: 0.2em 0.35em;
    min-height: 44px;
    border: 2px solid transparent;
    border-radius: 0.55em;
  }
  button[aria-checked='true'][aria-disabled='false'] {
    background: var(--primary);
    color: var(--primary-words);
  }
  button[aria-disabled='true'] {
    opacity: 0.78;
    border: 2px dashed currentColor;
  }
  .mark {
    flex: 0 0 20px;
    height: 20px;
    border: 2px solid currentColor;
    border-radius: 50%;
  }
  [aria-checked='true'] .mark {
    background: radial-gradient(circle, currentColor 5px, transparent 6px);
  }
  small {
    display: block;
    font-size: 0.85em;
  }
</style>
