import { compile } from 'svelte/compiler'
export const compileSvelte = {
  name: 'compile-svelte',
  transform(source: string, id: string) {
    if (!id.endsWith('.svelte')) return
    return compile(source, { filename: id, css: 'injected', generate: 'client' }).js.code
  },
}
