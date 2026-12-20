import { mount } from 'svelte'
import { cssVars } from '../theme/css.ts'
import { softLook } from '../theme/default.ts'
import type { createLoading } from './loading.ts'
import Loading from './Loading.svelte'

/** The loading screen, in the shell's own look, over `into`: the first one, and one for an episode's files. */
export const showLoading = (into: HTMLElement, wait: ReturnType<typeof createLoading>) =>
  mount(Loading, {
    target: into,
    props: {
      ...wait,
      vars: Object.entries(cssVars(softLook))
        .map(([name, value]) => `${name}:${value}`)
        .join(';'),
    },
  })
