<script lang="ts">
  import { getContext } from 'svelte'
  import type { Feedback } from '@automataframework/core'
  import type { Host } from '../../host/host.ts'
  import { captionPosition, playerBox, remaining } from '../lanes.ts'

  let { sign, dismiss }: { sign: Extract<Feedback, { type: 'sign' }> | undefined; dismiss: () => void } = $props()
  const host = getContext<Host>('host')
  const { signBox, t, drawnTick, parts } = host

  function measure(button: HTMLElement) {
    const lane = button.parentElement!
    const stage = lane.parentElement!
    const layer = stage.closest('.layer')!
    const text = button.querySelector<HTMLElement>('.caption-text')!
    const range = document.createRange()
    function position() {
      const player = playerBox(host)
      const controls = Array.from(
        layer.querySelectorAll('.pad,.hud .chip,.hud button,[data-part=stats],[data-part=objective],[data-part=toast]'),
        (control) => control.getBoundingClientRect(),
      ).filter((box) => box.width && box.height)
      button.style.translate = ''
      const rect = button.getBoundingClientRect()
      const spot = captionPosition(lane.getBoundingClientRect(), rect, controls, player, stage.getBoundingClientRect())
      button.style.translate = spot ? spot.x + 'px ' + spot.y + 'px' : ''
      button.style.visibility = spot ? '' : 'hidden'
    }
    function fit() {
      text.style.inlineSize = ''
      button.removeAttribute('data-compact')
      if (text.scrollHeight > text.clientHeight) button.setAttribute('data-compact', '')
      range.selectNodeContents(text)
      const lines = [...range.getClientRects()]
      if (lines.length === 2) {
        const width = Math.ceil(Math.max(...lines.map((line) => line.width))) + 1
        const room = lane.clientWidth - (button.offsetWidth - text.offsetWidth)
        text.style.inlineSize = Math.min(room, width + ((room - width) % 2)) + 'px'
      }
      position()
    }
    signBox.set(button)
    const resize = new ResizeObserver(fit)
    resize.observe(lane)
    const moved = new MutationObserver(position)
    moved.observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] })
    const style = { attributes: true, attributeFilter: ['style'] }
    moved.observe(lane, style)
    let mounted: MutationObserver | undefined
    if (host.touchStick === 'floating') {
      const watchStick = () => {
        const stick = layer.querySelector('.touch .stick')
        if (stick) moved.observe(stick, style)
      }
      watchStick()
      mounted = new MutationObserver((changes) => {
        if (changes.some(({ target }) => target === layer || (target instanceof Element && target.matches('.touch'))))
          watchStick()
      })
      mounted.observe(layer, { childList: true, subtree: true })
    }
    const stop = parts.playerPosition.listen(position)
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      stop()
      resize.disconnect()
      moved.disconnect()
      mounted?.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
      signBox.set(null)
    }
  }
</script>

<div role="status" aria-atomic="true" class="caption-lane">
  {#if sign}
    {@const words = $t(sign.words)}
    {#key words}
      <button
        type="button"
        class="signpost"
        data-part="caption"
        aria-label={$t('close') + ' ' + $t('sign') + ': ' + words}
        onclick={dismiss}
        {@attach measure}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <title>{$t('sign')}</title>
          <rect x="11" y="9" width="2.4" height="13" rx="1" />
          <path d="M3.5 3.5h14l3 3-3 3h-14z" />
        </svg>
        <span class="caption-text">{words}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M5.04 7.68 7.2 5.52 12 10.32 16.8 5.52 18.96 7.68 14.16 12.48 18.96 17.28 16.8 19.44 12 14.64 7.2 19.44 5.04 17.28 9.84 12.48Z"
          />
        </svg>
        <i aria-hidden="true"><b style:--remaining={remaining(sign, $drawnTick)}></b></i>
      </button>
    {/key}
  {/if}
</div>
