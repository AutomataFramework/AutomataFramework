import { router } from './router.ts'

export const replicate = router({
  name: 'replicate',
  label: 'Replicate',
  hosts: ['api.replicate.com'],
  secret: 'REPLICATE_API_TOKEN',
  prefix: 'Bearer ',
  async submit(call, slug, input) {
    return (await call('v1/models/' + slug + '/predictions', { input })).id
  },
  async poll(call, _, id) {
    const { status, output } = await call('v1/predictions/' + id)
    if (status === 'starting' || status === 'processing') return
    if (status !== 'succeeded' || !output) throw Error('Replicate prediction failed.')
    return Array.isArray(output) ? (output[0] ?? null) : output
  },
})
