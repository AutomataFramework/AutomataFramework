import { type Context, createEngine, openRenderer, provide } from '@automataframework/core'
export async function testRenderer(own: Context) {
  const { plan } = await createEngine().build()
  return provide(own, () => openRenderer(plan, { parent: {} as HTMLElement }))
}
