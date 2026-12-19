<script lang="ts">
  import { getContext, onMount, type ComponentProps } from 'svelte'
  import type { Feedback } from '@automataframework/core'
  import Captions from '../access/Captions.svelte'
  import FrameCounter from '../frame-counter/FrameCounter.svelte'
  import type { Host, View } from '../host/host.ts'
  import LevelFade from '../level-fade/LevelFade.svelte'
  import Signpost from '../signpost/Signpost.svelte'
  import ResumeCount from '../resume-count/ResumeCount.svelte'

  let { stats, kind }: ComponentProps<typeof FrameCounter> & { kind: View['kind'] } = $props()
  const host = getContext<Host>('host')
  const { settings, t, events, drawnTick, counting } = host
  let fade = $state<Extract<Feedback, { type: 'fade' }>>()
  let sign = $state<Extract<Feedback, { type: 'sign' }>>()
  function receive(lines: Feedback[]) {
    for (const line of lines) {
      if (line.type === 'fade') fade = line
      if (line.type === 'sign') sign = line
    }
  }
  onMount(() => {
    events.on('feedback', receive)
    // Discard a finished line or a line left behind by a rewind, even while the menu hides it.
    const stop = drawnTick.listen((tick) => {
      if (fade && (tick < fade.at || tick >= fade.at + fade.out + fade.hold + fade.in)) fade = undefined
      if (sign && (tick < sign.at || tick >= sign.at + sign.ticks)) sign = undefined
    })
    return () => {
      stop()
      events.off('feedback', receive)
    }
  })
</script>

{#if fade}<LevelFade {fade} tick={$drawnTick} motion={$settings.motion} />{/if}
<Signpost box={host.signBox} corner={host.look.corners.card} label={$t('sign')} words={sign ? $t(sign.words) : ''} />
{#if $settings.frameCounter}<FrameCounter {stats} />{/if}
<Captions captions={host.access.captions} />
<ResumeCount count={kind === 'play' ? $counting : null} />
