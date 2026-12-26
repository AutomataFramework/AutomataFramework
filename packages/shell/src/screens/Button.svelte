<script lang="ts">
  import { getContext } from 'svelte'
  import { languageName } from '../words/words.ts'
  import { shape } from '../theme/shape.ts'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/screen-schemas.ts'
  import * as ui from '../theme/classes.ts'

  let { item, main }: { item: Extract<Item, { type: 'button' }>; main: boolean } = $props()
  const host = getContext<Host>('host')
  const { t, settings } = host
  const fullscreenOn = host.fullscreen.on
  const look = $derived(ui.button({ main, lineUp: item.shows !== undefined, opens: item.opens === true }))
</script>

<button
  class={['item', look.button, { primary: main, nav: item.opens === true, switch: item.shows === 'fullscreen' }]}
  aria-pressed={item.shows === 'fullscreen' ? $fullscreenOn : undefined}
  use:shape={{ corner: host.look.corners.button, skin: item.skin ?? (main ? 'primary' : undefined) }}
  onclick={() => host.send(item.does)}
>
  <span class="lbl {look.label}">{$t(item.label)}</span>
  {#if item.shows === 'language'}<span class="val {ui.value}">{languageName($settings.language)}</span>{/if}
  {#if item.shows === 'fullscreen'}<span class="val {ui.value}">{$t($fullscreenOn ? 'on' : 'off')}</span>{/if}
  {#if item.opens}<span class="chev {ui.chevron}" aria-hidden="true">›</span>{/if}
</button>
