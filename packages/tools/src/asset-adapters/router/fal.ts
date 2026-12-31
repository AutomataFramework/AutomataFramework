import { router } from './router.ts'

export const fal = router({
  name: 'fal',
  label: 'fal',
  hosts: ['queue.fal.run', 'fal.run'],
  secret: 'FAL_KEY',
  prefix: 'Key ',
  async submit(call, slug, input) {
    if (slug === 'fal-ai/recraft/v3/text-to-image' && input && typeof input === 'object')
      input = { ...input, style: 'vector_illustration' }
    return (await call(slug, input)).request_id
  },
  async poll(call, slug, id) {
    const path = slug.split('/').slice(0, 2).join('/') + '/requests/' + id
    const { status } = await call(path + '/status')
    if (status === 'IN_QUEUE' || status === 'IN_PROGRESS') return
    if (status !== 'COMPLETED') throw Error('fal task failed.')
    const result = await call(path)
    const images = result.images
    if (Array.isArray(images)) {
      if (images[0]?.map_type)
        return Object.fromEntries(
          images.map((image) => [image.map_type === 'basecolor' ? 'albedo' : image.map_type, image]),
        )
      return images[0] ?? null
    }
    return result.model_glb ?? result.audio ?? result.image ?? result
  },
})
