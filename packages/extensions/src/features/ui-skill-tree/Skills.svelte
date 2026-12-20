<script lang="ts">
  import { dock } from '../ui-whole-rows/dock.ts'
  import { getHost, type TabProps } from '@automataframework/shell/kit'
  import { itemCountOf } from '@automataframework/core'
  import { skillStatus, type SkillsFile } from '../skills/skills.ts'
  let { tab, screen, short = false, bar }: TabProps = $props()
  const { game, t, assetUrl, drawnTick } = getHost()
  const file = $derived(game.file('skills', String(tab['skills'])) as SkillsFile)
  let unlock = $state<HTMLButtonElement>()
  let revision = $state(0),
    selected = $state<string>()
  const data = $derived.by(() => {
    void revision
    void $drawnTick
    const memory = game.memory(screen.player)
    return {
      points: itemCountOf(memory, file.points),
      nodes: file.nodes.map((node) => Object.assign({}, node, { status: skillStatus(file, memory, node.id) })),
    }
  })
  const chosen = $derived(data.nodes.find((node) => node.id === selected) ?? data.nodes[0])
  const space = $derived(short ? 62 : 156)
  const x = (column: number) => (short ? 34 : 78) + column * space
  const y = (row: number) => 34 + row * space
</script>

<div data-pack class:short>
  {#if short && bar}<strong use:dock={bar} aria-live="polite">★ {data.points}</strong>
  {:else}<strong aria-live="polite">★ {$t('skillPoints')} {data.points}</strong>{/if}
  <main>
    <section>
      <div
        style:width={Math.max(0, ...file.nodes.map((node) => x(node.at.column))) + space / 2 + 'px'}
        style:height={Math.max(0, ...file.nodes.map((node) => y(node.at.row))) + (short ? 34 : 80) + 'px'}
      >
        <svg width="100%" height="100%" aria-hidden="true">
          {#each data.nodes as node (node.id)}
            {#each node.needs ?? [] as id (id)}
              {@const start = data.nodes.find((other) => other.id === id)!.at}
              <path
                d={`M${x(start.column)} ${y(start.row)} H${(x(start.column) + x(node.at.column)) / 2} V${y(node.at.row)} H${x(node.at.column)}`}
                stroke="currentColor"
                stroke-width="2"
                fill="none"
              />
            {/each}
          {/each}
        </svg>
        {#each data.nodes as node (node.id)}
          {@const state = $t(
            node.status === 'locked' ? 'skillLocked' : node.status === 'open' ? 'skillReady' : 'skillUnlocked',
          )}
          <button
            style:left={x(node.at.column) - 22 + 'px'}
            style:top={y(node.at.row) - 22 + 'px'}
            aria-pressed={chosen === node}
            aria-label={$t(node.name) + ' ' + state + ' ★ ' + node.cost}
            class:locked={node.status === 'locked'}
            class:unlocked={node.status === 'unlocked'}
            onfocus={() => (selected = node.id)}
            onclick={(event) => {
              selected = node.id
              if (!event.detail) unlock?.focus()
            }}
          >
            <img src={assetUrl(node.icon)} alt="" width="18" />
            <b>{node.status === 'locked' ? '⊘' : node.status === 'unlocked' ? '✓' : '★ ' + node.cost}</b>
            {#if !short}<small>{$t(node.name)}</small>{/if}
          </button>
        {/each}
      </div>
    </section>
    {#if chosen}
      {@const available = chosen.status === 'open' && chosen.cost <= data.points}
      <article>
        <div>
          <strong>{$t(chosen.name)} ★ {chosen.cost} {available ? '✓' : chosen.status === 'unlocked' ? '' : '✕'}</strong>
          {#if chosen.needs?.length && (!short || chosen.status === 'locked')}
            <p>
              {$t('skillNeeds', {
                name: chosen.needs.map((id) => $t(file.nodes.find((node) => node.id === id)!.name)).join(', '),
              })}
            </p>
          {/if}
          {#if chosen.says}<p>{$t(chosen.says)}</p>{/if}
        </div>
        <button
          bind:this={unlock}
          aria-disabled={!available}
          onclick={() => {
            if (!available || !chosen) return
            game.command('skills.unlock', { id: chosen.id }, screen.player)
            revision++
          }}
        >
          {chosen.status === 'unlocked'
            ? $t('skillUnlocked')
            : chosen.status === 'locked'
              ? $t('skillLocked')
              : $t('skillUnlock')}
          {#if chosen.status === 'open' && !available}<small>{$t('notEnough', { name: $t('skillPoints') })}</small>{/if}
        </button>
      </article>
    {/if}
  </main>
</div>

<style>
  [data-pack],
  main,
  article {
    display: flex;
    gap: 8px;
  }
  [data-pack] {
    height: 100%;
    flex-direction: column;
    padding: 6px 12px 10px;
    container-type: inline-size;
  }
  main {
    flex: 1;
    min-height: 0;
  }
  section {
    min-height: 0;
    min-width: 0;
    flex: 1;
    overflow: auto;
    max-width: round(down, calc(64% - 8px), 156px);
    scroll-padding: 12px 56px;
    scroll-snap-type: both mandatory;
  }
  .short section {
    max-width: none;
    scroll-padding: 12px;
  }

  section div {
    position: relative;
  }
  button {
    min-height: 44px;
    min-width: 44px;
    border-radius: 8px;
    background: var(--page);
    color: var(--words);
    font-weight: bold;
  }
  section button {
    position: absolute;
    width: 44px;
    height: 44px;
    border: 2px solid;
    scroll-snap-align: start;
  }
  button:focus-visible,
  [aria-pressed='true'] {
    outline: 3px solid var(--focus);
    outline-offset: 3px;
  }
  .locked,
  [aria-disabled='true'] {
    border: 2px dashed;
  }
  .unlocked,
  article button[aria-disabled='false'],
  b {
    background: var(--primary);
    color: var(--primary-words);
  }
  img {
    position: absolute;
    left: 3px;
    bottom: 2px;
  }
  b {
    position: absolute;
    right: 2px;
    top: 2px;
    border-radius: 10px;
    font-size: 12px;
    line-height: 16px;
    padding: 0 3px;
    white-space: nowrap;
  }
  small {
    display: block;
    font-size: 0.82em;
  }
  section small {
    position: absolute;
    text-align: center;
    top: 48px;
    left: 50%;
    transform: translateX(-50%);
    width: 152px;
    overflow-wrap: normal;
    color: var(--words);
    background: var(--page);
  }
  article {
    flex: 1 0 36%;
    align-self: start;
    max-height: 100%;
    flex-direction: column;
    border: 2px solid var(--line);
    padding: 8px;
    border-radius: 10px;
    line-height: 1.2;
  }
  article div {
    overflow: auto;
  }
  article button {
    padding: 4px 8px;
  }
  .short {
    padding: 0 8px 4px;
  }
  .short article {
    flex: 0 0 max(48%, min(69%, 20em));
    flex-direction: row;
    align-items: center;
    align-self: stretch;
  }
  .short article button {
    max-width: 49%;
    max-height: 100%;
    overflow: auto;
  }
  .short article div {
    flex: 1;
    max-height: 100%;
  }
  @container (width<580px) {
    section {
      max-width: round(down, 100%, 156px);
    }
    main {
      flex-direction: column;
    }
    article {
      flex: 0 1 auto;
      width: 100%;
      max-height: 50%;
    }
  }
</style>
