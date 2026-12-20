<script lang="ts">
  import type { TabProps, ScreenProps } from '@automataframework/shell/kit'
  let props: TabProps | ScreenProps = $props()
</script>

<p>{'tab' in props ? 'Routes ' + String(props.tab['id']) : 'Atlas ' + props.screen.id}</p>

<style>
  p {
    position: absolute;
    top: 35%;
    left: 35%;
    background: black;
    color: white;
  }
</style>
