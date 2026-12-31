<script lang="ts">
  import { getContext, onMount, type ComponentProps } from 'svelte'
  import type { Feedback } from '@automataframework/core'
  import ExtensionOverlays from '../extension-overlays/ExtensionOverlays.svelte'
  import GoalMarks from '../../hud/GoalMarks.svelte'
  import HitMarks from '../../hud-bar/hit-marks/HitMarks.svelte'
  import SoundMarks from '../../sound-marks/SoundMarks.svelte'
  import Feel from '../../feedback/feel/Feel.svelte'
  import StoryOverlays from '../../dialogue/story-overlays/StoryOverlays.svelte'
  import FrameCounter from '../../hud-bar/FrameCounter.svelte'
  import type { Host, View } from '../../host/host.ts'
  import LevelFade from '../../feedback/level-fade/LevelFade.svelte'
  import ResumeCount from '../../credits/resume-count/ResumeCount.svelte'

  let {
    stats,
    view,
    under,
    sign = $bindable(),
  }: ComponentProps<typeof FrameCounter> & {
    view: View
    under: boolean
    sign: Extract<Feedback, { type: 'sign' }> | undefined
  } = $props()
  const host = getContext<Host>('host')
  const { settings, events, drawnTick, counting } = host
  const { open } = host.game
  const { saving, shown } = host.film
  let fade = $state<Extract<Feedback, { type: 'fade' }>>()
  const visible = $derived(view.kind === 'play' || view.kind === 'replay' || (view.kind === 'screen' && view.paused))
  function clear() {
    fade = undefined
    sign = undefined
  }
  function receive(lines: Feedback[]) {
    if (!visible) return
    for (const line of lines) {
      if (line.type === 'fade') fade = line
      if (line.type === 'sign') sign = line
    }
  }
  onMount(() => {
    const release = shown?.holds(() => [...(fade ? [fade] : []), ...(sign ? [sign] : [])])
    const reset = saving.listen((value, previous) => {
      if (!!value !== !!previous) clear()
    })
    const stopRound = host.round.listen(clear)
    for (const name of ['win', 'lose'] as const) events.on(name, clear)
    events.on('feedback', receive)
    const stop = drawnTick.listen((tick) => {
      if (fade && (tick < fade.at || tick >= fade.at + fade.out + fade.hold + fade.in)) fade = undefined
      if (sign && (tick < sign.at || tick >= sign.at + sign.ticks)) sign = undefined
    })
    return () => {
      release?.()
      reset()
      stop()
      stopRound()
      for (const name of ['win', 'lose'] as const) events.off(name, clear)
      events.off('feedback', receive)
    }
  })
</script>

{#key !!$saving}<Feel
    {shown}
    overMenu={!!$open}
    events={host.events}
    picture={host.picture}
    settings={$settings}
    hints={host.hints}
    playing={view.kind === 'play' || view.kind === 'replay'}
  />{/key}
{#if visible && fade}<LevelFade {fade} tick={$drawnTick} motion={$settings.motion} />{/if}
{#if $settings.frameCounter}<FrameCounter {stats} />{/if}
<ExtensionOverlays playing={view.kind === 'play' && !under} replay={view.kind === 'replay'} />
{#if view.kind === 'play' || view.kind === 'replay'}
  {#if !$open}<GoalMarks />{/if}{#if !$open && $settings.hitFlash}<HitMarks
    />{/if}{#if !$open && $settings.soundMarks}<SoundMarks />{/if}{/if}
<StoryOverlays {view} {under} />
<ResumeCount count={view.kind === 'play' ? $counting : null} />
