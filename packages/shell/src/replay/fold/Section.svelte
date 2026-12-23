<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import { shape } from '../../theme/shape.ts'
  import type { Host } from '../../host/host.ts'
  import type { Item } from '../../formats/screen-schemas.ts'
  import * as ui from '../../theme/classes.ts'

  let {
    item,
    open,
    onpress,
    rows,
  }: { item: Extract<Item, { type: 'section' }>; open: boolean; onpress(): void; rows: Snippet } = $props()
  const host = getContext<Host>('host')
  const { t, usingPad } = host
  const heading = ui.button({ lineUp: true })
</script>

<!-- A drop-down: its heading, then its rows only while it is open (closed, they are not on the page). Heading and rows
     sit straight in the screen's list, so they line up and space out as every other row does. -->
<button
  class="item section {heading.button}"
  data-fold={open ? 'open' : 'closed'}
  data-section={item.id}
  aria-expanded={open}
  use:shape={{ corner: host.look.corners.button }}
  onclick={onpress}
>
  <span class="lbl {heading.label}">{$t($usingPad && item.padLabel ? item.padLabel : item.label)}</span>
  <svg
    class={['icon size-[0.9em] shrink-0', open && 'rotate-180']}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg
  >
</button>
{#if open}{@render rows()}{/if}
