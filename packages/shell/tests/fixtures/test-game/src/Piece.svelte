<script lang="ts">
  import type { HudPieceProps } from '@automataframework/shell/kit'
  let { item }: HudPieceProps = $props()
</script>

<span>Compass {item['direction']}</span>

<style>
  span {
    color: white;
    background: #111;
    padding: 0.5em;
    border-radius: 0.5em;
  }
</style>
