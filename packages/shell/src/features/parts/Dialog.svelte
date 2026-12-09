<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Look } from '../theme/default.ts'
  import type { Dialog, Words } from './parts.ts'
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
  const count = $derived(dialog.count)
  const say = (words: Words): string => {
    const translate = $t
    return typeof words === 'function' ? words() : translate(words)
  }

  // The main answer takes the focus as the dialog opens, a frame late, so the key that opened it does not answer it too;
  // arrows pressed before then put it inside already. The words read aloud are set once: read, they are not set again.
  function first(node: HTMLElement) {
    if (dialog.spoken) node.dataset.spoken = say(dialog.spoken)
    requestAnimationFrame(() => {
      if (!node.contains(document.activeElement)) node.querySelector<HTMLElement>('button.primary, button')?.focus()
    })
  }

  // If the answers still do not all fit, the list's last 2.2em fades while more is hidden below, as a screen's list does.
  let more = $state(false)
  function fade(node: HTMLElement) {
    const check = (): void => void (more = node.scrollHeight - node.clientHeight - node.scrollTop > 6)
    node.addEventListener('scroll', check)
    const watcher = new ResizeObserver(check)
    watcher.observe(node)
    check()
    return {
      destroy(): void {
        node.removeEventListener('scroll', check)
        watcher.disconnect()
      },
    }
  }
  // In a short box (a phone held sideways, a game in a small frame) the card comes in, the title and count are smaller
  // on one line, and the answers sit side by side, under each other when the box is too narrow for two.
  const shortTitle = '[@container(max-height:24em)]:text-[length:min(1.3em,7cqw)]'
  const titleRow =
    'flex flex-col items-center gap-8 [@container(max-height:24em)]:flex-row [@container(max-height:24em)]:items-baseline [@container(max-height:24em)]:justify-center [@container(max-height:24em)]:gap-x-6'
  const countLook = `count m-0 flex-none text-center font-title font-bold leading-none ${ui.bigTitle} ${shortTitle}`
</script>

<div
  class="screen dialog {ui.card} {ui.tall} [@container(max-height:24em)]:gap-3 [@container(max-height:24em)]:pt-6 [@container(max-height:24em)]:pb-6"
  role="dialog"
  aria-modal="true"
  aria-labelledby="automata-dialog-title"
  use:shape={{ corner: look.corners.card }}
  use:enter={'card'}
  use:first
>
  <header class="{ui.header} {titleRow}">
    <h1 id="automata-dialog-title" class="{ui.title} {ui.bigTitle} {shortTitle} in-[.readable]:leading-[1.3]">
      {say(dialog.title)}
    </h1>
    {#if $count != null}<p class={countLook} aria-hidden="true">{$count}</p>{/if}
  </header>
  {#if dialog.body}<p class="text {ui.question}">{say(dialog.body)}</p>{/if}
  <div
    class={[
      'items',
      ui.list,
      '[@container(max-height:24em)]:flex-row [@container(max-height:24em)]:flex-wrap',
      more && ui.fades,
    ]}
    use:fade
  >
    {#each dialog.buttons as button (button.id)}
      <button
        class={[
          'item',
          ui.button({ main: button.main === true }).button,
          '[@container(max-height:24em)]:flex-[1_1_9em]',
          { primary: button.main === true },
        ]}
        use:shape={{ corner: look.corners.button }}
        onclick={() => answer(button.id)}>{say(button.label)}</button
      >
    {/each}
  </div>
</div>
