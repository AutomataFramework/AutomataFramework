<script lang="ts">
  let { share, player }: { share: number; player: number | undefined } = $props()
</script>

<span class="bar">
  <i
    style:width="{share * 100}%"
    style:background={player === undefined ? undefined : `var(--player-${player + 1}, var(--primary))`}
  ></i>
</span>
