<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/formats.ts'
  import * as ui from '../theme/classes.ts'

  let {
    item,
    value,
    onchange,
  }: { item: Extract<Item, { type: 'switch' }>; value: boolean; onchange(value: boolean): void } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  const lined = ui.button({ lineUp: true })
</script>

<button
  class="item switch {lined.button}"
  role="switch"
  aria-checked={value}
  use:shape={{ corner: host.look.corners.button }}
  onclick={() => onchange(!value)}
>
  <span class="lbl {lined.label}">{$t(item.label)}</span>
  <span class="sw {ui.switchSide}">
    <span>{$t(value ? 'on' : 'off')}</span>
    <span class="track {ui.track}"><span class="knob {ui.knob}"></span></span>
  </span>
</button>
