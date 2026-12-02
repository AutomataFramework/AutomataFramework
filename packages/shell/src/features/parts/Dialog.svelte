<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Look } from '../theme/default.ts'
  import type { Dialog } from './parts.ts'

  /** A question in a card the player must answer: its title, its line, and a button for each answer. */
  let {
    dialog,
    t,
    look,
    answer,
  }: {
    dialog: Dialog
    t: ReadableAtom<(name: string) => string>
    look: Look
    answer(id: string): void
  } = $props()

  // The main answer takes the focus as the dialog opens, so keys, a pad and a screen reader start there.
  function first(node: HTMLElement) {
    requestAnimationFrame(() => node.querySelector<HTMLElement>('button.primary, button')?.focus())
  }
</script>

<div
  class="screen dialog"
  role="dialog"
  aria-modal="true"
  aria-labelledby="automata-dialog-title"
  use:shape={{ corner: look.corners.card }}
  use:enter={'card'}
  use:first
>
  <header><h1 id="automata-dialog-title">{$t(dialog.title)}</h1></header>
  {#if dialog.body}<p class="text">{$t(dialog.body)}</p>{/if}
  <div class="items">
    {#each dialog.buttons as button (button.id)}
      <button
        class="item"
        class:primary={button.main === true}
        use:shape={{ corner: look.corners.button }}
        onclick={() => answer(button.id)}>{$t(button.label)}</button
      >
    {/each}
  </div>
</div>
