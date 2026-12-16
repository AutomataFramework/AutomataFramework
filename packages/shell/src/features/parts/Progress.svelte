<script lang="ts">
  import { clamp } from '@automataframework/core'
  import { fill } from '../theme/moves.ts'
  import * as ui from '../theme/classes.ts'

  /** A bar that fills from left to right: `value` from 0 to 1, read out as a percent. */
  let { value, label }: { value: number; label: string } = $props()
  const percent = $derived(Math.round(clamp(value) * 100))
</script>

<div
  class="progress {ui.bar}"
  role="progressbar"
  aria-label={label}
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow={percent}
>
  <div class="fill {ui.filled}" use:fill={percent}></div>
</div>
