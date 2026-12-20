<script lang="ts">
  import SkillCard from '../ui-skill-card/SkillCard.svelte'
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
  type Cell = SkillsFile['nodes'][number]['at']
  function link(from: Cell, to: Cell) {
    const left = x(from.column),
      right = x(to.column),
      top = y(from.row),
      bottom = y(to.row)
    if (left === right) return `M${left} ${top}H${left - (short ? 30 : 77)}V${bottom}H${right}`
    const gutter = (Math.sign(right - left) * space) / 2
    const start = `M${left} ${top}H${left + gutter}`
    if (Math.abs(to.column - from.column) <= 1) return `${start}V${bottom}H${right}`
    return `${start}V${top - (short ? 31 : 32)}H${right - gutter}V${bottom}H${right}`
  }
  let offsetX = $state(0),
    offsetY = $state(0),
    width = $state(0),
    height = $state(0)
  const across = $derived(Math.max(0, ...data.nodes.map((node) => x(node.at.column))) + x(0))
  const down = $derived(Math.max(0, ...data.nodes.map((node) => y(node.at.row))) + (short ? 34 : 96))
</script>

<div data-pack class:short>
  {#if short && bar}<strong use:dock={bar} aria-live="polite">★ {data.points}</strong>
  {:else}<strong aria-live="polite">★ {$t('skillPoints')} {data.points}</strong>{/if}
  <main>
    <section
      bind:clientWidth={width}
      bind:clientHeight={height}
      onscroll={({ currentTarget }) => {
        offsetX = currentTarget.scrollLeft
        offsetY = currentTarget.scrollTop
      }}
      style:background-size={`${width < across ? (width * width) / across : 0}px 3px,3px ${height < down ? (height * height) / down : 0}px`}
      style:background-position={`${(offsetX * width) / across}px bottom,right ${(offsetY * height) / down}px`}
    >
      <div style:width={across + 'px'} style:height={down + 'px'}>
        <svg width="100%" height="100%" aria-hidden="true">
          {#each data.nodes as node (node.id)}
            {#each node.needs ?? [] as id (id)}
              {@const start = data.nodes.find((other) => other.id === id)!.at}
              <path
                d={link(start, node.at)}
                stroke-dasharray={node.status === 'locked' ? '5 4' : undefined}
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
            <b
              >{#if node.status === 'locked'}<svg
                  width="14"
                  height="16"
                  viewBox="0 0 14 16"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"><path d="M3 7H11V13H3ZM5 7V5A2 2 0 0 1 9 5V7" /></svg
                >{:else}{node.status === 'unlocked' ? '✓' : '★ ' + node.cost}{/if}</b
            >
            {#if !short}<small>{$t(node.name)}</small>{/if}
          </button>
        {/each}
      </div>
    </section>
    {#if chosen}
      <SkillCard
        {chosen}
        {file}
        {short}
        points={data.points}
        bind:unlock
        act={() => {
          if (chosen) {
            game.command('skills.unlock', { id: chosen.id }, screen.player)
            revision++
          }
        }}
      />
    {/if}
  </main>
</div>

<style>
  [data-pack],
  main {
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
    flex: 0 0 round(down, calc(64% - 8px), 156px);
    overflow: auto;
    scrollbar-width: none;
    background-image: linear-gradient(currentColor, currentColor), linear-gradient(currentColor, currentColor);
    background-repeat: no-repeat;
    scroll-padding: 12px 56px;
    scroll-snap-type: both mandatory;
  }
  .short section {
    flex: 0 0 calc(6px + round(down, calc(100% - min(20em, 76%) - 14px), 62px));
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
  .locked {
    border: 2px dashed;
  }
  .unlocked,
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
  .short {
    padding: 0 8px 4px;
  }
  @container (width<580px) {
    section {
      flex: 1;
      max-width: round(down, 100%, 156px);
    }
    main {
      flex-direction: column;
    }
  }
</style>
