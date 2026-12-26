<script lang="ts">
  import * as ui from '../theme/classes.ts'

  let { dim }: { dim?: boolean | undefined } = $props()
</script>

<span class:opacity-40={dim} class="track {ui.track}"><span class="knob {ui.knob}"></span></span>
