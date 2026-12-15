<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import type { Host } from '../host/host.ts'
  import * as ui from '../theme/classes.ts'

  const host = getContext<Host>('host')
  const { t, tapping } = host
  const lined = ui.button({ lineUp: true })
</script>

<button
  class="item switch {lined.button}"
  role="switch"
  aria-checked={$tapping}
  use:shape={{ corner: host.look.corners.button }}
  onclick={() => host.setTapping(!$tapping)}
>
  <span class="lbl {lined.label}">{$t('holdTap')}</span>
  <span class="sw {ui.switchSide}">
    <span>{$t($tapping ? 'on' : 'off')}</span>
    <span class="track {ui.track}"><span class="knob {ui.knob}"></span></span>
  </span>
</button>
