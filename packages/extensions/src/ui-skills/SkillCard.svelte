<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import type { SkillStatus, SkillsFile } from '../progression/skills.ts'
  let {
    chosen,
    file,
    points,
    short,
    unlock = $bindable(),
    act,
  }: {
    chosen: SkillsFile['nodes'][number] & { status: SkillStatus }
    file: SkillsFile
    points: number
    short: boolean
    unlock: HTMLButtonElement | undefined
    act: () => void
  } = $props()
  const { assetUrl, t } = getHost()
  const paid = $derived(chosen.status === 'unlocked')
  const enough = $derived(paid || chosen.cost <= points)
  const available = $derived(chosen.status === 'open' && enough)
</script>

<article class:short>
  <div>
    <strong
      ><img style:display={short ? 'none' : 'inline-block'} width="24" src={assetUrl(chosen.icon)} alt="" />
      {$t(chosen.name)}</strong
    >
    <p>
      ★ {short ? chosen.cost : $t('skillCost', { count: chosen.cost, name: $t('skillPoints') })}
      {enough ? '✓' : '✕'}
    </p>
    {#if chosen.needs?.length}
      <p>
        {chosen.status === 'locked' ? '✕' : '✓'}
        {$t('skillNeeds', {
          name: chosen.needs.map((id) => $t(file.nodes.find((node) => node.id === id)!.name)).join(', '),
        })}
      </p>
    {/if}
    {#if chosen.says}<p>{$t(chosen.says)}</p>{/if}
  </div>
  <button bind:this={unlock} aria-disabled={!available} onclick={available ? act : undefined}>
    {paid ? $t('skillUnlocked') : chosen.status === 'locked' ? $t('skillLocked') : $t('skillUnlock')}
    {#if chosen.status === 'open' && !enough}<small>{$t('notEnough', { name: $t('skillPoints') })}</small>{/if}
  </button>
</article>

<style>
  article {
    display: flex;
    gap: 8px;
    flex: 1 1 36%;
    min-width: 0;
    align-self: start;
    max-height: 100%;
    flex-direction: column;
    border: 2px solid var(--line);
    padding: 8px;
    border-radius: 10px;
    line-height: 1.2;
  }
  div {
    overflow: auto;
  }
  button {
    min-height: 44px;
    min-width: 44px;
    border-radius: 8px;
    font-weight: bold;
    text-align: center;
    background: var(--primary);
    color: var(--primary-words);
    padding: 4px 8px;
  }
  button[aria-disabled='true'] {
    border: 2px dashed;
    background: var(--page);
    color: var(--words);
  }
  button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 3px;
  }
  p {
    margin: 0;
  }
  .short {
    flex: 1;
    flex-direction: row;
    align-items: center;
    align-self: stretch;
  }
  .short button {
    max-width: 54%;
    min-width: min-content;
    max-height: 100%;
    overflow: auto;
  }
  .short div {
    flex: 1;
    max-height: 100%;
  }
  .short p:first-of-type {
    display: inline;
  }
  @container (width<580px) {
    article {
      flex: 0 1 auto;
      width: 100%;
      max-height: 50%;
    }
  }
</style>
