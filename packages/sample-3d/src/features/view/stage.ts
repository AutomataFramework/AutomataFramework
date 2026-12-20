import { openStage3D } from '@automataframework/3d'
import type { OpenStage } from '@automataframework/core'

export function openYard(options: Parameters<OpenStage>[0]) {
  const open = openStage3D()
  if (new URLSearchParams(location.search).get('surface') !== 'mesh') return open(options)
  const keeper = options.manifest.content.find((entry) => entry.id === 'keeper')!
  return open({
    ...options,
    async read(path) {
      const file = await options.read(path)
      if (path !== keeper.path) return file
      return new Blob([JSON.stringify({ ...JSON.parse(await file.text()), surface: 'mesh' })])
    },
  })
}
