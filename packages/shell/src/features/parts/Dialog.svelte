<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Look } from '../theme/default.ts'
  import type { Dialog } from './parts.ts'
  import * as ui from '../theme/classes.ts'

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

  // The main answer takes the focus as the dialog opens, so keys, a pad and a screen reader start there; a frame late,
  // so the key that opened it does not answer it too. Arrows pressed before that frame already put the focus inside it.
  function first(node: HTMLElement) {
    requestAnimationFrame(() => {
      if (!node.contains(document.activeElement)) node.querySelector<HTMLElement>('button.primary, button')?.focus()
    })
  }
</script>

<div
  class="screen dialog {ui.card} {ui.tall}"
  role="dialog"
  aria-modal="true"
  aria-labelledby="automata-dialog-title"
  use:shape={{ corner: look.corners.card }}
  use:enter={'card'}
  use:first
>
  <header class={ui.header}>
    <h1 id="automata-dialog-title" class="{ui.title} {ui.bigTitle}">{$t(dialog.title)}</h1>
  </header>
  {#if dialog.body}<p class="text {ui.question}">{$t(dialog.body)}</p>{/if}
  <div class="items {ui.list}">
    {#each dialog.buttons as button (button.id)}
      <button
        class={['item', ui.button({ main: button.main === true }).button, { primary: button.main === true }]}
        use:shape={{ corner: look.corners.button }}
        onclick={() => answer(button.id)}>{$t(button.label)}</button
      >
    {/each}
  </div>
</div>
